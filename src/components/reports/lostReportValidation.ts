import {
  normalizeCoordinates,
  normalizeSearchRadiusKm,
  type Coordinates,
} from "@/components/reports/locationValidation";

export type AgeUnit = "MONTHS" | "YEARS";

export type ApproxAgeValidationResult =
  | { valid: true; value?: { approxAge: number; ageUnit: AgeUnit } }
  | { valid: false; field: "approxAge" | "ageUnit"; message: string };

export type LostAtValidationResult =
  | { valid: true; value: { lostAt: string } }
  | { valid: false; errors: Partial<Record<"lostDate" | "lostTime", string>> };

export type LostReportFormField =
  | "animalType"
  | "title"
  | "description"
  | "approxAge"
  | "ageUnit"
  | "lostDate"
  | "lostTime"
  | "location"
  | "searchRadiusKm";

export type AnimalType = "DOG" | "CAT" | "BIRD" | "OTHER";

export type LostReportFormInput = {
  animalType: string;
  title: string;
  description: string;
  approxAge: string;
  ageUnit: string;
  lostDate: string;
  lostTime: string;
  location: Coordinates | null;
  searchRadiusKm: number | null;
};

export type NormalizedLostReportForm = {
  animalType: AnimalType;
  title: string;
  description: string;
  lostAt: string;
  location: Coordinates;
  searchRadiusKm: number;
  approxAge?: number;
  ageUnit?: AgeUnit;
};

export type LostReportFormValidationResult =
  | { valid: true; value: NormalizedLostReportForm }
  | { valid: false; errors: Partial<Record<LostReportFormField, string>> };

