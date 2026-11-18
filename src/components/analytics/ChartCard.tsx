"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";

interface ChartDatum {
  label: string;
  value: number;
}

interface ChartCardProps {
  title: string;
  description: string;
  data: ChartDatum[];
  valuePrefix?: string;
}

function formatChartValue(value: unknown, prefix: string) {
  if (value === null || value === undefined) {
    return "";
  }

  if (!prefix || typeof value !== "number") {
    return String(value);
  }

  return `${prefix}${new Intl.NumberFormat("en-NP").format(value)}`;
}

const compactValues = new Intl.NumberFormat("en-NP", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function ChartCard({ title, description, data, valuePrefix = "" }: ChartCardProps) {
  const gradientId = useId();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ left: 0, right: 10, top: 8, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="var(--border)"
                strokeDasharray="4 4"
                vertical={false}
              />
              <XAxis
                axisLine={false}
                dataKey="label"
                tickLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                width={valuePrefix ? 74 : 44}
                tickFormatter={(value) => `${valuePrefix}${compactValues.format(value)}`}
              />
              <Tooltip
                contentStyle={{
                  borderColor: "var(--border)",
                  borderRadius: 8,
                  boxShadow: "0 10px 25px rgba(15, 23, 42, 0.08)",
                }}
                formatter={(value) => formatChartValue(value, valuePrefix)}
              />
              <Area
                dataKey="value"
                fill={`url(#${gradientId})`}
                isAnimationActive={false}
                stroke="var(--primary)"
                strokeWidth={2}
                type="monotone"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
