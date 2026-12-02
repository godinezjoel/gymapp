import "server-only";
import { dbError } from "@/lib/db/error";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { PersonalRecord, Workout, WorkoutExercise, WorkoutSet } from "@/types";

export type WorkoutDayRef = Pick<Workout, "id" | "workout_date" | "name">;

/**
 * Workouts innerhalb eines Datumsbereichs – Datenquelle des Kalenderrasters.
 * Der Name (Plantag-Kopie, z.B. "Upper A") steht mit auf der Zelle, damit der
 * Split auf einen Blick erkennbar ist, ohne den Tag zu öffnen.
 */
export async function listWorkoutsInRange(
  fromDate: string,
  toDate: string,
): Promise<WorkoutDayRef[]> {
  const { data, error } = await supabaseAdmin
    .from("workouts")
    .select("id, workout_date, name")
    .gte("workout_date", fromDate)
    .lte("workout_date", toDate)
    .order("workout_date", { ascending: true })
    .order("started_at", { ascending: true });

  if (error) {
    throw dbError("Workouts could not be loaded", error);
  }
  return data ?? [];
}

/**
 * Nur die Datumswerte ab `sinceDate` – Datenquelle der Streak-Berechnung.
 * Eine Spalte, keine Joins: die Streak braucht ausschließlich die Tage, an
 * denen trainiert wurde.
 */
export async function listWorkoutDatesSince(sinceDate: string): Promise<string[]> {
  const { data, error } = await supabaseAdmin
    .from("workouts")
    .select("workout_date")
    .gte("workout_date", sinceDate)
    .order("workout_date", { ascending: true });

  if (error) {
    throw dbError("Training days could not be loaded", error);
  }
  return (data ?? []).map((row) => row.workout_date);
}

type WorkoutHistoryRow = Pick<Workout, "id" | "workout_date" | "name"> & {
  workout_exercises: { workout_sets: { id: string }[] }[];
};

export type WorkoutHistoryEntry = Pick<Workout, "id" | "workout_date" | "name"> & {
  set_count: number;
};

/**
 * Kompletter Trainingsverlauf, neueste zuerst, mit Satzanzahl pro Workout –
 * Datenquelle der nach Monat gruppierten Liste im "Verlauf"-Tab. Die
 * Satzanzahl kommt aus derselben verschachtelten Abfrage wie in
 * getWorkoutDetail, hier aber nur zum Zählen statt zur vollen Anzeige.
 */
export async function listWorkoutHistory(): Promise<WorkoutHistoryEntry[]> {
  const { data, error } = await supabaseAdmin
    .from("workouts")
    .select("id, workout_date, name, workout_exercises(workout_sets(id))")
    .order("workout_date", { ascending: false })
    .order("started_at", { ascending: false });

  if (error) {
    throw dbError("Training history could not be loaded", error);
  }

  return ((data ?? []) as WorkoutHistoryRow[]).map(({ workout_exercises, ...workout }) => ({
    ...workout,
    set_count: workout_exercises.reduce((sum, exercise) => sum + exercise.workout_sets.length, 0),
  }));
}

/**
 * Anzahl aller je erfassten Workouts.
 *
 * head + count statt listWorkoutDatesSince(...).length: die Streak-Abfrage ist
 * auf zwei Jahre begrenzt und läge als Gesamtzahl im Profil daneben. Mit `head`
 * überträgt PostgREST nur den Zähler, keine Zeilen.
 */
export async function countWorkouts(): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from("workouts")
    .select("id", { count: "exact", head: true });

  if (error) {
    throw dbError("Workouts could not be counted", error);
  }
  return count ?? 0;
}

// Bewusst schmal geschnitten: diese Objekte werden in die RSC-Flight-Payload
// serialisiert und an Client-Komponenten übergeben. Zeitstempel, die die UI
// nicht rendert, gingen sonst bei jedem Seitenaufruf zusätzlich an den Browser.
export type WorkoutSetDetail = Pick<WorkoutSet, "id" | "reps" | "weight_kg" | "is_completed">;
export type WorkoutExerciseDetail = Pick<WorkoutExercise, "id" | "exercise_id"> & {
  exercise_name: string;
  is_calisthenics: boolean;
  sets: WorkoutSetDetail[];
};
export type WorkoutDetail = Pick<Workout, "id" | "workout_date" | "name"> & {
  exercises: WorkoutExerciseDetail[];
};

