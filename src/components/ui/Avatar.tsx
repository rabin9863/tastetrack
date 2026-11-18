export function Avatar({ name, className = "size-9" }: { name?: string | null; className?: string }) {
  const initials = name?.trim().split(/\s+/).slice(0, 2).map((part) => [...part][0]?.toUpperCase()).join("") || "TT";
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-red-100 text-xs font-semibold tracking-wide text-red-800 ${className}`}>{initials}</span>
  );
}
