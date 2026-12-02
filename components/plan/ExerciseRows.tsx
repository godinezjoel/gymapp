"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ListItem } from "konsta/react";
import { Plus, X } from "lucide-react";
import { RecordField } from "@/components/plan/RecordField";
import { removeTodayExerciseAction } from "@/actions/workouts";

type ExerciseSet = { setNumber: number; weightKg: number | null; reps: number | null };

/**
 * Zeilen einer Übung innerhalb der Notizen-Liste: die Übungszeile (Name +
 * erster Satz), eine Zeile je weiterem Satz und am Ende eine "Add set"-Zeile.
 * Eigene Client-Komponente statt alles in TodayExerciseGroups, weil "Add set"
 * lokalen State braucht (eine weitere leere, editierbare Zeile unter der
 * Übung) – ohne Sheet, ohne Neuladen der Seite. Der neue Satz existiert nur
 * client-seitig, bis er beim Verlassen des Felds mit einem Wert gespeichert
 * wird (RecordField/updateTodayRecordAction).
 */
export function ExerciseRows({
  exercise,
  workoutDate,
}: {
  exercise: {
    id: string;
    exerciseId: string;
    exerciseName: string;
    sets: ExerciseSet[];
    lastWeightKg: number | null;
    lastReps: number | null;
  };
  workoutDate: string;
}) {
  const [sets, setSets] = useState<ExerciseSet[]>(exercise.sets);
  // Sofort ausblenden statt auf die Server-Antwort zu warten (Notizen-Gefühl)
  // – der Server Action läuft im Hintergrund weiter, siehe handleRemove.
  const [isRemoved, setIsRemoved] = useState(false);
  const [, startTransition] = useTransition();

  function handleAddSet() {
    const nextSetNumber = sets.reduce((max, set) => Math.max(max, set.setNumber), 0) + 1;
    setSets((prev) => [...prev, { setNumber: nextSetNumber, weightKg: null, reps: null }]);
  }

  // Entfernt die Übung nur aus der heutigen Ansicht (daily_exercise_overrides),
  // lässt die Vorlage und bereits protokollierte Sätze unangetastet – siehe
  // removeTodayExercise.
  function handleRemove() {
    setIsRemoved(true);
    startTransition(async () => {
      await removeTodayExerciseAction({ exerciseId: exercise.exerciseId, workoutDate });
    });
  }

  if (isRemoved) return null;

  return (
    <>
      {sets.map((set, index) => (
        <ListItem
          key={set.setNumber}
          title={
            index === 0 ? (
              // T6: Übungsname verlinkt zur Detailseite (Verlauf, Chart, Bestsatz,
              // 1RM, Volumen) – stopPropagation ist nicht nötig, die Zeile selbst
              // trägt keinen eigenen onClick.
              <Link href={`/exercises/${exercise.exerciseId}`} className="truncate font-medium underline-offset-2 hover:underline">
                {exercise.exerciseName}
              </Link>
            ) : (
              <span className="text-sm text-neutral-400">Set {set.setNumber}</span>
            )
          }
          subtitle={
            // Kein Hinweis ohne vorherigen Satz, statt "last: – × –", und nur
            // auf der ersten Zeile – der Hinweis gehört zur Übung, nicht zu
            // einem einzelnen Satz.
            index === 0 && exercise.lastWeightKg !== null && exercise.lastReps !== null ? (
              <span className="text-xs text-neutral-400">
                last: {exercise.lastWeightKg} × {exercise.lastReps}
              </span>
            ) : undefined
          }
          after={
            <span className="flex items-center gap-2">
              <RecordField
                exerciseId={exercise.exerciseId}
                workoutDate={workoutDate}
                setNumber={set.setNumber}
                weightKg={set.weightKg}
                reps={set.reps}
              />
              {index === 0 && (
                <button
                  type="button"
                  onClick={handleRemove}
                  aria-label={`Remove ${exercise.exerciseName} from today`}
                  className="rounded-full p-1 text-neutral-300 transition-colors hover:text-neutral-600"
                >
                  <X size={14} aria-hidden />
                </button>
              )}
            </span>
          }
        />
      ))}
      <ListItem
        component="button"
        className="w-full text-left"
        title={
          <span className="flex items-center gap-1 text-sm text-neutral-400">
            <Plus size={14} aria-hidden />
            Add set
          </span>
        }
        onClick={handleAddSet}
      />
    </>
  );
}