export type ExerciseRecord = Pick<
  PersonalRecord,
  "weight_kg" | "reps" | "is_calisthenics" | "bodyweight_kg"
>;

/**
 * Bestwert einer Übung über den kompletten Verlauf, nach geschätztem 1RM
 * (personal_records-View, ADR-06). Grundlage für die Vorbefüllung beim
 * Start einer Übung und den "Neuer Rekord"-Hinweis nach dem Speichern.
 * Bei Calisthenics steckt im View bereits das Körpergewicht zum Zeitpunkt
 * des Satzes (bodyweight_kg) – weight_kg ist dort nur das Zusatzgewicht.
 */
export async function getExerciseRecord(exerciseId: string): Promise<ExerciseRecord | null> {
  const { data, error } = await supabaseAdmin
    .from("personal_records")
    .select("weight_kg, reps, is_calisthenics, bodyweight_kg")
    .eq("exercise_id", exerciseId)
    .maybeSingle();

  if (error) {
    throw dbError("Record could not be loaded", error);
  }
  return data;
}

export type LastExerciseSet = Pick<WorkoutSet, "reps" | "weight_kg">;

/**
 * Letzter erfasster Satz einer Übung vor `beforeDate` – Datenquelle des
 * "last: 80 × 8"-Hinweises auf der Startseite. Bewusst aus der Historie
 * (workout_sets) statt aus personal_records (Bestwert) oder der aktiven
 * Vorlage: der Hinweis soll den zuletzt eingetragenen Wert zeigen, nicht den
 * Rekord. `beforeDate` schließt den aktuellen Tag aus, damit ein gerade erst
 * auf der Startseite gespeicherter Wert von heute nicht als "letztes Mal"
 * erscheint.
 */
export async function getLastExerciseSet(
  exerciseId: string,
  beforeDate: string,
): Promise<LastExerciseSet | null> {
  const { data, error } = await supabaseAdmin
    .from("workouts")
    .select("workout_exercises!inner(workout_sets(reps, weight_kg, set_number))")
    .eq("workout_exercises.exercise_id", exerciseId)
    .lt("workout_date", beforeDate)
    .order("workout_date", { ascending: false })
    .order("started_at", { ascending: false })
    .limit(1);

  if (error) {
    throw dbError("Last set could not be loaded", error);
  }

  type Row = { workout_exercises: { workout_sets: Pick<WorkoutSet, "reps" | "weight_kg" | "set_number">[] }[] };
  const row = (data as unknown as Row[] | null)?.[0];
  const sets = row?.workout_exercises.flatMap((workoutExercise) => workoutExercise.workout_sets) ?? [];
  if (sets.length === 0) return null;

  // Letzter eingetragener Satz der Einheit (höchste Satznummer), nicht der
  // schwerste – entspricht dem, was zuletzt tatsächlich protokolliert wurde.
  const lastSet = sets.reduce((best, set) => (set.set_number > best.set_number ? set : best));
  return { reps: lastSet.reps, weight_kg: lastSet.weight_kg };
}

/**
 * Rekordfeld auf der Startseite schreiben: legt bei Bedarf das heutige
 * Workout und den Übungseintrag an und trägt den Satz `setNumber` ein (RPC
 * upsert_today_exercise_record, Migrationen 20260827180000 und
 * 20261202120000) – atomar, siehe Kommentar dort. `setNumber` adressiert den
 * Satz innerhalb der Übung, Default 1 für den ursprünglichen Einzelsatz.
 */
export async function upsertTodayExerciseRecord(
  workoutDate: string,
  exerciseId: string,
  reps: number,
  weightKg: number,
  setNumber = 1,
): Promise<void> {
  const { error } = await supabaseAdmin.rpc("upsert_today_exercise_record", {
    p_workout_date: workoutDate,
    p_exercise_id: exerciseId,
    p_reps: reps,
    p_weight_kg: weightKg,
    p_set_number: setNumber,
  });

  if (error) {
    throw dbError("Record could not be saved", error);
  }
}

