"use client";

import { List } from "konsta/react";
import { ExerciseRows } from "@/components/plan/ExerciseRows";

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
    </div>
  );
}
