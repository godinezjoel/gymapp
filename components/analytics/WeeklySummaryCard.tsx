import { Dumbbell, TrendingUp, Trophy } from "lucide-react";
import type { WeeklySummary } from "@/lib/db/workouts";
import { formatVolumeKg } from "@/lib/utils/format";

/**
 * Wochenzusammenfassung (T8): Einheiten, Volumen und Rekorde der laufenden
 * Kalenderwoche – aus denselben gespeicherten Sätzen/Rekorden wie der Rest der
 * Seite, nicht aus dem aktiven Plan.
 */
export function WeeklySummaryCard({ summary }: { summary: WeeklySummary }) {
  const items = [
    { icon: Dumbbell, label: "Sessions", value: String(summary.sessions) },
    { icon: TrendingUp, label: "Volume", value: `${formatVolumeKg(summary.volumeKg)} kg` },
    { icon: Trophy, label: "PRs", value: String(summary.prCount) },
  ];

  return (
    <section className="rounded-3xl border border-neutral-200 p-5">
      <p className="text-base font-semibold text-neutral-900">This week</p>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {items.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex flex-col items-start gap-1.5">
            <Icon size={18} className="text-neutral-400" aria-hidden />
            <span className="text-xl font-semibold tabular-nums leading-none text-neutral-900">
              {value}
            </span>
            <span className="text-xs text-neutral-500">{label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
