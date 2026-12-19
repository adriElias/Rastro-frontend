import { normalizeCoordinates, normalizeSearchRadiusKm, type Coordinates } from "@/components/reports/locationValidation";
import {
  type AgeUnit,
  type AnimalType,
  formatLocalCalendarDate,
  LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM,
  validateApproxAge,
} from "@/components/reports/lostReportValidation";

export type FoundReportFormField = "animalType" | "title" | "description" | "approxAge" | "ageUnit"
  | "foundDate" | "foundTime" | "location" | "searchRadiusKm";

export type FoundReportFormInput = {
  animalType: string;
  title: string;
  description: string;
  approxAge: string;
  ageUnit: string;
  foundDate: string;
  foundTime: string;
  location: Coordinates | null;
  searchRadiusKm: number | null;
};

export type NormalizedFoundReportForm = {
  animalType: AnimalType;
  title: string;
  description: string;
  foundAt: string;
  location: Coordinates;
  searchRadiusKm: number;
  approxAge?: number;
  ageUnit?: AgeUnit;
};

export type FoundReportFormValidationResult =
  | { valid: true; value: NormalizedFoundReportForm }
  | { valid: false; errors: Partial<Record<FoundReportFormField, string>> };

export function validateFoundReportForm(
  input: FoundReportFormInput,
  referenceTime: Date,
  supportedRadiusOptions: readonly number[] = LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM,
  maximumRadiusKm = 20,
  maximumFoundAtMessage = "Found date and time cannot be in the future",
): FoundReportFormValidationResult {
  const errors: Partial<Record<FoundReportFormField, string>> = {};
  const supportedAnimals: readonly AnimalType[] = ["DOG", "CAT", "BIRD", "OTHER"];
  if (!supportedAnimals.includes(input.animalType as AnimalType)) errors.animalType = "Select a supported animal type";
  const title = input.title.trim();
  if (!title) errors.title = "Enter a report title";
  else if (title.length > 150) errors.title = "Title must not exceed 150 characters";
  const description = input.description.trim();
  if (!description) errors.description = "Enter a description";

  const ageResult = validateApproxAge(input.approxAge, input.ageUnit);
  if (ageResult.valid === false) errors[ageResult.field] = ageResult.message;

  const dateResult = parseFoundAt(input.foundDate, input.foundTime, referenceTime, maximumFoundAtMessage);
  if (dateResult.valid === true) {
    // normalized below
  } else Object.assign(errors, dateResult.errors);

  const location = input.location === null
    ? null
    : normalizeCoordinates(input.location.latitude, input.location.longitude);
  if (!location) errors.location = "Select a valid location";
  const selectableRadius = supportedRadiusOptions.some((radius) => radius === input.searchRadiusKm);
  const searchRadiusKm = selectableRadius ? normalizeSearchRadiusKm(input.searchRadiusKm, maximumRadiusKm) : null;
  if (searchRadiusKm === null) errors.searchRadiusKm = "Select a supported search radius";

  if (Object.keys(errors).length || !dateResult.valid || !supportedAnimals.includes(input.animalType as AnimalType)
      || ageResult.valid === false || !location || searchRadiusKm === null) return { valid: false, errors };
  return {
    valid: true,
    value: {
      animalType: input.animalType as AnimalType,
      title,
      description,
      foundAt: dateResult.foundAt,
      location,
      searchRadiusKm,
      ...ageResult.value,
    },
  };
}

function parseFoundAt(date: string, time: string, referenceTime: Date, maximumFoundAtMessage: string):
  | { valid: true; foundAt: string }
  | { valid: false; errors: Partial<Record<"foundDate" | "foundTime", string>> } {
  const errors: Partial<Record<"foundDate" | "foundTime", string>> = {};
  if (!date) errors.foundDate = "Enter the date the animal was found";
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.foundDate = "Enter a date in YYYY-MM-DD format";
  if (!time) errors.foundTime = "Enter the approximate time the animal was found";
  else if (!/^\d{2}:\d{2}$/.test(time)) errors.foundTime = "Enter a time in HH:mm format";
  if (Object.keys(errors).length) return { valid: false, errors };
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]) {
    return { valid: false, errors: { foundDate: "Enter a valid calendar date" } };
  }
  if (hour > 23 || minute > 59) return { valid: false, errors: { foundTime: "Enter a valid time" } };
  const localDateTime = new Date(0);
  localDateTime.setFullYear(year, month - 1, day);
  localDateTime.setHours(hour, minute, 0, 0);
  if (localDateTime.getFullYear() !== year || localDateTime.getMonth() !== month - 1
      || localDateTime.getDate() !== day || localDateTime.getHours() !== hour || localDateTime.getMinutes() !== minute) {
    return { valid: false, errors: { foundTime: "This local date and time does not exist" } };
  }
  if (!Number.isFinite(localDateTime.getTime()) || localDateTime.getTime() > referenceTime.getTime()) {
    return { valid: false, errors: { foundTime: maximumFoundAtMessage } };
  }
  return { valid: true, foundAt: localDateTime.toISOString() };
}

export { formatLocalCalendarDate };
