"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { boxedTooltipStyle, chartMargin, gridProps, lineCursor, xAxisProps, yAxisProps } from "@/components/charts/chart-style";
import type { NetWorthReport } from "@/lib/analytics/net-worth";
import { formatMonthYear } from "@/lib/format";

export function LeverageChart({ report, currencyIndex, startDate, endDate }: {
  report: NetWorthReport;
  currencyIndex: number;
  startDate: string;
  endDate: string;
}) {
  const data = report.periods.flatMap((period, index) => {
    const point = report.exposures[currencyIndex]?.[index];
    if (period < startDate || period > endDate || !point) return [];
    return [{ period, label: index === report.periods.length - 1 ? "Current" : formatMonthYear(period), leverage: point.leverage }];
  });
  const latest = data.at(-1);

  return (
    <section className="mt-8 border-t border-zinc-300 pt-6" aria-label="Leverage ratio">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-medium text-black">Leverage ratio</h2>
        <div className="text-right">
          <p className="text-sm text-zinc-600">{latest?.label ?? "Selected range"}</p>
          <p className="text-lg font-semibold tabular-nums text-black">{latest?.leverage == null ? "—" : `${latest.leverage.toFixed(2)}×`}</p>
        </div>
      </div>
      {data.some((point) => point.leverage !== null) ? (
        <div className="h-70 w-full" aria-label="Leverage ratio over time">
          <ResponsiveContainer>
            <LineChart data={data} margin={chartMargin}>
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="label" {...xAxisProps} />
              <YAxis {...yAxisProps} domain={["auto", "auto"]} tickFormatter={(value: number) => `${value.toFixed(2)}×`} />
              <ReferenceLine y={1} ifOverflow="extendDomain" stroke="#a1a1aa" strokeDasharray="3 3" />
              <Tooltip cursor={lineCursor} contentStyle={boxedTooltipStyle} formatter={(value) => [typeof value === "number" ? `${value.toFixed(2)}×` : "—", "Leverage"]} />
              <Line type="linear" dataKey="leverage" stroke="#171717" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : <p className="border border-zinc-300 px-4 py-3 text-sm text-zinc-700">No leverage ratio is available in the selected range.</p>}
      <p className="mt-3 text-xs text-zinc-600">Leverage is gross exposure divided by net worth. Negative cash is excluded from gross exposure; unclassified assets are treated as unleveraged. Missing prices can understate exposure.</p>
    </section>
  );
}
