export function historicalSaleTimeIssue(occurred: string, now: Date) {
  const time = Date.parse(occurred);
  if (!Number.isFinite(time)) return "Enter a valid historical sale date and time.";
  if (time > now.getTime()) return "Historical sales cannot be dated in the future.";
  return null;
}
