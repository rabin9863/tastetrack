export interface NepalPhoneResult {
  isValid: boolean;
  normalized: string | null;
  error?: string;
}

const NEPAL_MOBILE_PATTERN = /^\+9779\d{9}$/;

export function normalizeNepalPhoneNumber(input: string): NepalPhoneResult {
  const compact = input.replace(/[\s()-]/g, "");

  if (!compact) {
    return {
      isValid: false,
      normalized: null,
      error: "Phone number is required.",
    };
  }

  const withCountryCode = compact.startsWith("+977") ? compact : `+977${compact}`;

  if (!NEPAL_MOBILE_PATTERN.test(withCountryCode)) {
    return {
      isValid: false,
      normalized: null,
      error: "Enter a valid Nepal mobile number in +977 format.",
    };
  }

  return {
    isValid: true,
    normalized: withCountryCode,
  };
}