export type TodayExerciseSet = { setNumber: number; reps: number | null; weightKg: number | null };

/**
 * Bereits für heute erfasste Sätze einer Übung, sortiert nach Satznummer –
 * Grundlage für "Add a set inline" (T3): nach einem Reload sollen zuvor
 * hinzugefügte Sätze weiterhin als eigene Zeilen erscheinen, nicht nur der
 * erste. Getrennt von getExerciseRecord (Bestwert) und getLastExerciseSet
 * (letzter Satz vor heute), weil hier gezielt der heutige Tag gebraucht wird.
 */
export async function getTodayExerciseSets(
  workoutDate: string,
  exerciseId: string,
): Promise<TodayExerciseSet[]> {
  const { data, error } = await supabaseAdmin
    .from("workouts")
    .select("workout_exercises!inner(workout_sets(set_number, reps, weight_kg))")
    .eq("workout_date", workoutDate)
    .eq("workout_exercises.exercise_id", exerciseId);

  if (error) {
    throw dbError("Today's sets could not be loaded", error);
  }

  type Row = { workout_exercises: { workout_sets: Pick<WorkoutSet, "set_number" | "reps" | "weight_kg">[] }[] };
  const sets = ((data as unknown as Row[] | null) ?? [])
    .flatMap((row) => row.workout_exercises)
    .flatMap((workoutExercise) => workoutExercise.workout_sets)
    .map((set) => ({ setNumber: set.set_number, reps: set.reps, weightKg: set.weight_kg }))
    .sort((left, right) => left.setNumber - right.setNumber);

  return sets;
}

/**
 * Für heute hinzugefügte/entfernte Übungen (T4: "Add/remove an exercise for
 * today", ohne die Plan-Vorlage zu verändern oder Satz-Historie zu löschen –
 * siehe Migration 20261202130000). "removed" blendet eine Vorlagen-Übung für
 * genau dieses Datum aus, "added" blendet eine zusätzliche Übung ein.
 */
export type DailyExerciseOverride = { exerciseId: string; action: "added" | "removed" };

async function listDailyExerciseOverrides(workoutDate: string): Promise<DailyExerciseOverride[]> {
  const { data, error } = await supabaseAdmin
    .from("daily_exercise_overrides")
    .select("exercise_id, action")
    .eq("workout_date", workoutDate);

  if (error) {
    throw dbError("Today's exercise changes could not be loaded", error);
  }
  return (data ?? []).map((row) => ({ exerciseId: row.exercise_id, action: row.action as "added" | "removed" }));
}

// Upsert statt insert: "hinzufügen, dann wieder entfernen" am selben Tag
// überschreibt denselben Datensatz (unique auf workout_date + exercise_id)
// statt eine zweite Zeile anzuhäufen.
async function setTodayExerciseOverride(
  workoutDate: string,
  exerciseId: string,
  action: "added" | "removed",
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("daily_exercise_overrides")
    .upsert(
      { workout_date: workoutDate, exercise_id: exerciseId, action },
      { onConflict: "workout_date,exercise_id" },
    );

  if (error) {
    throw dbError("Today's exercise list could not be saved", error);
  }
}

export async function addTodayExercise(workoutDate: string, exerciseId: string): Promise<void> {
  await setTodayExerciseOverride(workoutDate, exerciseId, "added");
}

// Nur die Sichtbarkeit in der heutigen Liste ändert sich – workout_exercises
// und workout_sets bleiben unberührt, damit bereits heute erfasste Sätze
// (Teil der Historie) nicht verschwinden.
export async function removeTodayExercise(workoutDate: string, exerciseId: string): Promise<void> {
  await setTodayExerciseOverride(workoutDate, exerciseId, "removed");
}

export type TodayExerciseListEntry = {
  id: string;
  exerciseId: string;
  exerciseName: string;
  primaryMuscleGroup: string;
  addedToday: boolean;
};

