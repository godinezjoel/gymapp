// ============================================================================
// Kennzahlen der Übungsdetailseite (T6).
//
// Reine Funktionen ohne Datenbankzugriff: der Verlauf (ExerciseHistoryEntry[])
// liegt bereits vor, hier wird nur aus den gespeicherten Sätzen gerechnet –
// nichts wird erfunden oder verändert. Bei Calisthenics zählt wie bei den
// Rekorden (personal_records) Körpergewicht + Zusatzgewicht statt nur des
// eingetragenen Gewichts, siehe effectiveWeightKg.
// ============================================================================

import { estimateOneRepMax, effectiveWeightKg } from "@/lib/utils/oneRepMax";
import { weightOnOrBefore } from "@/lib/utils/analytics";
import type { WeightLogEntry } from "@/lib/db/weightLogs";
import type { ExerciseHistoryEntry } from "@/lib/db/workouts";

function bodyweightFor(
  workoutDate: string,
  bodyweightLogs: WeightLogEntry[],
  isCalisthenics: boolean,
): number | null {
  if (!isCalisthenics) return null;
  return weightOnOrBefore(bodyweightLogs, workoutDate)?.weight_kg ?? null;
}

export type ExerciseChartPoint = { date: string; topWeightKg: number };

/**
 * Höchstes bewegtes Gewicht je Workout-Tag, chronologisch – Datenreihe des
 * Diagramms "Top weight over time".
 */
export function topWeightSeries(
  history: ExerciseHistoryEntry[],
  bodyweightLogs: WeightLogEntry[],
  isCalisthenics: boolean,
): ExerciseChartPoint[] {
  return history.map((entry) => {
    const bodyweight = bodyweightFor(entry.workoutDate, bodyweightLogs, isCalisthenics);
    const topWeightKg = entry.sets.reduce(
      (max, set) => Math.max(max, effectiveWeightKg(set.weight_kg, bodyweight, isCalisthenics)),
      0,
    );
    return { date: entry.workoutDate, topWeightKg };
  });
}

export type BestSet = { weightKg: number; reps: number; workoutDate: string; oneRepMax: number };

/**
 * Bestsatz nach geschätztem 1RM über den ganzen Verlauf – dieselbe Formel wie
 * bei den Rekorden, hier direkt aus den geladenen Sätzen statt aus der View,
 * damit Chart und Bestsatz garantiert dieselben Zahlen zeigen.
 */
export function bestSet(
  history: ExerciseHistoryEntry[],
  bodyweightLogs: WeightLogEntry[],
  isCalisthenics: boolean,
): BestSet | null {
  let best: BestSet | null = null;
  for (const entry of history) {
    const bodyweight = bodyweightFor(entry.workoutDate, bodyweightLogs, isCalisthenics);
    for (const set of entry.sets) {
      const oneRepMax = estimateOneRepMax(
        effectiveWeightKg(set.weight_kg, bodyweight, isCalisthenics),
        set.reps,
      );
      if (!best || oneRepMax > best.oneRepMax) {
        best = { weightKg: set.weight_kg, reps: set.reps, workoutDate: entry.workoutDate, oneRepMax };
      }
    }
  }
  return best;
}

/**
 * Gesamtvolumen (bewegtes Gewicht × Wdh., aufsummiert) über den ganzen
 * Verlauf – grobe Kennzahl für die insgesamt bewegte Last.
 */
export function totalVolumeKg(
  history: ExerciseHistoryEntry[],
  bodyweightLogs: WeightLogEntry[],
  isCalisthenics: boolean,
): number {
  let total = 0;
  for (const entry of history) {
    const bodyweight = bodyweightFor(entry.workoutDate, bodyweightLogs, isCalisthenics);
    for (const set of entry.sets) {
      total += effectiveWeightKg(set.weight_kg, bodyweight, isCalisthenics) * set.reps;
    }
  }
  return total;
}
