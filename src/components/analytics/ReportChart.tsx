"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { integerLabel } from "@/utils/analyticsView";
import { formatSaleNpr } from "@/utils/saleMath";

const compact = new Intl.NumberFormat("en-NP", { notation: "compact", maximumFractionDigits: 1 });

interface ChartPoint { label: string; value: number }

export function ReportChart({ title, description, data, money = true, bars = false }: {
  title: string; description?: string; data: ChartPoint[]; money?: boolean; bars?: boolean;
}) {
  const Plot = bars || data.length === 1 ? BarChart : AreaChart;
  const format = (value: number) => money ? formatSaleNpr(value) : integerLabel.format(value);
  return <section aria-label={title} className="min-w-0">
    <Card className="border-slate-200">
      <CardHeader className="pb-3">
        <CardTitle className="text-slate-950">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 500, height: 256 }}>
            <Plot data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 4" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={24}
                tick={{ fill: "#475569", fontSize: 11 }} />
              <YAxis axisLine={false} tickLine={false} width={money ? 48 : 38} allowDecimals={money}
                tick={{ fill: "#475569", fontSize: 11 }} tickFormatter={(value: number) => compact.format(value)} />
              <Tooltip formatter={(value) => [format(Number(value ?? 0)), title]} />
              {bars || data.length === 1
                ? <Bar dataKey="value" fill="#b91c1c" maxBarSize={36} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                : <Area type="linear" dataKey="value" fill="#fef2f2" stroke="#b91c1c" strokeWidth={2} isAnimationActive={false} />}
            </Plot>
          </ResponsiveContainer>
        </div>
        <details className="mt-2 text-sm text-slate-700">
          <summary className="w-fit cursor-pointer font-medium">View chart data</summary>
          <dl className="mt-3 grid max-h-48 grid-cols-2 gap-x-3 overflow-auto rounded-md bg-slate-50 p-3 sm:grid-cols-3">
            {data.map(({ label, value }, index) => <div key={index} className="flex justify-between gap-2 border-b border-slate-200 py-1.5">
              <dt>{label}</dt><dd className="tabular-nums">{format(value)}</dd>
            </div>)}
          </dl>
        </details>
      </CardContent>
    </Card>
  </section>;
}