/**
 * Verschmilzt die Plan-Vorlage des Tages mit den Overrides zur tatsächlichen
 * Liste für heute: Vorlagen-Übungen mit action "removed" fallen raus, Übungen
 * mit action "added" kommen dazu (Stammdaten aus `exercises`, da sie nicht in
 * der Vorlage stehen). `id` ist bei hinzugefügten Übungen die exercise_id
 * selbst, weil es dafür keine eigene Plan-Zeile gibt.
 */
export async function resolveTodayExercises(
  planExercises: { id: string; exerciseId: string; exerciseName: string; primaryMuscleGroup: string }[],
  workoutDate: string,
): Promise<TodayExerciseListEntry[]> {
  const overrides = await listDailyExerciseOverrides(workoutDate);
  const removedIds = new Set(overrides.filter((o) => o.action === "removed").map((o) => o.exerciseId));
  const addedIds = overrides.filter((o) => o.action === "added").map((o) => o.exerciseId);

  const kept: TodayExerciseListEntry[] = planExercises
    .filter((exercise) => !removedIds.has(exercise.exerciseId))
    .map((exercise) => ({ ...exercise, addedToday: false }));

  if (addedIds.length === 0) return kept;

  const { data, error } = await supabaseAdmin
    .from("exercises")
    .select("id, name, primary_muscle_group")
    .in("id", addedIds);

  if (error) {
    throw dbError("Added exercises could not be loaded", error);
  }

  const alreadyPresent = new Set(kept.map((exercise) => exercise.exerciseId));
  const added: TodayExerciseListEntry[] = (data ?? [])
    .filter((exercise) => !alreadyPresent.has(exercise.id))
    .map((exercise) => ({
      id: exercise.id,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      primaryMuscleGroup: exercise.primary_muscle_group,
      addedToday: true,
    }));

  return [...kept, ...added];
}

export type ExerciseRecordEntry = Pick<
  PersonalRecord,
  "exercise_id" | "exercise_name" | "weight_kg" | "reps" | "is_calisthenics" | "bodyweight_kg"
>;

/**
 * Rekorde aller Übungen, alphabetisch – Datenquelle des aufklappbaren
 * Rekorde-Bereichs auf der Analytics-Seite.
 */
export async function listExerciseRecords(): Promise<ExerciseRecordEntry[]> {
  const { data, error } = await supabaseAdmin
    .from("personal_records")
    .select("exercise_id, exercise_name, weight_kg, reps, is_calisthenics, bodyweight_kg")
    .order("exercise_name", { ascending: true });

  if (error) {
    throw dbError("Records could not be loaded", error);
  }
  return data ?? [];
}

export type WeeklySummary = { sessions: number; volumeKg: number; prCount: number };

type WeeklySetRow = { weight_kg: number | null; reps: number | null; is_completed: boolean };
type WeeklyWorkoutRow = { id: string; workout_exercises: { workout_sets: WeeklySetRow[] }[] };

/**
 * Wochenkennzahlen für die Analytics-Seite (T8): Einheiten, bewegtes Gewicht
 * und Rekorde im Bereich [fromDate, toDateExclusive) – ausschließlich aus
 * gespeicherten Sätzen/Rekorden, nicht aus dem aktiven Plan.
 *
 * Das Volumen zählt nur abgeschlossene Sätze mit Gewicht und Wdh. und bewusst
 * ohne Calisthenics-Körpergewichtsanteil (wie bei totalVolumeKg je Übung) –
 * für eine grobe Wochenkennzahl über alle Übungen hinweg reicht Gewicht × Wdh.
 * Rekorde zählen über `personal_records.completed_at`: ein Satz, der aktuell
 * der Bestwert einer Übung ist und diese Woche geloggt wurde.
 */
