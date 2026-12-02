import { Suspense } from "react";
import { logoutAction } from "@/actions/auth";
import { listWeightLogs } from "@/lib/db/weightLogs";
import { listMeasurements } from "@/lib/db/measurements";
import {
  countWorkouts,
  getWeeklySummary,
  listExerciseRecords,
  listWorkoutDatesSince,
  listWorkoutsInRange,
} from "@/lib/db/workouts";
import { addDays, todayInAppTimeZone, weekdayIndex } from "@/lib/utils/date";
import { earliestEntryDate, weeklyWorkoutDays } from "@/lib/utils/analytics";
import { formatPercent, formatSigned } from "@/lib/utils/format";
import { isValidMonthKey, monthGridRange, monthKeyOf } from "@/lib/utils/calendar";
import { calculateStreak, daysTrainedThisWeek } from "@/lib/utils/streak";
import { ProfileCard } from "@/components/analytics/ProfileCard";
import { StatTile } from "@/components/analytics/StatTile";
import { MetricCard } from "@/components/analytics/MetricCard";
import { BodyComposition } from "@/components/analytics/BodyComposition";
import { TrainingActivity } from "@/components/analytics/TrainingActivity";
import { RecordsSection } from "@/components/analytics/RecordsSection";
import { LogEntryBar } from "@/components/analytics/LogEntryBar";
import { WeightMetricCard } from "@/components/weight/WeightMetricCard";
import { WeightHistoryList } from "@/components/weight/WeightHistoryList";
import { BodyFatChartLazy } from "@/components/measurements/BodyFatChartLazy";
import { MeasurementHistoryList } from "@/components/measurements/MeasurementHistoryList";
import { WeeklySummaryCard } from "@/components/analytics/WeeklySummaryCard";
import { StreakCard } from "@/components/workout/StreakCard";
import { WorkoutCalendar } from "@/components/workout/WorkoutCalendar";
import { PageHeader } from "@/components/layout/PageHeader";

// Hängt am heutigen Datum (Streak, Zeitfenster) und ändert sich mit jedem
// gespeicherten Eintrag – immer frisch pro Request.
export const dynamic = "force-dynamic";

// Reicht für Streak (Karenz von Tagen) und die Frequenzbalken, hält die Abfrage
// aber begrenzt. Die Gesamtzahl kommt separat über countWorkouts.
const HISTORY_DAYS = 730;
const ACTIVITY_WEEKS = 12;

