// Node built-ins are used only by this Vitest test file to isolate the process timezone.
declare const process: {
  cwd(): string;
  execPath: string;
  env: Record<string, string | undefined>;
};
declare const Buffer: {
  from(value: string, encoding?: string): { toString(encoding: string): string };
};

// @ts-expect-error The app tsconfig excludes Node types, while Vitest runs this file in Node.
import { execFileSync } from "node:child_process";
// @ts-expect-error The app tsconfig excludes Node types, while Vitest runs this file in Node.
import { readFileSync } from "node:fs";
// @ts-expect-error The app tsconfig excludes Node types, while Vitest runs this file in Node.
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";
import type { Coordinates } from "@/components/reports/locationValidation";
import {
  validateApproxAge,
  validateLostReportForm,
} from "@/components/reports/lostReportValidation";

type LostAtInput = {
  lostDate: string;
  lostTime: string;
  referenceTime: string;
  maximumLostAtMessage?: string;
};

const validationSource = readFileSync(
  resolve(process.cwd(), "src/components/reports/lostReportValidation.ts"),
  "utf8",
);
const locationValidationSource = readFileSync(
  resolve(process.cwd(), "src/components/reports/locationValidation.ts"),
  "utf8",
);

function compileModule(source: string) {
  return Buffer.from(
    transpileModule(source, {
      compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 },
    }).outputText,
  ).toString("base64");
}

const compiledValidation = compileModule(validationSource);
const compiledLocationValidation = compileModule(locationValidationSource);

function parseInMadrid(inputs: LostAtInput[]) {
  const childScript = `
    const source = Buffer.from(process.argv[1], "base64").toString("utf8");
    const locationSource = Buffer.from(process.argv[2], "base64").toString("utf8");
    const inputs = JSON.parse(process.argv[3]);
    const validationModule = { exports: {} };
    const locationModule = { exports: {} };
    new Function("module", "exports", locationSource)(locationModule, locationModule.exports);
    const requireDependency = (specifier) => {
      if (specifier === "@/components/reports/locationValidation") return locationModule.exports;
      throw new Error("Unsupported test dependency: " + specifier);
    };
    new Function("module", "exports", "require", source)(
      validationModule,
      validationModule.exports,
      requireDependency,
    );
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const results = inputs.map(({ lostDate, lostTime, referenceTime, maximumLostAtMessage }) =>
      validationModule.exports.parseLocalLostAt(
        lostDate, lostTime, new Date(referenceTime), maximumLostAtMessage,
      ));
    process.stdout.write(JSON.stringify({ timeZone, results }));
  `;
  const output = execFileSync(
    process.execPath,
    ["-e", childScript, compiledValidation, compiledLocationValidation, JSON.stringify(inputs)],
    { encoding: "utf8", env: { ...process.env, TZ: "Europe/Madrid" } },
  );
  const result = JSON.parse(output) as { timeZone: string; results: unknown[] };
  expect(result.timeZone).toBe("Europe/Madrid");
  return result.results;
}

const referenceTime = "2026-12-01T00:00:00.000Z";

function parseOne(input: LostAtInput) {
  return parseInMadrid([input])[0];
}

function formatLocalDateInMadrid(referenceTime: string, dayOffset: number) {
  const childScript = `
    const source = Buffer.from(process.argv[1], "base64").toString("utf8");
    const locationSource = Buffer.from(process.argv[2], "base64").toString("utf8");
    const validationModule = { exports: {} };
    const locationModule = { exports: {} };
    new Function("module", "exports", locationSource)(locationModule, locationModule.exports);
    const requireDependency = (specifier) => {
      if (specifier === "@/components/reports/locationValidation") return locationModule.exports;
      throw new Error("Unsupported test dependency: " + specifier);
    };
    new Function("module", "exports", "require", source)(
      validationModule,
      validationModule.exports,
      requireDependency,
    );
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const value = validationModule.exports.formatLocalCalendarDate(
      new Date(process.argv[3]),
      Number(process.argv[4]),
    );
    process.stdout.write(JSON.stringify({ timeZone, value }));
  `;
  const output = execFileSync(
    process.execPath,
    ["-e", childScript, compiledValidation, compiledLocationValidation, referenceTime, String(dayOffset)],
    { encoding: "utf8", env: { ...process.env, TZ: "Europe/Madrid" } },
  );
  const result = JSON.parse(output) as { timeZone: string; value: string };
  expect(result.timeZone).toBe("Europe/Madrid");
  return result.value;
}