export async function getWeeklySummary(
  fromDate: string,
  toDateExclusive: string,
): Promise<WeeklySummary> {
  const { data: workouts, error: workoutsError } = await supabaseAdmin
    .from("workouts")
    .select("id, workout_exercises(workout_sets(weight_kg, reps, is_completed))")
    .gte("workout_date", fromDate)
    .lt("workout_date", toDateExclusive);

  if (workoutsError) {
    throw dbError("Weekly summary could not be loaded", workoutsError);
  }

  const rows = (workouts ?? []) as WeeklyWorkoutRow[];
  const sessions = rows.length;
  const volumeKg = rows.reduce(
    (sum, workout) =>
      sum +
      workout.workout_exercises.reduce(
        (exerciseSum, exercise) =>
          exerciseSum +
          exercise.workout_sets.reduce(
            (setSum, set) =>
              setSum +
              (set.is_completed && set.weight_kg !== null && set.reps !== null
                ? set.weight_kg * set.reps
                : 0),
            0,
          ),
        0,
      ),
    0,
  );

  const { count: prCount, error: prError } = await supabaseAdmin
    .from("personal_records")
    .select("exercise_id", { count: "exact", head: true })
    .gte("completed_at", fromDate)
    .lt("completed_at", toDateExclusive);

  if (prError) {
    throw dbError("Weekly records could not be loaded", prError);
  }

  return { sessions, volumeKg, prCount: prCount ?? 0 };
}

export type ExerciseHistorySet = Pick<WorkoutSet, "id" | "reps" | "weight_kg" | "set_number">;
export type ExerciseHistoryWorkout = Pick<Workout, "id" | "workout_date" | "started_at"> & {
  sets: ExerciseHistorySet[];
};

type ExerciseHistoryRow = Pick<WorkoutExercise, "workout_id"> & {
  workout: Pick<Workout, "id" | "workout_date" | "started_at">;
  workout_sets: ExerciseHistorySet[];
};

type WorkoutExerciseRow = Pick<WorkoutExercise, "id" | "exercise_id"> & {
  exercises: { name: string; is_calisthenics: boolean } | null;
  workout_sets: WorkoutSetDetail[];
};

export async function getWorkoutDetail(workoutId: string): Promise<WorkoutDetail | null> {
  const { data: workout, error: workoutError } = await supabaseAdmin
    .from("workouts")
    .select("id, workout_date, name")
    .eq("id", workoutId)
    .maybeSingle();

  if (workoutError) {
    throw dbError("Workout could not be loaded", workoutError);
  }
  if (!workout) return null;

  const { data: exercises, error: exercisesError } = await supabaseAdmin
    .from("workout_exercises")
    .select(
      "id, exercise_id, exercises(name, is_calisthenics), workout_sets(id, reps, weight_kg, is_completed)",
    )
    .eq("workout_id", workoutId)
    .order("order_index", { ascending: true })
    .order("set_number", { ascending: true, referencedTable: "workout_sets" });

  if (exercisesError) {
    throw dbError("Exercises could not be loaded", exercisesError);
  }

  return {
    ...workout,
    exercises: ((exercises ?? []) as WorkoutExerciseRow[]).map(
      ({ workout_sets, exercises: exercise, ...row }) => ({
        ...row,
        exercise_name: exercise?.name ?? "",
        is_calisthenics: exercise?.is_calisthenics ?? false,
        sets: workout_sets,
      }),
    ),
  };
}

/**
 * Chronologische Historie für eine Übung: eine Zeile pro Workout.
 *
 * Das reicht für Vorbefüllung, Verlauf und den einfachen "3x gleich"-Hinweis,
 * ohne die ganze Trainingshistorie in die Seite zu laden.
 */
export async function getExerciseHistory(
  exerciseId: string,
  limit = 12,
): Promise<ExerciseHistoryWorkout[]> {
  const { data, error } = await supabaseAdmin
    .from("workout_exercises")
    .select(
      "workout_id, workout:workouts(id, workout_date, started_at), workout_sets(id, reps, weight_kg, set_number)",
    )
    .eq("exercise_id", exerciseId)
    .order("set_number", { ascending: true, referencedTable: "workout_sets" })
    .limit(limit);

  if (error) {
    throw dbError("History could not be loaded", error);
  }

  return ((data ?? []) as ExerciseHistoryRow[])
    .map(({ workout, workout_sets }) => ({
      ...workout,
      sets: workout_sets,
    }))
    .sort((left, right) => {
      const leftTime = new Date(left.started_at).getTime();
      const rightTime = new Date(right.started_at).getTime();
      return rightTime - leftTime;
    });
}

