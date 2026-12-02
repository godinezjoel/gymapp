import {
  getExerciseRecord,
  getLastExerciseSet,
  getTodayExerciseSets,
  resolveTodayExercises,
} from "@/lib/db/workouts";
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABELS, type MuscleGroup } from "@/lib/constants/exercises";
import type { PlanExercise } from "@/lib/utils/cycle";
import { TodayExerciseGroups, type TodayExerciseGroup } from "@/components/plan/TodayExerciseGroups";

/**
 * Notizen-Look für den heutigen Tag: eine Übungsliste, gruppiert nach
 * Muskelgruppe, jede Zeile mit direkt bearbeitbarem Rekord – kein Sheet, kein
 * "Workout starten" davor. Ersetzt die zugeklappte Vorschau
 * (vormals TodayExercisesDisclosure) auf der Startseite.
 *
 * Holt die Rekorde serverseitig und reicht nur fertig gruppierte, reine
 * Daten an die Client-Komponente weiter (siehe TodayExerciseGroups).
 */
export async function TodayExerciseNotesList({
  exercises,
  workoutDate,
}: {
  exercises: PlanExercise[];
  workoutDate: string;
}) {
  // T4: Vorlage und heutige Zusätze/Entfernungen zur tatsächlichen Liste für
  // heute verschmelzen, bevor überhaupt etwas geladen wird – sonst würde eine
  // heute hinzugefügte Übung fehlen und eine entfernte trotzdem erscheinen.
  const todayExercises = await resolveTodayExercises(exercises, workoutDate);

  const records = await Promise.all(
    todayExercises.map((exercise) => getExerciseRecord(exercise.exerciseId)),
  );
  // "last: 80 × 8"-Hinweis: der zuletzt protokollierte Satz aus der Historie,
  // nicht aus der Vorlage und ohne den heutigen Tag – siehe getLastExerciseSet.
  const lastSets = await Promise.all(
    todayExercises.map((exercise) => getLastExerciseSet(exercise.exerciseId, workoutDate)),
  );
  // Bereits heute erfasste Sätze (T3: mehrere Sätze pro Übung inline) – ohne
  // sie würde ein Reload jeden zusätzlich hinzugefügten Satz wieder verlieren.
  const todaySets = await Promise.all(
    todayExercises.map((exercise) => getTodayExerciseSets(workoutDate, exercise.exerciseId)),
  );

  const byGroup = new Map<MuscleGroup, TodayExerciseGroup["exercises"]>();
  todayExercises.forEach((exercise, i) => {
    const record = records[i] ?? null;
    const lastSet = lastSets[i] ?? null;
    const todayExerciseSets = todaySets[i] ?? [];
    const group = (MUSCLE_GROUPS as readonly string[]).includes(exercise.primaryMuscleGroup)
      ? (exercise.primaryMuscleGroup as MuscleGroup)
      : "other";
    const entries = byGroup.get(group) ?? [];
    entries.push({
      id: exercise.id,
      exerciseId: exercise.exerciseId,
      exerciseName: exercise.exerciseName,
      // Ohne heute schon erfasste Sätze: ein einziger Satz, vorbefüllt mit dem
      // bisherigen Rekord – entspricht dem bisherigen Verhalten vor T3.
      sets:
        todayExerciseSets.length > 0
          ? todayExerciseSets.map((set) => ({ setNumber: set.setNumber, weightKg: set.weightKg, reps: set.reps }))
          : [{ setNumber: 1, weightKg: record?.weight_kg ?? null, reps: record?.reps ?? null }],
      lastWeightKg: lastSet?.weight_kg ?? null,
      lastReps: lastSet?.reps ?? null,
    });
    byGroup.set(group, entries);
  });

  // Feste Reihenfolge der Muskelgruppen statt alphabetisch/Auftrittsreihenfolge
  // in der Vorlage – so steht z.B. an einem Push-Tag immer Brust vor Trizeps.
  const groups: TodayExerciseGroup[] = MUSCLE_GROUPS.filter((group) => byGroup.has(group)).map(
    (group) => ({ group, label: MUSCLE_GROUP_LABELS[group], exercises: byGroup.get(group)! }),
  );

  return <TodayExerciseGroups groups={groups} workoutDate={workoutDate} />;
}