type LostReportFormInput = {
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

const validReportForm: LostReportFormInput = {
  animalType: "DOG",
  title: "  Lost Milo  ",
  description: "  Brown dog\nwith a blue collar.  ",
  approxAge: "3",
  ageUnit: "MONTHS",
  lostDate: "2026-11-20",
  lostTime: "17:30",
  location: { latitude: 41.3874004, longitude: 2.1686005 },
  searchRadiusKm: 5,
};

function validateFormInMadrid(
  input: LostReportFormInput,
  referenceTime = "2026-12-01T00:00:00.000Z",
) {
  const childScript = `
    const source = Buffer.from(process.argv[1], "base64").toString("utf8");
    const locationSource = Buffer.from(process.argv[2], "base64").toString("utf8");
    const input = JSON.parse(process.argv[3]);
    const validationModule = { exports: {} };
    const locationModule = { exports: {} };
    new Function("module", "exports", locationSource)(locationModule, locationModule.exports);
    const requireDependency = (specifier) => {
      if (specifier === "@/components/reports/locationValidation") return locationModule.exports;
      throw new Error("Unsupported test dependency: " + specifier);
    };
    new Function("module", "exports", "require", source)(
      validationModule,
      validationModule.exports,
      requireDependency,
    );
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const result = validationModule.exports.validateLostReportForm(input, new Date(process.argv[4]));
    process.stdout.write(JSON.stringify({ timeZone, result }));
  `;
  const output = execFileSync(
    process.execPath,
    ["-e", childScript, compiledValidation, compiledLocationValidation, JSON.stringify(input), referenceTime],
    { encoding: "utf8", env: { ...process.env, TZ: "Europe/Madrid" } },
  );
  const result = JSON.parse(output) as { timeZone: string; result: unknown };
  expect(result.timeZone).toBe("Europe/Madrid");
  return result.result;
}

function validateForm(overrides: Partial<LostReportFormInput> = {}) {
  return validateLostReportForm(
    { ...validReportForm, ...overrides },
    new Date("2026-12-01T00:00:00.000Z"),
  );
}

describe("validateApproxAge", () => {
  it("shouldAcceptEmptyAge", () => {
    expect(validateApproxAge("", "")).toEqual({ valid: true });
  });

  it("shouldTreatWhitespaceOnlyAgeAsUnknown", () => {
    expect(validateApproxAge("   ", "")).toEqual({ valid: true });
  });

  it("shouldAcceptEmptyAgeWithSelectedUnit", () => {
    expect(validateApproxAge("", "YEARS")).toEqual({ valid: true });
  });

  it("shouldAcceptPositiveAgeInMonths", () => {
    expect(validateApproxAge("3", "MONTHS")).toEqual({
      valid: true,
      value: { approxAge: 3, ageUnit: "MONTHS" },
    });
  });

  it("shouldAcceptPositiveAgeInYears", () => {
    expect(validateApproxAge("4", "YEARS")).toEqual({
      valid: true,
      value: { approxAge: 4, ageUnit: "YEARS" },
    });
  });

  it("shouldRejectAgeWithoutUnit", () => {
    expect(validateApproxAge("3", "")).toMatchObject({ valid: false, field: "ageUnit" });
  });

  it("shouldRejectUnsupportedAgeUnit", () => {
    expect(validateApproxAge("3", "DAYS")).toMatchObject({ valid: false, field: "ageUnit" });
  });

  it.each([
    { age: "0", unit: "YEARS", message: "Age must be a whole number between 1 and 40 years." },
    { age: "41", unit: "YEARS", message: "Age must be a whole number between 1 and 40 years." },
    { age: "0", unit: "MONTHS", message: "Age must be a whole number between 1 and 480 months." },
    { age: "481", unit: "MONTHS", message: "Age must be a whole number between 1 and 480 months." },
    { age: "-1", unit: "YEARS", message: "Age must be a whole number between 1 and 40 years." },
    { age: "-1", unit: "MONTHS", message: "Age must be a whole number between 1 and 480 months." },
    { age: "1.5", unit: "YEARS", message: "Age must be a whole number between 1 and 40 years." },
    { age: "999999999999999999999999999999", unit: "MONTHS", message: "Age must be a whole number between 1 and 480 months." },
  ])("shouldRejectAge $age $unit", ({ age, unit, message }) => {
    expect(validateApproxAge(age, unit)).toMatchObject({ valid: false, field: "approxAge", message });
  });

  it.each([
    { age: "-1", testName: "shouldRejectNegativeAge" },
    { age: "1e2", testName: "shouldRejectScientificNotation" },
    { age: "0x10", testName: "shouldRejectHexadecimalAge" },
    { age: "age", testName: "shouldRejectNonNumericAge" },
    { age: "3years", testName: "shouldRejectMalformedAge" },
    { age: " 3 ", testName: "shouldRejectWhitespaceAroundNumericAge" },
  ])("$testName", ({ age }) => {
    expect(validateApproxAge(age, "YEARS")).toMatchObject({ valid: false, field: "approxAge" });
  });

  it("shouldAcceptMinimumAge", () => {
    expect(validateApproxAge("1", "MONTHS")).toEqual({
      valid: true,
      value: { approxAge: 1, ageUnit: "MONTHS" },
    });
  });

  it.each([
    { age: "1", unit: "YEARS" },
    { age: "39", unit: "YEARS" },
    { age: "40", unit: "YEARS" },
    { age: "1", unit: "MONTHS" },
    { age: "479", unit: "MONTHS" },
    { age: "480", unit: "MONTHS" },
  ])("shouldAcceptAge $age $unit", ({ age, unit }) => {
    expect(validateApproxAge(age, unit)).toEqual({
      valid: true,
      value: { approxAge: Number(age), ageUnit: unit },
    });
  });

  it("shouldUseTheNewUnitWhenRevalidatingAnUnchangedAge", () => {
    expect(validateApproxAge("45", "MONTHS").valid).toBe(true);
    expect(validateApproxAge("45", "YEARS")).toMatchObject({ valid: false, field: "approxAge" });
    expect(validateApproxAge("40", "MONTHS")).toMatchObject({ valid: true });
  });
});

describe("parseLocalLostAt", () => {
  it("shouldReportBothRequiredFieldErrorsWhenDateAndTimeAreMissing", () => {
    expect(parseOne({ lostDate: "", lostTime: "", referenceTime })).toEqual({
      valid: false,
      errors: {
        lostDate: "Enter the date your pet was lost",
        lostTime: "Enter the approximate time your pet was lost",
      },
    });
  });

  it("shouldReportInvalidTimeFormatWhenDateIsMissing", () => {
    expect(parseOne({ lostDate: "", lostTime: "9:30", referenceTime })).toMatchObject({
      valid: false,
      errors: {
        lostDate: expect.any(String),
        lostTime: "Enter a time in HH:mm format",
      },
    });
  });

  it("shouldReportMissingTimeWhenDateFormatIsInvalid", () => {
    expect(parseOne({ lostDate: "2026-2-01", lostTime: "", referenceTime })).toMatchObject({
      valid: false,
      errors: {
        lostDate: "Enter a date in YYYY-MM-DD format",
        lostTime: expect.any(String),
      },
    });
  });

  it("shouldAggregateIndependentDateAndTimeFormatErrors", () => {
    expect(parseOne({ lostDate: "2026-2-01", lostTime: "9:30", referenceTime })).toEqual({
      valid: false,
      errors: {
        lostDate: "Enter a date in YYYY-MM-DD format",
        lostTime: "Enter a time in HH:mm format",
      },
    });
  });

  it("shouldAggregateInvalidCalendarDateAndTimeRangeErrors", () => {
    expect(parseOne({ lostDate: "2026-02-30", lostTime: "25:60", referenceTime })).toEqual({
      valid: false,
      errors: {
        lostDate: "Enter a valid calendar date",
        lostTime: "Hour must be between 00 and 23",
      },
    });
  });

  it("shouldRejectMissingLostDate", () => {
    expect(parseOne({ lostDate: "", lostTime: "12:00", referenceTime })).toMatchObject({
      valid: false,
      errors: { lostDate: expect.any(String) },
    });
  });

  it("shouldRejectMissingLostTime", () => {
    expect(parseOne({ lostDate: "2026-11-20", lostTime: "", referenceTime })).toMatchObject({
      valid: false,
      errors: { lostTime: expect.any(String) },
    });
  });

  it.each([
    { lostDate: "2026-2-01", lostTime: "12:00", testName: "shouldRejectMalformedDate" },
    { lostDate: "2026-11-20", lostTime: "2:30", testName: "shouldRejectMalformedTime" },
    { lostDate: "2026-11-20", lostTime: "24:00", testName: "shouldRejectInvalidHour" },
    { lostDate: "2026-11-20", lostTime: "12:60", testName: "shouldRejectInvalidMinute" },
    { lostDate: "2026-02-30", lostTime: "12:00", testName: "shouldRejectInvalidCalendarDate" },
    { lostDate: "2026-02-30", lostTime: "12:00", testName: "shouldRejectNormalizedCalendarDate" },
    { lostDate: "2025-02-29", lostTime: "12:00", testName: "shouldRejectInvalidLeapYearDate" },
  ])("$testName", ({ lostDate, lostTime }) => {
    expect(parseOne({ lostDate, lostTime, referenceTime })).toMatchObject({ valid: false });
  });

  it("shouldAcceptValidLeapYearDate", () => {
    expect(parseOne({ lostDate: "2024-02-29", lostTime: "12:00", referenceTime })).toMatchObject({
      valid: true,
      value: { lostAt: expect.any(String) },
    });
  });

  it("shouldHandleYearsBelowOneHundredWithoutSilentRemapping", () => {
    const result = parseOne({ lostDate: "0001-01-01", lostTime: "12:00", referenceTime }) as {
      valid: boolean;
      value?: { lostAt: string };
    };

    expect(result.valid).toBe(true);
    expect(new Date(result.value!.lostAt).getUTCFullYear()).toBe(1);
  });

  it("shouldRejectFutureInstant", () => {
    expect(parseOne({
      lostDate: "2026-11-20",
      lostTime: "17:30",
      referenceTime: "2026-11-20T16:29:59.999Z",
    })).toMatchObject({ valid: false, errors: { lostTime: expect.any(String) } });
  });

  it("shouldAcceptInstantEqualToReferenceClock", () => {
    expect(parseOne({
      lostDate: "2026-11-20",
      lostTime: "17:30",
      referenceTime: "2026-11-20T16:30:00.000Z",
    })).toMatchObject({ valid: true, value: { lostAt: "2026-11-20T16:30:00.000Z" } });
  });

  it("shouldAcceptLostAtBeforeOriginalReportCreationTime", () => {
    expect(parseOne({
      lostDate: "2026-11-20",
      lostTime: "17:29",
      referenceTime: "2026-11-20T16:30:00.000Z",
      maximumLostAtMessage: "The lost date and time cannot be later than the report creation date.",
    })).toMatchObject({ valid: true });
  });

  it("shouldAcceptLostAtEqualToOriginalReportCreationTime", () => {
    expect(parseOne({
      lostDate: "2026-11-20",
      lostTime: "17:30",
      referenceTime: "2026-11-20T16:30:00.000Z",
      maximumLostAtMessage: "The lost date and time cannot be later than the report creation date.",
    })).toMatchObject({ valid: true });
  });

  it("shouldShowTheReportCreationLimitWhenLostAtIsLaterThanCreation", () => {
    expect(parseOne({
      lostDate: "2026-11-20",
      lostTime: "17:31",
      referenceTime: "2026-11-20T16:30:00.000Z",
      maximumLostAtMessage: "The lost date and time cannot be later than the report creation date.",
    })).toMatchObject({
      valid: false,
      errors: { lostTime: "The lost date and time cannot be later than the report creation date." },
    });
  });

  it("shouldAcceptPastInstant", () => {
    expect(parseOne({
      lostDate: "2026-11-20",
      lostTime: "17:30",
      referenceTime: "2026-11-20T16:30:00.001Z",
    })).toMatchObject({ valid: true, value: { lostAt: "2026-11-20T16:30:00.000Z" } });
  });

  it("shouldConvertLocalDateTimeToUtc", () => {
    expect(parseOne({ lostDate: "2026-11-20", lostTime: "17:30", referenceTime })).toMatchObject({
      valid: true,
      value: { lostAt: "2026-11-20T16:30:00.000Z" },
    });
  });

  it("shouldHandleUtcDateBoundary", () => {
    expect(parseOne({ lostDate: "2026-01-01", lostTime: "00:30", referenceTime })).toMatchObject({
      valid: true,
      value: { lostAt: "2025-12-31T23:30:00.000Z" },
    });
  });

  it("shouldRejectNonexistentLocalTimeDuringDstGap", () => {
    expect(parseOne({ lostDate: "2026-03-29", lostTime: "02:30", referenceTime })).toMatchObject({
      valid: false,
      errors: { lostTime: expect.any(String) },
    });
  });

  it("shouldUseEarlierInstantForRepeatedLocalTimeDuringDstOverlap", () => {
    expect(parseOne({ lostDate: "2026-10-25", lostTime: "02:30", referenceTime })).toMatchObject({
      valid: true,
      value: { lostAt: "2026-10-25T00:30:00.000Z" },
    });
  });
});

describe("validateLostReportForm", () => {
  it.each(["DOG", "CAT", "BIRD", "OTHER"])("shouldAcceptAnimalType%s", (animalType) => {
    expect(validateForm({ animalType })).toMatchObject({ valid: true });
  });

  it.each(["", "HORSE", " dog "])("shouldRejectAnimalType %s", (animalType) => {
    expect(validateForm({ animalType })).toMatchObject({
      valid: false,
      errors: { animalType: expect.any(String) },
    });
  });

  it.each(["", "   "])("shouldRejectEmptyTitle %j", (title) => {
    expect(validateForm({ title })).toMatchObject({
      valid: false,
      errors: { title: expect.any(String) },
    });
  });

  it("shouldAcceptTitleWithExactly150TrimmedCharacters", () => {
    expect(validateForm({ title: `  ${"x".repeat(150)}  ` })).toMatchObject({ valid: true });
  });

  it("shouldRejectTitleWith151TrimmedCharacters", () => {
    expect(validateForm({ title: `  ${"x".repeat(151)}  ` })).toMatchObject({
      valid: false,
      errors: { title: expect.any(String) },
    });
  });

  it("shouldTrimTitleAndPreserveInternalWhitespace", () => {
    expect(validateForm({ title: "  Lost  Milo\tnear park  " })).toMatchObject({
      valid: true,
      value: { title: "Lost  Milo\tnear park" },
    });
  });

  it.each(["", "   "])("shouldRejectEmptyDescription %j", (description) => {
    expect(validateForm({ description })).toMatchObject({
      valid: false,
      errors: { description: expect.any(String) },
    });
  });

  it("shouldTrimDescriptionAndPreserveInternalWhitespaceAndLineBreaks", () => {
    const description = `  ${"detail ".repeat(30)}\nsecond line  `;
    expect(validateForm({ description })).toMatchObject({
      valid: true,
      value: { description: `${"detail ".repeat(30)}\nsecond line` },
    });
  });

  it("shouldRejectMissingLocation", () => {
    expect(validateForm({ location: null })).toMatchObject({
      valid: false,
      errors: { location: expect.any(String) },
    });
  });

  it.each([
    { location: { latitude: 90.000001, longitude: 0 }, testName: "shouldRejectOutOfRangeLatitude" },
    { location: { latitude: 0, longitude: -180.000001 }, testName: "shouldRejectOutOfRangeLongitude" },
    { location: { latitude: Number.NaN, longitude: 0 }, testName: "shouldRejectNaNCoordinates" },
    { location: { latitude: 0, longitude: Number.POSITIVE_INFINITY }, testName: "shouldRejectInfiniteCoordinates" },
  ])("$testName", ({ location }) => {
    expect(validateForm({ location })).toMatchObject({
      valid: false,
      errors: { location: expect.any(String) },
    });
  });

  it("shouldAcceptZeroCoordinates", () => {
    expect(validateForm({ location: { latitude: 0, longitude: 0 } })).toMatchObject({
      valid: true,
      value: { location: { latitude: 0, longitude: 0 } },
    });
  });

  it("shouldAcceptBoundaryCoordinates", () => {
    expect(validateForm({ location: { latitude: 90, longitude: -180 } })).toMatchObject({
      valid: true,
      value: { location: { latitude: 90, longitude: -180 } },
    });
  });

  it("shouldPreserveExistingCoordinateNormalization", () => {
    expect(validateForm({ location: { latitude: 41.4033876, longitude: 2.1740349 } })).toMatchObject({
      valid: true,
      value: { location: { latitude: 41.403388, longitude: 2.174035 } },
    });
  });

  it("shouldRejectMissingSearchRadius", () => {
    expect(validateForm({ searchRadiusKm: null })).toMatchObject({
      valid: false,
      errors: { searchRadiusKm: expect.any(String) },
    });
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, 2, 15])(
    "shouldRejectUnsupportedSearchRadius %s",
    (searchRadiusKm) => {
      expect(validateForm({ searchRadiusKm })).toMatchObject({
        valid: false,
        errors: { searchRadiusKm: expect.any(String) },
      });
    },
  );

  it.each([1, 5, 10, 20])("shouldAcceptSupportedSearchRadius %s", (searchRadiusKm) => {
    expect(validateForm({ searchRadiusKm })).toMatchObject({
      valid: true,
      value: { searchRadiusKm },
    });
  });

  it("shouldReturnNormalizedValuesForAValidForm", () => {
    expect(validateFormInMadrid(validReportForm)).toEqual({
      valid: true,
      value: {
        animalType: "DOG",
        title: "Lost Milo",
        description: "Brown dog\nwith a blue collar.",
        approxAge: 3,
        ageUnit: "MONTHS",
        lostAt: "2026-11-20T16:30:00.000Z",
        location: { latitude: 41.3874, longitude: 2.168601 },
        searchRadiusKm: 5,
      },
    });
  });

  it("shouldOmitBothAgePropertiesWhenAgeIsUnknown", () => {
    const result = validateFormInMadrid({ ...validReportForm, approxAge: "   ", ageUnit: "YEARS" }) as {
      valid: boolean;
      value?: Record<string, unknown>;
    };

    expect(result.valid).toBe(true);
    expect(result.value).not.toHaveProperty("approxAge");
    expect(result.value).not.toHaveProperty("ageUnit");
  });

  it("shouldPropagateApproximateAgeErrors", () => {
    expect(validateForm({ approxAge: "3", ageUnit: "" })).toMatchObject({
      valid: false,
      errors: { ageUnit: expect.any(String) },
    });
  });

  it("shouldPropagateDateAndTimeErrors", () => {
    expect(validateForm({ lostDate: "", lostTime: "" })).toMatchObject({
      valid: false,
      errors: { lostDate: expect.any(String), lostTime: expect.any(String) },
    });
    expect(validateForm({ lostTime: "" })).toMatchObject({
      valid: false,
      errors: { lostTime: expect.any(String) },
    });
  });

  it("shouldCollectMultipleIndependentFieldErrors", () => {
    expect(validateForm({
      animalType: "",
      title: "  ",
      description: "",
      approxAge: "4",
      ageUnit: "",
      lostDate: "",
      location: null,
      searchRadiusKm: null,
    })).toMatchObject({
      valid: false,
      errors: {
        animalType: expect.any(String),
        title: expect.any(String),
        description: expect.any(String),
        ageUnit: expect.any(String),
        lostDate: expect.any(String),
        location: expect.any(String),
        searchRadiusKm: expect.any(String),
      },
    });
  });

  it("shouldNotMutateTheInputObject", () => {
    const input = { ...validReportForm, location: { ...validReportForm.location! } };
    const original = JSON.stringify(input);

    validateLostReportForm(input, new Date("2026-12-01T00:00:00.000Z"));

    expect(JSON.stringify(input)).toBe(original);
  });

  it("shouldProduceDeterministicResultsWithAFixedReferenceClock", () => {
    expect(validateFormInMadrid(validReportForm)).toEqual(validateFormInMadrid(validReportForm));
  });
});

describe("formatLocalCalendarDate", () => {
  it.each([
    {
      referenceTime: "2026-03-01T00:30:00.000Z",
      dayOffset: -1,
      expected: "2026-02-28",
      testName: "shouldHandleMonthBoundary",
    },
    {
      referenceTime: "2026-01-01T00:30:00.000Z",
      dayOffset: -1,
      expected: "2025-12-31",
      testName: "shouldHandleYearBoundary",
    },
    {
      referenceTime: "2024-03-01T00:30:00.000Z",
      dayOffset: -1,
      expected: "2024-02-29",
      testName: "shouldHandleLeapYearBoundary",
    },
    {
      referenceTime: "2026-01-01T23:30:00.000Z",
      dayOffset: 0,
      expected: "2026-01-02",
      testName: "shouldUseLocalDateWhenUtcDateDiffers",
    },
    {
      referenceTime: "2026-03-29T22:30:00.000Z",
      dayOffset: -1,
      expected: "2026-03-29",
      testName: "shouldHandleCalendarDayAcrossDstStart",
    },
    {
      referenceTime: "2026-10-25T23:30:00.000Z",
      dayOffset: -1,
      expected: "2026-10-25",
      testName: "shouldHandleCalendarDayAcrossDstEnd",
    },
  ])("$testName", ({ referenceTime, dayOffset, expected }) => {
    expect(formatLocalDateInMadrid(referenceTime, dayOffset)).toBe(expected);
  });
});
