export type UserProfileField = "name" | "lastName" | "phoneNumber";

export function validateProfileName(value: string, label: "Name" | "Last name") {
  const length = value.trim().length;
  return length < 3 || length > 10
    ? `${label} must contain between 3 and 10 characters.`
    : undefined;
}

export function validateProfilePhoneNumber(value: string) {
  return value.trim() && value.length > 20
    ? "Phone number must contain at most 20 characters."
    : undefined;
}

export function normalizeProfilePhoneNumber(value: string) {
  return value.trim() ? value : null;
}
