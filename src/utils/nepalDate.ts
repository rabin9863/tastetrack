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

const nepalHour = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kathmandu", hour: "2-digit", hourCycle: "h23",
});
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export function nepalBusinessPeriod(date: Date) {
  const businessDate = nepalDateInput(date);
  const hourText = nepalHour.format(date);
  const dayOfWeekNumber = new Date(`${businessDate}T00:00:00Z`).getUTCDay();
  return {
    businessDate, businessMonth: businessDate.slice(0, 7), hour: Number(hourText), hourKey: `${businessDate}T${hourText}`,
    dayOfWeekNumber, dayOfWeek: weekdays[dayOfWeekNumber],
  };
}