export function formatLocalCalendarDate(referenceTime: Date, dayOffset = 0): string {
  const localDate = new Date(referenceTime.getTime());
  localDate.setDate(localDate.getDate() + dayOffset);

  const year = String(localDate.getFullYear()).padStart(4, "0");
  const month = String(localDate.getMonth() + 1).padStart(2, "0");
  const day = String(localDate.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

const DECIMAL_INTEGER_PATTERN = /^[0-9]+$/;
const ANIMAL_TYPES: readonly AnimalType[] = ["DOG", "CAT", "BIRD", "OTHER"];
export const LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM = [1, 5, 10, 20] as const;
export const LOST_AT_AFTER_REPORT_CREATION_MESSAGE =
  "The lost date and time cannot be later than the report creation date.";

function isAnimalType(value: string): value is AnimalType {
  return ANIMAL_TYPES.some((animalType) => animalType === value);
}

export function validateApproxAge(age: string, ageUnit: string): ApproxAgeValidationResult {
  if (age.trim() === "") return { valid: true };

  if (!DECIMAL_INTEGER_PATTERN.test(age)) {
    if (ageUnit !== "MONTHS" && ageUnit !== "YEARS") {
      return { valid: false, field: "approxAge", message: "Enter a positive whole number" };
    }
    return {
      valid: false,
      field: "approxAge",
      message: ageUnit === "YEARS"
        ? "Age must be a whole number between 1 and 40 years."
        : "Age must be a whole number between 1 and 480 months.",
    };
  }

  if (ageUnit !== "MONTHS" && ageUnit !== "YEARS") {
    return { valid: false, field: "ageUnit", message: "Select months or years" };
  }

  const maximum = ageUnit === "YEARS" ? 40 : 480;
  const message = ageUnit === "YEARS"
    ? "Age must be a whole number between 1 and 40 years."
    : "Age must be a whole number between 1 and 480 months.";

  const approxAge = Number(age);
  if (!Number.isSafeInteger(approxAge) || approxAge < 1 || approxAge > maximum) {
    return { valid: false, field: "approxAge", message };
  }

  return { valid: true, value: { approxAge, ageUnit } };
}

export function parseLocalLostAt(
  lostDate: string,
  lostTime: string,
  referenceTime: Date,
  maximumLostAtMessage = "Lost date and time cannot be in the future",
): LostAtValidationResult {
  const errors: Partial<Record<"lostDate" | "lostTime", string>> = {};

  if (lostDate === "") {
    errors.lostDate = "Enter the date your pet was lost";
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(lostDate)) {
    errors.lostDate = "Enter a date in YYYY-MM-DD format";
  }

  if (lostTime === "") {
    errors.lostTime = "Enter the approximate time your pet was lost";
  } else if (!/^\d{2}:\d{2}$/.test(lostTime)) {
    errors.lostTime = "Enter a time in HH:mm format";
  }

  if (errors.lostDate === undefined) {
    const [year, month, day] = lostDate.split("-").map(Number);
    const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

    if (month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]) {
      errors.lostDate = "Enter a valid calendar date";
    }
  }

  if (errors.lostTime === undefined) {
    const [hour, minute] = lostTime.split(":").map(Number);
    if (hour > 23) {
      errors.lostTime = "Hour must be between 00 and 23";
    } else if (minute > 59) {
      errors.lostTime = "Minute must be between 00 and 59";
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const [year, month, day] = lostDate.split("-").map(Number);
  const [hour, minute] = lostTime.split(":").map(Number);

  // setFullYear avoids Date's special handling of constructor years 0 through 99.
  const localDateTime = new Date(0);
  localDateTime.setFullYear(year, month - 1, day);
  localDateTime.setHours(hour, minute, 0, 0);

  if (
    localDateTime.getFullYear() !== year
    || localDateTime.getMonth() !== month - 1
    || localDateTime.getDate() !== day
    || localDateTime.getHours() !== hour
    || localDateTime.getMinutes() !== minute
  ) {
    return { valid: false, errors: { lostTime: "This local date and time does not exist" } };
  }

  const instant = localDateTime.getTime();
  const referenceInstant = referenceTime.getTime();
  if (!Number.isFinite(instant) || !Number.isFinite(referenceInstant)) {
    return { valid: false, errors: { lostTime: "Unable to validate the lost date and time" } };
  }
  if (instant > referenceInstant) {
    return { valid: false, errors: { lostTime: maximumLostAtMessage } };
  }

  return { valid: true, value: { lostAt: localDateTime.toISOString() } };
}

export function validateLostReportForm(
  input: LostReportFormInput,
  referenceTime: Date,
  supportedRadiusOptions: readonly number[] = LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM,
  maximumRadiusKm = 20,
  maximumLostAtMessage?: string,
): LostReportFormValidationResult {
  const errors: Partial<Record<LostReportFormField, string>> = {};

  if (!isAnimalType(input.animalType)) {
    errors.animalType = "Select a supported animal type";
  }

  const title = input.title.trim();
  if (title === "") {
    errors.title = "Enter a report title";
  } else if (title.length > 150) {
    errors.title = "Title must not exceed 150 characters";
  }

  const description = input.description.trim();
  if (description === "") {
    errors.description = "Enter a description";
  }

  const ageResult = validateApproxAge(input.approxAge, input.ageUnit);
  if (ageResult.valid === false) errors[ageResult.field] = ageResult.message;

  const lostAtResult = parseLocalLostAt(input.lostDate, input.lostTime, referenceTime, maximumLostAtMessage);
  if (lostAtResult.valid === false) Object.assign(errors, lostAtResult.errors);

  const location = input.location === null
    ? null
    : normalizeCoordinates(input.location.latitude, input.location.longitude);
  if (location === null) errors.location = "Select a valid location";

  const isSelectableRadius = supportedRadiusOptions.some(
    (radius) => radius === input.searchRadiusKm,
  );
  const searchRadiusKm = isSelectableRadius
    ? normalizeSearchRadiusKm(input.searchRadiusKm, maximumRadiusKm)
    : null;
  if (searchRadiusKm === null) errors.searchRadiusKm = "Select a supported search radius";

  if (Object.keys(errors).length > 0) return { valid: false, errors };

  if (
    !isAnimalType(input.animalType)
    || !ageResult.valid
    || !lostAtResult.valid
    || location === null
    || searchRadiusKm === null
  ) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    value: {
      animalType: input.animalType,
      title,
      description,
      ...ageResult.value,
      lostAt: lostAtResult.value.lostAt,
      location,
      searchRadiusKm,
    },
  };
}
