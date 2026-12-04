import { normalizeNepalPhoneNumber } from "@/utils/phone";

export class CoreValidationError extends Error {}

export function requiredText(value: string, label: string, max: number) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) {
    throw new CoreValidationError(`Enter ${label} using 1 to ${max} characters.`);
  }
  return trimmed;
}

export function optionalText(value: string | null | undefined, label: string, max: number) {
  return value?.trim() ? requiredText(value, label, max) : null;
}

export function optionalPhone(value?: string | null) {
  if (!value?.trim()) return null;
  const phone = normalizeNepalPhoneNumber(value);
  if (!phone.isValid) throw new CoreValidationError(phone.error ?? "Enter a valid Nepal mobile number.");
  return phone.normalized;
}

export function optionalEmail(value?: string | null) {
  const email = optionalText(value, "an email address", 254)?.toLowerCase() ?? null;
  const syntax = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  if (email && (!syntax.test(email) || email.indexOf("@") > 64)) {
    throw new CoreValidationError("Enter a valid email address.");
  }
  return email;
}

export function optionalImage(value?: string | null) {
  const url = optionalText(value, "an image URL", 2048);
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" && !parsed.username && !parsed.password && parsed.href.length <= 2048) return parsed.href;
  } catch {
    // An invalid URL receives the same form message as an insecure URL.
  }
  throw new CoreValidationError("Enter an HTTPS image URL.");
}

export function boundedNumber(value: number, label: string, min = 0, max = 1_000_000_000) {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new CoreValidationError(`${label} must be between ${min} and ${max.toLocaleString("en-NP")}.`);
  }
  return value;
}

export function option<T extends string>(value: string, allowed: readonly T[], label: string): T {
  const matched = allowed.find((entry) => entry === value);
  if (matched === undefined) throw new CoreValidationError(`Choose a valid ${label}.`);
  return matched;
}

export const recordStatuses = ["active", "inactive"] as const;
export const menuStatuses = [...recordStatuses, "out_of_stock"] as const;
export const maxStaffBranches = 4;
export const quantityScale = 1000;

export function quantityInThousandths(value: number) {
  boundedNumber(value, "Quantity", 0, 1_000_000);
  const exact = value * quantityScale;
  const integer = Math.round(exact);
  if (Math.abs(integer - exact) > 0.000001) {
    throw new CoreValidationError("Enter a quantity with up to three decimal places.");
  }
  return integer;
}

export function coreErrorMessage(error: unknown) {
  if (error instanceof CoreValidationError) return error.message;
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : "";
  if (code === "permission-denied") return "This change could not be authorized. Check your access and the selected records.";
  if (code === "unavailable" || code === "deadline-exceeded") return "The connection was interrupted. Try again when you are online.";
  if (code === "aborted") return "This record changed while you were editing it. Try saving again.";
  if (process.env.NODE_ENV === "development") console.warn("TasteTrack operational write", error);
  return "Unable to save this change. Please try again.";
}
