"use client";

import { useState } from "react";
import { List } from "konsta/react";
import { Plus, X } from "lucide-react";
import { ExerciseRows } from "@/components/plan/ExerciseRows";
import { ExerciseSelectorSheet } from "@/components/exercise/ExerciseSelectorSheet";
import { addTodayExerciseAction } from "@/actions/workouts";
import type { ExerciseCatalogEntry } from "@/lib/db/exercises";

export type TodayExerciseGroup = {
  group: string;
  label: string;
  exercises: {
    id: string;
    exerciseId: string;
    exerciseName: string;
    // Mehrere Sätze pro Übung (T3) statt eines einzelnen weightKg/reps-Paars –
    // sets[0] ist der ursprüngliche, am Rekord vorbefüllte Satz.
    sets: { setNumber: number; weightKg: number | null; reps: number | null }[];
    lastWeightKg: number | null;
    lastReps: number | null;
  }[];
};

// Eigene Client-Komponente statt konsta List/ListItem direkt in der
// (async) Server-Komponente zu verwenden: konsta-Komponenten setzen React-
// Context voraus und brechen ohne "use client"-Grenze beim serverseitigen
// Rendern.
export function TodayExerciseGroups({
  groups,
  workoutDate,
}: {
  groups: TodayExerciseGroup[];
  workoutDate: string;
}) {
  // T4: "Add an exercise for today" inline statt über ein Sheet – dieselbe
  // Auswahl wie beim Workout-Start (ExerciseSelectorSheet), nur direkt in der
  // Seite auf- und zugeklappt. Hinzugefügte Übungen landen über
  // addTodayExerciseAction/resolveTodayExercises automatisch in ihrer
  // Muskelgruppe, sobald die Seite neu rendert.
  const [isAdding, setIsAdding] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleSelect(exercise: ExerciseCatalogEntry) {
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await addTodayExerciseAction({ exerciseId: exercise.id, workoutDate });
      setIsAdding(false);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Exercise could not be added.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {groups.map(({ group, label, exercises }) => (
        <div key={group}>
          <h3 className="mb-1.5 px-1 text-sm font-semibold text-neutral-500">{label}</h3>
          <List outline dividers nested className="overflow-hidden rounded-2xl">
            {exercises.map((exercise) => (
              <ExerciseRows key={exercise.id} exercise={exercise} workoutDate={workoutDate} />
            ))}
          </List>
        </div>
      ))}

      {isAdding ? (
        <div className="rounded-2xl border border-neutral-200 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold text-neutral-500">Add exercise</span>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              aria-label="Cancel adding an exercise"
              className="rounded-full p-1 text-neutral-400 transition-colors hover:text-neutral-700"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
          {submitError && <p className="mb-2 text-sm text-red-600">{submitError}</p>}
          <fieldset disabled={isSubmitting} className="contents">
            <ExerciseSelectorSheet onSelect={handleSelect} />
          </fieldset>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsAdding(true)}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-dashed border-neutral-300 py-3 text-sm font-medium text-neutral-500 transition-colors hover:border-neutral-400 hover:text-neutral-900"
        >
          <Plus size={16} strokeWidth={2} aria-hidden />
          Add exercise
        </button>
      )}
    </div>
  );
}
