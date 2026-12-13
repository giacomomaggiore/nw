"use client";

import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { chartMargin, gridProps, lineCursor, xAxisProps, yAxisProps } from "@/components/charts/chart-style";
import type { ExposurePoint } from "@/lib/analytics/net-worth-exposure";
import type { NetWorthReport } from "@/lib/analytics/net-worth";
import { formatAxisValue, formatInteger, formatMonthYear, formatPercent } from "@/lib/format";
import type { AssetClass } from "@/types/workbook";

const CLASSES: Array<{ key: AssetClass; name: string; color: string }> = [
  { key: "equities", name: "Equities", color: "var(--palette-watermelon)" },
  { key: "bonds", name: "Bonds", color: "var(--palette-sunflower)" },
  { key: "cash", name: "Cash", color: "var(--palette-celadon)" },
  { key: "commodities", name: "Commodities", color: "var(--palette-old-gold)" },
  { key: "alternatives", name: "Alternatives", color: "var(--palette-brick)" },
  { key: "unclassified", name: "Unclassified", color: "color-mix(in srgb, var(--palette-celadon) 70%, black)" },
];

type ChartPoint = ExposurePoint & { label: string; period: string };

function areaBounds(point: ChartPoint, key: AssetClass, sign: "positive" | "negative"): [number, number] | null {
  if (point.netWorth === null) return null;
  const index = CLASSES.findIndex((item) => item.key === key);
  const base = CLASSES.slice(0, index).reduce((sum, item) => sum + point[sign][item.key], 0);
  return [base, base + point[sign][key]];
}

export function ExposureTooltip({ active, payload, currency }: { active?: boolean; payload?: Array<{ payload?: ChartPoint }>; currency: string }) {
  const point = payload?.[0]?.payload;
  if (!active || !point || point.netWorth === null) return null;
  return (
    <div className="border border-zinc-900 bg-white px-3 py-2 text-xs">
      <p className="mb-1 font-medium text-zinc-900">{point.label}</p>
      {CLASSES.flatMap(({ key, name }) => [
        point.positive[key] !== 0 && <p key={`${key}-positive`}>{name}: {formatInteger(point.positive[key])} {currency} ({formatPercent(point.shares?.positive[key] ?? null, { digits: 1 })} of net worth)</p>,
        point.negative[key] !== 0 && <p key={`${key}-negative`}>{name} (negative): {formatInteger(point.negative[key])} {currency} ({formatPercent(point.shares?.negative[key] ?? null, { digits: 1 })} of net worth)</p>,
      ])}
      <p>Net worth: {formatInteger(point.netWorth)} {currency}</p>
      <p>Gross exposure: {formatInteger(point.grossExposure ?? 0)} {currency}</p>
    </div>
  );
}

export function NetWorthByAssetClass({ report, currencyIndex, startDate, endDate }: {
  report: NetWorthReport;
  currencyIndex: number;
  startDate: string;
  endDate: string;
}) {
  const currency = report.currencies[currencyIndex];
  const data = report.periods.flatMap((period, index): ChartPoint[] => {
    const point = report.exposures[currencyIndex]?.[index];
    if (period < startDate || period > endDate || !point) return [];
    return [{ ...point, period, label: index === report.periods.length - 1 ? "Current" : formatMonthYear(period) }];
  });
  return (
    <section className="mt-8 border-t border-zinc-300 pt-6" aria-label="Net worth by asset class">
      <h2 className="mb-4 font-medium text-black">Net Worth by asset class</h2>
      {data.some((point) => point.netWorth !== null) ? (
        <>
          <div className="h-80 w-full" aria-label={`Asset-class exposure in ${currency}`}>
            <ResponsiveContainer>
              <ComposedChart data={data} margin={chartMargin}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="label" {...xAxisProps} />
                <YAxis {...yAxisProps} tickFormatter={formatAxisValue} />
                <ReferenceLine y={0} stroke="#525252" />
                <Tooltip content={<ExposureTooltip currency={currency} />} cursor={lineCursor} />
                {CLASSES.flatMap(({ key, color }) => (["positive", "negative"] as const).map((sign) => (
                  <Area key={`${key}-${sign}`} type="linear" dataKey={(point: ChartPoint) => areaBounds(point, key, sign)} stroke={color} fill={color} fillOpacity={0.68} connectNulls={false} isAnimationActive={false} />
                )))}
                <Line type="linear" dataKey="netWorth" name="Net worth" stroke="#171717" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-zinc-700" aria-label="Chart legend">
            {CLASSES.map(({ key, name, color }) => <span key={key} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5" style={{ backgroundColor: color }} />{name}</span>)}
            <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-zinc-900" />Net worth</span>
          </div>
        </>
      ) : <p className="border border-zinc-300 px-4 py-3 text-sm text-zinc-700">No net-worth values are available in the selected range.</p>}
    </section>
  );
}
