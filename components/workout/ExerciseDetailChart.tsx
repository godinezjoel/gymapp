"use client";

import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatKg, formatShortDate } from "@/lib/utils/format";
import { ChartTooltip } from "@/components/analytics/ChartTooltip";
import type { ExerciseChartPoint } from "@/lib/utils/exerciseDetail";

// Linie statt Fläche (anders als WeightChart): hier geht es um einzelne
// Trainingstage, nicht um eine dichte Tagesreihe – die Punkte je Workout
// sollen als solche erkennbar bleiben.
export function ExerciseDetailChart({ data }: { data: ExerciseChartPoint[] }) {
  const points = useMemo(
    () => data.map((point) => ({ date: point.date, weight: point.topWeightKg })),
    [data],
  );

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={points} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="#f5f5f5" />
        <XAxis
          dataKey="date"
          tickFormatter={formatShortDate}
          tick={{ fontSize: 11, fill: "#a3a3a3" }}
          tickLine={false}
          axisLine={false}
          minTickGap={44}
        />
        <YAxis
          domain={["dataMin - 1", "dataMax + 1"]}
          tick={{ fontSize: 11, fill: "#a3a3a3" }}
          tickLine={false}
          axisLine={false}
          width={32}
          tickFormatter={(value: number) => String(Math.round(value))}
        />
        <Tooltip
          content={<ChartTooltip unit="kg" format={formatKg} />}
          cursor={{ stroke: "#d4d4d4", strokeWidth: 1 }}
        />
        <Line
          type="monotone"
          dataKey="weight"
          stroke="#171717"
          strokeWidth={2}
          dot={{ r: 3, strokeWidth: 0, fill: "#171717" }}
          activeDot={{ r: 4, strokeWidth: 0, fill: "#171717" }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
