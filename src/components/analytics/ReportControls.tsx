"use client";

import { CalendarDays, MapPin } from "lucide-react";
import { useState } from "react";
import { fieldText, SelectField, TextField } from "@/components/operations/Fields";
import { Button } from "@/components/ui/Button";
import type { useAnalyticsBranch, useAnalyticsDates } from "@/hooks/useAnalyticsFilters";
import {
  analyticsPresets, formatAnalyticsRange, validateAnalyticsRange, type AnalyticsPreset,
} from "@/utils/analyticsView";

const presets = Object.entries(analyticsPresets).map(([value, label]) => ({ value, label }));
type BranchControl = ReturnType<typeof useAnalyticsBranch>;
type DateControl = ReturnType<typeof useAnalyticsDates>;

export function ReportControls({ branch, dates }: { branch: BranchControl; dates?: DateControl }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <section aria-label="Analytics filters" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1 sm:max-w-64">
          <SelectField label="Analytics branch" options={branch.options} value={branch.value} onChange={(event) => branch.select(event.target.value)} />
        </div>
        {dates && <div className="min-w-44 flex-1 sm:max-w-52">
          <SelectField label="Date range" options={presets} value={dates.preset} onChange={(event) => {
            setError(null);
            const next = event.target.value as AnalyticsPreset;
            if (next === "custom") dates.setCustom(dates.range);
            dates.select(next);
          }} />
        </div>}
        <p className="flex gap-1.5 self-end py-2.5 text-sm text-slate-600 sm:ml-auto">
          {dates ? <CalendarDays className="size-4 text-red-700" aria-hidden="true" /> : <MapPin className="size-4 text-red-700" aria-hidden="true" />}
          {dates ? `${formatAnalyticsRange(dates.range)} · Nepal time` : `${branch.label} · Lifetime totals`}
        </p>
      </div>
      {dates?.preset === "custom" && (
        <form className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const next = { from: fieldText(form, "from"), through: fieldText(form, "through") };
          const validation = validateAnalyticsRange(next, dates.today, dates.earliest);
          setError(validation);
          if (!validation) dates.setCustom(next);
        }}>
          <TextField label="Start date" type="date" name="from" min={dates.earliest} max={dates.today} defaultValue={dates.range.from} required />
          <TextField label="End date" type="date" name="through" min={dates.earliest} max={dates.today} defaultValue={dates.range.through} required />
          <Button type="submit" className="h-11" variant="outline">Apply range</Button>
        </form>
      )}
      {error && dates?.preset === "custom" && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </section>
  );
}
