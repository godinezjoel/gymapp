import { notFound } from "next/navigation";
import { getExercise } from "@/lib/db/exercises";
import { getExerciseSetHistory } from "@/lib/db/workouts";
import { listWeightLogs } from "@/lib/db/weightLogs";
import { bestSet, topWeightSeries, totalVolumeKg } from "@/lib/utils/exerciseDetail";
import { formatKg, formatWorkoutDate } from "@/lib/utils/format";
import { PageHeader } from "@/components/layout/PageHeader";
import { ExerciseDetailChart } from "@/components/workout/ExerciseDetailChart";

// Verlauf und Rekorde ändern sich mit jedem gespeicherten Satz – immer frisch
// pro Request, wie bei den anderen Rekorde-/Verlaufsseiten.
export const dynamic = "force-dynamic";

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-neutral-200 p-3 text-center">
      <p className="text-xs text-neutral-400">{label}</p>
      <p className="mt-1 text-sm font-semibold tabular-nums">{value}</p>
    </div>
  );
}

export default async function ExerciseDetailPage({ params }: { params: { exerciseId: string } }) {
  const exercise = await getExercise(params.exerciseId);
  if (!exercise) notFound();

  // Körpergewicht nur laden, wenn es tatsächlich gebraucht wird (Calisthenics)
  // – spart den Request für gewichtete Übungen, die den Weg nie ansteuern.
  const [history, bodyweightLogs] = await Promise.all([
    getExerciseSetHistory(exercise.id),
    exercise.is_calisthenics ? listWeightLogs() : Promise.resolve([]),
  ]);

  const best = bestSet(history, bodyweightLogs, exercise.is_calisthenics);
  const chartData = topWeightSeries(history, bodyweightLogs, exercise.is_calisthenics);
  const volumeKg = totalVolumeKg(history, bodyweightLogs, exercise.is_calisthenics);

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-4 pt-6 pb-24 lg:max-w-5xl lg:px-8 lg:pt-10 lg:pb-12">
      <PageHeader title={exercise.name} back fallbackHref="/" />

      {history.length === 0 ? (
        <p className="text-sm text-neutral-500">No sets recorded yet for this exercise.</p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <StatTile
              label="Best set"
              value={best ? `${formatKg(best.weightKg)} × ${best.reps}` : "—"}
            />
            <StatTile label="Est. 1RM" value={best ? `${formatKg(best.oneRepMax)} kg` : "—"} />
            <StatTile label="Volume" value={`${formatKg(volumeKg)} kg`} />
          </div>

          <section>
            <h2 className="mb-2 px-1 text-sm font-semibold text-neutral-500">Top weight over time</h2>
            <div className="h-48 rounded-2xl border border-neutral-200 p-3">
              <ExerciseDetailChart data={chartData} />
            </div>
          </section>

          <section>
            <h2 className="mb-2 px-1 text-sm font-semibold text-neutral-500">History</h2>
            <ul className="flex flex-col gap-1.5">
              {/* Neueste zuerst in der Liste, auch wenn der Verlauf für Chart und
                  Kennzahlen chronologisch aufsteigend geladen wird. */}
              {history
                .slice()
                .reverse()
                .map((entry) => (
                  <li key={entry.workoutId} className="rounded-lg border border-neutral-200 px-3 py-2">
                    <p className="text-xs text-neutral-400">{formatWorkoutDate(entry.workoutDate)}</p>
                    <p className="mt-0.5 text-sm tabular-nums">
                      {entry.sets.map((set) => `${formatKg(set.weight_kg)} × ${set.reps}`).join(" · ")}
                    </p>
                  </li>
                ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
