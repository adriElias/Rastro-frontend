import type { TFunction } from "i18next";
import { LOST_AT_AFTER_REPORT_CREATION_MESSAGE } from "@/components/reports/lostReportValidation";

export type ReportSubmissionMessage = {
  key: string;
  fieldErrors: Array<{ field: string; message: string }>;
};

const validationKeys: Record<string, string> = {
  "Enter a positive whole number": "positiveWhole",
  "Age must be a whole number between 1 and 40 years.": "ageYears",
  "Age must be a whole number between 1 and 480 months.": "ageMonths",
  "Select months or years": "ageUnit",
  "Select a supported animal type": "animalType",
  "Enter a report title": "titleRequired",
  "Title must not exceed 150 characters": "titleLength",
  "Enter a description": "descriptionRequired",
  "Select a valid location": "location",
  "Select a supported search radius": "radius",
  "Enter the date your pet was lost": "lostDateRequired",
  "Enter a date in YYYY-MM-DD format": "lostDateFormat",
  "Enter the approximate time your pet was lost": "lostTimeRequired",
  "Enter a time in HH:mm format": "timeFormat",
  "Enter a valid calendar date": "calendarDate",
  "Hour must be between 00 and 23": "hourRange",
  "Minute must be between 00 and 59": "minuteRange",
  "This local date and time does not exist": "nonexistentLocalTime",
  "Lost date and time cannot be in the future": "lostDateInvalid",
  "Enter the date the animal was found": "foundDateRequired",
  "Enter the approximate time the animal was found": "foundTimeRequired",
  "Enter a valid time": "foundTimeInvalid",
  "Found date and time cannot be in the future": "foundDateInvalid",
  "must not be blank": "serverBlank",
  [LOST_AT_AFTER_REPORT_CREATION_MESSAGE]: "forms.edit.lostDateAfterCreate",
  "The found date and time cannot be later than the report creation date.": "forms.edit.foundDateAfterCreate",
  "Choose a non-empty image file.": "forms.photo.validation.EMPTY_FILE",
  "Image must be 5 MiB or smaller.": "forms.photo.validation.IMAGE_TOO_LARGE",
  "Choose a JPEG, PNG or WebP image.": "forms.photo.validation.UNSUPPORTED_EXTENSION",
  "The image file type is not supported.": "forms.photo.validation.UNSUPPORTED_MIME",
  "The file extension does not match its image type.": "forms.photo.validation.FORMAT_MISMATCH",
  "Could not prepare the photo preview.": "forms.photo.prepareFailed",
  "Could not prepare the replacement photo preview. Your previous photo was kept.": "forms.photo.replacementPrepareFailed",
  "Could not load the photo preview.": "forms.photo.previewFailed",
  "The replacement preview could not be loaded. Your previous photo was kept.": "forms.photo.replacementPreviewFailed",
};

const fieldKeys: Record<string, string> = {
  animalType: "forms.common.animalType",
  title: "forms.common.reportTitle",
  description: "forms.common.description",
  approxAge: "forms.common.ageOptional",
  ageUnit: "forms.common.ageUnit",
  lostDate: "forms.lost.dateLost",
  lostTime: "forms.lost.approxTime",
  foundDate: "forms.found.dateFound",
  foundTime: "forms.found.approxTime",
  location: "forms.found.foundLocation",
  searchRadiusKm: "forms.radius.label",
};

export function translateReportMessage(message: string, t: TFunction<"reports">) {
  const replacementPrefix = "Your replacement was rejected: ";
  const replacementSuffix = " Your previous photo was kept.";
  if (message.startsWith(replacementPrefix) && message.endsWith(replacementSuffix)) {
    const reason = message.slice(replacementPrefix.length, -replacementSuffix.length);
    return t("forms.photo.replacementRejected", { reason: translateReportMessage(reason, t) });
  }
  const validationKey = validationKeys[message];
  if (!validationKey) return message;
  return validationKey.startsWith("forms.") ? t(validationKey) : t(`forms.validation.${validationKey}`);
}

export function translateReportFieldErrors(
  fieldErrors: Array<{ field: string; message: string }>,
  t: TFunction<"reports">,
) {
  return fieldErrors.map(({ field, message }) => {
    const fieldKey = fieldKeys[field];
    const localizedField = fieldKey ? t(fieldKey) : field;
    const localizedMessage = translateReportMessage(message, t);
    return Object.hasOwn(validationKeys, message)
      ? `${localizedField}: ${localizedMessage}`
      : t("forms.errors.serverField", { field: localizedField });
  }).join("; ");
}

export function reportSubmissionErrorKey(
  code: string | undefined,
  kind: "recoverable" | "rejected" | "uncertain",
  operation: "create" | "update",
  message?: string,
) {
  if (message?.startsWith("Image storage is temporarily unavailable")) return "forms.errors.imageStorageUnavailable";
  if (message === "Some report details need correction.") return "forms.errors.invalidRequest";
  if (code === "IMAGE_TOO_LARGE") return "forms.errors.imageTooLarge";
  if (code === "INVALID_IMAGE") return "forms.errors.invalidImage";
  if (code === "UNSUPPORTED_MEDIA_TYPE") return "forms.errors.unsupportedImage";
  if (code === "IMAGE_STORAGE_UNAVAILABLE") return "forms.errors.imageStorageUnavailable";
  if (code === "INVALID_REQUEST") return "forms.errors.invalidRequest";
  if (code === "REPORT_MODERATION_CONFLICT") return "forms.errors.moderationConflict";
  if (kind === "uncertain") return `forms.errors.${operation === "create" ? "creation" : "update"}Uncertain`;
  return `forms.errors.${operation}Failed`;
}
