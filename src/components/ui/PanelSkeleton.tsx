export function PanelSkeleton({ label = "Loading workspace data" }: { label?: string }) {
  return (
    <section role="status" aria-busy="true" className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-5 motion-safe:animate-pulse">
        <div className="h-5 w-40 rounded bg-slate-200" />
        {[1, 2, 3, 4].map((row) => (
          <div key={row} className="grid grid-cols-3 gap-6 border-t border-slate-100 pt-4">
            <div className="h-3 rounded bg-slate-200" />
            <div className="h-3 rounded bg-slate-100" />
            <div className="h-3 rounded bg-slate-100" />
          </div>
        ))}
      </div>
    </section>
  );
}