/**
 * Workout anlegen und dabei die Übungsvorlage des Tages hineinkopieren.
 *
 * Über die RPC create_workout_from_plan_day, weil Workout, Übungen und
 * Vorgabesätze in einer Transaktion entstehen müssen – als 1 + N + M
 * PostgREST-Requests bliebe bei einem Abbruch ein halb befülltes Workout
 * zurück. Ab dem Kopieren sind Vorlage und Protokoll unabhängig.
 *
 * `planDayId === null` erzeugt wie früher eine leere Einheit: kein Plan, oder
 * ein Ruhetag. Ob ein Ruhetag seine Vorlage liefert, entscheidet der Aufrufer –
 * siehe planDayForWorkout.
 *
 * Gibt die ID des neuen Workouts zurück (der Aufrufer leitet darauf weiter).
 */
export async function createWorkoutFromPlanDay(
  workoutDate: string,
  planId: string | null,
  planDayId: string | null,
): Promise<string> {
  const { data, error } = await supabaseAdmin.rpc("create_workout_from_plan_day", {
    p_workout_date: workoutDate,
    // Weggelassen statt null: beide SQL-Parameter haben DEFAULT null.
    ...(planId ? { p_plan_id: planId } : {}),
    ...(planDayId ? { p_day_id: planDayId } : {}),
  });

  if (error) {
    throw dbError("Workout could not be created", error);
  }
  return data;
}

// Kein .select(): die Aufrufer (Server Actions) verwerfen die eingefügte Zeile,
// die Seite wird ohnehin komplett neu gerendert.
/**
 * Fügt die Übung mit genau einem vorbefüllten Satz hinzu – dasselbe Verhalten
 * wie beim Workout-Start aus einer Vorlage (create_workout_from_plan_day),
 * nur eben für Übungen, die erst währenddessen dazukommen. Vorbelegung aus
 * dem bisherigen Rekord, sonst dieselben Defaults wie "Weiteren Satz"
 * (SetList: 8 Wdh., 0 kg).
 */
export async function addExercise(workoutId: string, exerciseId: string): Promise<void> {
  const { data: last } = await supabaseAdmin
    .from("workout_exercises")
    .select("order_index")
    .eq("workout_id", workoutId)
    .order("order_index", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: workoutExercise, error } = await supabaseAdmin
    .from("workout_exercises")
    .insert({
      workout_id: workoutId,
      exercise_id: exerciseId,
      order_index: (last?.order_index ?? -1) + 1,
    })
    .select("id")
    .single();

  if (error) {
    throw dbError("Exercise could not be added", error);
  }

  const record = await getExerciseRecord(exerciseId);
  await addSet(workoutExercise.id, record?.reps ?? 8, record?.weight_kg ?? 0, false);
}

export async function deleteExercise(exerciseId: string): Promise<void> {
  const { error } = await supabaseAdmin.from("workout_exercises").delete().eq("id", exerciseId);
  if (error) {
    throw dbError("Exercise could not be deleted", error);
  }
}

// isCompleted false: der Button legt den Satz sofort mit Vorbelegung an,
// ohne dass Wdh./kg schon bestätigt wären – abgehakt wird er erst über den
// Haken in SetRow, wenn er tatsächlich absolviert wurde.
export async function addSet(
  exerciseId: string,
  reps: number,
  weightKg: number,
  isCompleted: boolean,
): Promise<void> {
  const { data: last } = await supabaseAdmin
    .from("workout_sets")
    .select("set_number")
    .eq("workout_exercise_id", exerciseId)
    .order("set_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabaseAdmin.from("workout_sets").insert({
    workout_exercise_id: exerciseId,
    set_number: (last?.set_number ?? 0) + 1,
    reps,
    weight_kg: weightKg,
    is_completed: isCompleted,
  });

  if (error) {
    throw dbError("Set could not be added", error);
  }
}

// Ändert ausschließlich das Protokoll. Die Vorlage, aus der der Satz kopiert
// wurde, bleibt unberührt – es gibt nach dem Start keine Verbindung mehr.
export async function updateSet(setId: string, reps: number, weightKg: number): Promise<void> {
  const { error } = await supabaseAdmin
    .from("workout_sets")
    .update({ reps, weight_kg: weightKg })
    .eq("id", setId);

  if (error) {
    throw dbError("Set could not be saved", error);
  }
}

