import { CoreValidationError } from "@/utils/coreValidation";

const dateParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kathmandu", year: "numeric", month: "2-digit", day: "2-digit",
});

export function nepalDateInput(date: Date) {
  const parts = dateParts.formatToParts(date);
  return ["year", "month", "day"].map((key) => parts.find((part) => part.type === key)?.value).join("-");
}

export function nepalStartOfDay(value: string) {
  const date = new Date(`${value}T00:00:00+05:45`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime()) || nepalDateInput(date) !== value) {
    throw new CoreValidationError("Enter a valid date.");
  }
  return date;
}
