import { CoreValidationError, requiredText } from "@/utils/coreValidation";

export const passwordRequirements =
  "Use at least 8 characters with an uppercase letter, a lowercase letter, and a number.";

export function accountEmail(value: string) {
  const email = value.trim().toLowerCase();

  if (!email) {
    throw new CoreValidationError("Enter your email address.");
  }

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new CoreValidationError("Enter a valid email address.");
  }

  return email;
}

export function accountName(value: string) {
  const name = requiredText(value, "your full name", 100);

  if (name.length < 2) {
    throw new CoreValidationError(
      "Enter at least two characters for your name.",
    );
  }

  return name;
}

export function loginPassword(password: string) {
  if (!password.trim()) {
    throw new CoreValidationError("Enter your password.");
  }

  return password;
}

export function registrationPassword(password: string) {
  loginPassword(password);

  if (
    password.length < 8 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    throw new CoreValidationError(passwordRequirements);
  }

  return password;
}
