export type ImageValidationErrorCode =
  | "EMPTY_FILE"
  | "IMAGE_TOO_LARGE"
  | "UNSUPPORTED_EXTENSION"
  | "UNSUPPORTED_MIME"
  | "FORMAT_MISMATCH";

export type ImageValidationResult =
  | { valid: true }
  | { valid: false; code: ImageValidationErrorCode; message: string };

const MAX_IMAGE_SIZE_BYTES = 5_242_880;

const MIME_TYPE_BY_EXTENSION = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
} as const;

type SupportedExtension = keyof typeof MIME_TYPE_BY_EXTENSION;

const ERROR_MESSAGES: Record<ImageValidationErrorCode, string> = {
  EMPTY_FILE: "Choose a non-empty image file.",
  IMAGE_TOO_LARGE: "Image must be 5 MiB or smaller.",
  UNSUPPORTED_EXTENSION: "Choose a JPEG, PNG or WebP image.",
  UNSUPPORTED_MIME: "The image file type is not supported.",
  FORMAT_MISMATCH: "The file extension does not match its image type.",
};

function invalid(code: ImageValidationErrorCode): ImageValidationResult {
  return { valid: false, code, message: ERROR_MESSAGES[code] };
}

function isSupportedExtension(extension: string): extension is SupportedExtension {
  return Object.hasOwn(MIME_TYPE_BY_EXTENSION, extension);
}

export function validateImageMetadata(file: File): ImageValidationResult {
  if (file.size === 0) return invalid("EMPTY_FILE");
  if (file.size > MAX_IMAGE_SIZE_BYTES) return invalid("IMAGE_TOO_LARGE");

  const finalExtension = file.name.split(".").at(-1)?.toLowerCase() ?? "";
  if (!file.name.includes(".") || !isSupportedExtension(finalExtension)) {
    return invalid("UNSUPPORTED_EXTENSION");
  }

  const mimeType = file.type.toLowerCase();
  if (!Object.values(MIME_TYPE_BY_EXTENSION).some((supportedMimeType) => supportedMimeType === mimeType)) {
    return invalid("UNSUPPORTED_MIME");
  }

  if (MIME_TYPE_BY_EXTENSION[finalExtension] !== mimeType) {
    return invalid("FORMAT_MISMATCH");
  }

  return { valid: true };
}