// Nur der Status, unabhängig von reps/weight_kg – ein Satz lässt sich
// abhaken und wieder öffnen, ohne die eingetragenen Werte anzutasten.
export async function setCompleted(setId: string, isCompleted: boolean): Promise<void> {
  const { error } = await supabaseAdmin
    .from("workout_sets")
    .update({ is_completed: isCompleted })
    .eq("id", setId);

  if (error) {
    throw dbError("Status could not be saved", error);
  }
}

export async function deleteSet(setId: string): Promise<void> {
  const { error } = await supabaseAdmin.from("workout_sets").delete().eq("id", setId);
  if (error) {
    throw dbError("Set could not be deleted", error);
  }
}

// Für das Bearbeiten-Sheet: alle geänderten Sätze in einem Rutsch statt einer
// Speicherung pro Feld (SetRow) – dort passt "beim Verlassen des Feldes"
// beim Training, hier will man die ganze Einheit auf einmal korrigieren und
// mit einem Knopf bestätigen.
export async function updateWorkoutSets(
  sets: { id: string; reps: number; weightKg: number }[],
): Promise<void> {
  await Promise.all(sets.map((set) => updateSet(set.id, set.reps, set.weightKg)));
}

// Löscht per Cascade auch workout_exercises und workout_sets (siehe
// 20260726162149 / 20260726162159) – kein separater Aufruf pro Tabelle nötig.
export async function deleteWorkout(workoutId: string): Promise<void> {
  const { error } = await supabaseAdmin.from("workouts").delete().eq("id", workoutId);
  if (error) {
    throw dbError("Workout could not be deleted", error);
  }
}

export type ExerciseHistorySetEntry = { weight_kg: number; reps: number; set_number: number };
export type ExerciseHistoryEntry = {
  workoutId: string;
  workoutDate: string;
  sets: ExerciseHistorySetEntry[];
};

type ExerciseSetHistoryRow = {
  workout_id: string;
  workout: Pick<Workout, "id" | "workout_date" | "started_at"> | null;
  workout_sets: (Pick<WorkoutSet, "weight_kg" | "reps" | "set_number" | "is_completed">)[];
};

/**
 * Kompletter, bereits bewerteter Verlauf einer Übung für die Detailseite
 * (T6): ein Eintrag pro Workout mit seinen tatsächlich abgeschlossenen Sätzen
 * (Gewicht + Wdh. gesetzt) – derselbe Filter wie bei personal_records, damit
 * Verlauf, Chart, Bestsatz, 1RM und Volumen auf der Seite zueinander passen.
 * Chronologisch aufsteigend, weil sowohl Chart als auch "Bestsatz" am Ende
 * über die Zeit laufen.
 */
export async function getExerciseSetHistory(exerciseId: string): Promise<ExerciseHistoryEntry[]> {
  const { data, error } = await supabaseAdmin
    .from("workout_exercises")
    .select(
      "workout_id, workout:workouts(id, workout_date, started_at), workout_sets(weight_kg, reps, set_number, is_completed)",
    )
    .eq("exercise_id", exerciseId);

  if (error) {
    throw dbError("Exercise history could not be loaded", error);
  }

  const rows = (data ?? []) as unknown as ExerciseSetHistoryRow[];

  const entries = rows
    .filter((row) => row.workout !== null)
    .map((row) => ({
      workoutId: row.workout!.id,
      workoutDate: row.workout!.workout_date,
      startedAt: row.workout!.started_at,
      sets: row.workout_sets
        .filter(
          (set): set is { weight_kg: number; reps: number; set_number: number; is_completed: boolean } =>
            set.is_completed && set.weight_kg !== null && set.reps !== null && set.reps > 0,
        )
        .map((set) => ({ weight_kg: set.weight_kg, reps: set.reps, set_number: set.set_number })),
    }))
    .filter((entry) => entry.sets.length > 0)
    .sort((left, right) => new Date(left.startedAt).getTime() - new Date(right.startedAt).getTime());

  return entries.map(({ startedAt: _startedAt, ...entry }) => entry);
}
