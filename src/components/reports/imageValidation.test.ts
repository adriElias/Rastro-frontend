import { describe, expect, it } from "vitest";
import { validateImageMetadata } from "@/components/reports/imageValidation";

const MAX_IMAGE_SIZE_BYTES = 5_242_880;

function createFile(name: string, type: string, size = 1): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe("validateImageMetadata", () => {
  it.each([
    ["photo.jpg", "image/jpeg"],
    ["photo.jpeg", "image/jpeg"],
    ["photo.png", "image/png"],
    ["photo.webp", "image/webp"],
    ["photo.JPG", "image/jpeg"],
    ["photo.JpEg", "image/jpeg"],
    ["photo.PNG", "image/png"],
    ["photo.WeBp", "image/webp"],
  ])("accepts supported metadata for %s", (name, type) => {
    expect(validateImageMetadata(createFile(name, type))).toEqual({ valid: true });
  });

  it("observes that the native File constructor normalizes MIME metadata", () => {
    const file = createFile("photo.jpg", "IMAGE/JPEG");

    expect(file.type).toBe("image/jpeg");
    expect(validateImageMetadata(file)).toEqual({ valid: true });
  });

  it.each([
    { size: 0, expectedCode: "EMPTY_FILE" },
    { size: 1, expectedCode: undefined },
    { size: MAX_IMAGE_SIZE_BYTES - 1, expectedCode: undefined },
    { size: MAX_IMAGE_SIZE_BYTES, expectedCode: undefined },
    { size: MAX_IMAGE_SIZE_BYTES + 1, expectedCode: "IMAGE_TOO_LARGE" },
  ])("validates actual File.size boundary $size", ({ size, expectedCode }) => {
    const file = createFile("photo.jpg", "image/jpeg", size);

    expect(file.size).toBe(size);
    if (expectedCode === undefined) {
      expect(validateImageMetadata(file)).toEqual({ valid: true });
    } else {
      expect(validateImageMetadata(file)).toMatchObject({ valid: false, code: expectedCode });
    }
  });

  it.each([
    ["photo", "image/jpeg"],
    ["photo.", "image/jpeg"],
    ["photo.gif", "image/gif"],
    ["photo.svg", "image/svg+xml"],
    ["photo.heic", "image/heic"],
    ["photo.pdf", "application/pdf"],
    ["photo.jpg.exe", "image/jpeg"],
  ])("rejects unsupported final extension in %s", (name, type) => {
    expect(validateImageMetadata(createFile(name, type))).toMatchObject({
      valid: false,
      code: "UNSUPPORTED_EXTENSION",
    });
  });

  it("rejects a supported extension followed by whitespace without trimming the filename", () => {
    const file = createFile("photo.jpg ", "image/jpeg");

    expect(file.name).toBe("photo.jpg ");
    expect(validateImageMetadata(file)).toMatchObject({
      valid: false,
      code: "UNSUPPORTED_EXTENSION",
    });
  });

  it.each(["", "image/gif", "image/svg+xml", "image/heic", "application/pdf", "application/octet-stream"])(
    "rejects unsupported MIME type %j",
    (type) => {
      expect(validateImageMetadata(createFile("photo.jpg", type))).toMatchObject({
        valid: false,
        code: "UNSUPPORTED_MIME",
      });
    },
  );

  it.each([
    ["photo.jpg", "image/png"],
    ["photo.jpeg", "image/webp"],
    ["photo.png", "image/jpeg"],
    ["photo.webp", "image/png"],
  ])("rejects supported but inconsistent metadata for %s and %s", (name, type) => {
    expect(validateImageMetadata(createFile(name, type))).toMatchObject({
      valid: false,
      code: "FORMAT_MISMATCH",
    });
  });

  it.each([
    {
      file: createFile("photo.gif", "application/pdf", 0),
      code: "EMPTY_FILE",
    },
    {
      file: createFile("photo.gif", "application/pdf", MAX_IMAGE_SIZE_BYTES + 1),
      code: "IMAGE_TOO_LARGE",
    },
    {
      file: createFile("photo.gif", "application/pdf"),
      code: "UNSUPPORTED_EXTENSION",
    },
    {
      file: createFile("photo.jpg", "application/pdf"),
      code: "UNSUPPORTED_MIME",
    },
    {
      file: createFile("photo.jpg", "image/png"),
      code: "FORMAT_MISMATCH",
    },
  ])("returns $code according to deterministic error precedence", ({ file, code }) => {
    expect(validateImageMetadata(file)).toMatchObject({ valid: false, code });
  });

  it("does not modify File metadata and returns equivalent results repeatedly", () => {
    const file = createFile("photo.JPEG", "image/jpeg");
    const before = { name: file.name, type: file.type, size: file.size };

    const firstResult = validateImageMetadata(file);
    const secondResult = validateImageMetadata(file);

    expect({ name: file.name, type: file.type, size: file.size }).toEqual(before);
    expect(secondResult).toEqual(firstResult);
  });

  it("accepts arbitrary non-empty bytes when the supported metadata is valid", () => {
    const file = new File([new Uint8Array([0, 1, 2, 3, 4])], "not-an-image.png", {
      type: "image/png",
    });

    expect(validateImageMetadata(file)).toEqual({ valid: true });
  });
});