// Eigene async-Komponente, damit nur Streak-Karte und Kalender auf ihre
// Abfragen warten statt die ganze Seite zu blockieren.
async function CalendarSection({ monthKey, today }: { monthKey: string; today: string }) {
  const range = monthGridRange(monthKey);
  const workouts = await listWorkoutsInRange(range.from, range.to);
  return (
    <WorkoutCalendar monthKey={monthKey} today={today} workouts={workouts} basePath="/analytics" />
  );
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: { month?: string };
}) {
  const today = todayInAppTimeZone();
  // Ungültige oder fehlende Monatsangabe fällt auf den aktuellen Monat zurück,
  // statt zu werfen – der Parameter kommt aus der URL und ist damit beliebig.
  const monthKey = isValidMonthKey(searchParams.month) ? searchParams.month : monthKeyOf(today);

  // Laufende Kalenderwoche (Mo–heute) für die Wochenzusammenfassung –
  // halboffenes Intervall, damit der heutige Tag per `lt` statt `lte` auf dem
  // timestamptz-Feld completed_at mit eingeschlossen ist.
  const weekStart = addDays(today, -weekdayIndex(today));
  const weekEndExclusive = addDays(today, 1);

  // Sieben unabhängige Abfragen – parallel statt nacheinander, sonst summierten
  // sich die Latenzen zur Ladezeit der Seite.
  const [weightLogs, measurements, workoutDates, workoutCount, exerciseRecords, weeklySummary] =
    await Promise.all([
      listWeightLogs(),
      listMeasurements(),
      listWorkoutDatesSince(addDays(today, -HISTORY_DAYS)),
      countWorkouts(),
      listExerciseRecords(),
      getWeeklySummary(weekStart, weekEndExclusive),
    ]);

  const streak = calculateStreak(workoutDates, today);
  const daysThisWeek = daysTrainedThisWeek(workoutDates, today);

  const latestWeight = weightLogs[0] ?? null;
  const latestMeasurement = measurements[0] ?? null;
  const previousMeasurement = measurements[1] ?? null;

  const weeks = weeklyWorkoutDays(workoutDates, today, ACTIVITY_WEEKS);
  const bodyFatDelta =
    latestMeasurement && previousMeasurement
      ? latestMeasurement.bodyFatPct - previousMeasurement.bodyFatPct
      : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-4 px-4 pt-6 pb-24 lg:max-w-5xl lg:px-8 lg:pt-10 lg:pb-12">
      {/* LogEntryBar trägt zwei beschriftete Knöpfe – zu breit für Konstas
          kompakten Navbar-right-Slot neben dem Titel. Am Desktop passt sie
          trotzdem in die Kopfzeile (viel Platz), mobil steht sie als eigene
          Zeile darunter statt den Titel zu überlagern. */}
      <PageHeader
        title="Analytics"
        right={
          <div className="hidden md:block">
            <LogEntryBar
              lastWeightKg={latestWeight?.weight_kg ?? null}
              lastMeasurement={latestMeasurement}
            />
          </div>
        }
      />
      <div className="md:hidden">
        <LogEntryBar
          lastWeightKg={latestWeight?.weight_kg ?? null}
          lastMeasurement={latestMeasurement}
        />
      </div>

      <ProfileCard
        latestWeight={latestWeight}
        latestMeasurement={latestMeasurement}
        workoutCount={workoutCount}
        firstEntryDate={earliestEntryDate(weightLogs, measurements, workoutDates)}
      />

      <StreakCard streak={streak} daysThisWeek={daysThisWeek} />

      <WeeklySummaryCard summary={weeklySummary} />

      <Suspense
        fallback={
          <div aria-hidden className="h-[380px] animate-pulse rounded-3xl bg-neutral-100" />
        }
      >
        <CalendarSection monthKey={monthKey} today={today} />
      </Suspense>

      {/* Gewicht steht bereits als Wert über dem Diagramm darunter, deshalb
          keine eigene Kachel dafür hier. */}
      <StatTile
        label="Body fat"
        value={latestMeasurement ? `${formatPercent(latestMeasurement.bodyFatPct)} %` : "—"}
        hint={bodyFatDelta === null ? undefined : `${formatSigned(bodyFatDelta, formatPercent)} %`}
        className="max-w-[calc(50%-0.375rem)]"
      />

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {latestWeight && <WeightMetricCard logs={weightLogs} today={today} />}

        {/* Neben dem Gewichtsverlauf statt darunter: beides sind Zahlen, die
            über die Zeit besser werden sollen, nur einmal als Kurve, einmal als
            Rangliste. */}
        <RecordsSection records={exerciseRecords} />
      </div>

      {latestMeasurement && (
        <MetricCard
          title="Body fat"
          value={`${formatPercent(latestMeasurement.bodyFatPct)} %`}
          footer={
            <BodyComposition
              latest={latestMeasurement}
              previous={previousMeasurement}
              weightLogs={weightLogs}
            />
          }
        >
          <BodyFatChartLazy entries={measurements} />
        </MetricCard>
      )}

      <TrainingActivity weeks={weeks} />

      {!latestWeight && !latestMeasurement && (
        <p className="text-sm text-neutral-500">
          No entries yet — log a weight or your measurements above.
        </p>
      )}

      {(latestWeight || latestMeasurement) && (
        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          {latestWeight && (
            <div>
              <h2 className="mb-2 text-sm font-medium text-neutral-500">Weight</h2>
              {/* Begrenzte Höhe mit eigenem Scrollbereich: die Abfrage liefert
                  bis zu 365 Einträge, und seit Gewicht und Maße auf einer Seite
                  stehen, läge alles darunter unerreichbar weit unten. */}
              <div className="max-h-80 overflow-y-auto overscroll-contain pr-1">
                <WeightHistoryList logs={weightLogs} />
              </div>
            </div>
          )}
          {latestMeasurement && (
            <div>
              <h2 className="mb-2 text-sm font-medium text-neutral-500">Measurements</h2>
              <div className="max-h-80 overflow-y-auto overscroll-contain pr-1">
                <MeasurementHistoryList entries={measurements} />
              </div>
            </div>
          )}
        </div>
      )}

      <form action={logoutAction} className="pt-4">
        <button
          type="submit"
          className="rounded-lg text-sm text-neutral-400 underline underline-offset-2 transition-colors hover:text-neutral-900"
        >
          Log out
        </button>
      </form>
    </main>
  );
}
