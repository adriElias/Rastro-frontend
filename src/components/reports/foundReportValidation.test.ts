import { describe, expect, it } from "vitest";
import { formatLocalCalendarDate, validateFoundReportForm } from "@/components/reports/foundReportValidation";

const validInput = {
  animalType: "DOG",
  title: "A dog near the park",
  description: "Brown dog with a blue collar",
  approxAge: "",
  ageUnit: "",
  foundDate: "2026-12-15",
  foundTime: "17:30",
  location: { latitude: 41.3874, longitude: 2.1686 },
  searchRadiusKm: 5,
};

describe("validateFoundReportForm", () => {
  it("normalizes valid found data and leaves age optional", () => {
    const result = validateFoundReportForm(validInput, new Date("2026-12-16T10:00:00Z"));
    const expectedFoundAt = new Date(2026, 11, 15, 17, 30).toISOString();

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.value.foundAt).toBe(expectedFoundAt);
      expect(result.value.searchRadiusKm).toBe(5);
      expect(result.value).not.toHaveProperty("approxAge");
    }
  });

  it("requires date, time, location and a supported search radius", () => {
    const result = validateFoundReportForm({
      ...validInput, foundDate: "", foundTime: "", location: null, searchRadiusKm: null,
    }, new Date("2026-12-16T10:00:00Z"));

    expect(result.valid).toBe(false);
    if (result.valid === false) {
      expect(result.errors).toHaveProperty("foundDate");
      expect(result.errors).toHaveProperty("foundTime");
      expect(result.errors).toHaveProperty("location");
      expect(result.errors).toHaveProperty("searchRadiusKm");
    }
  });

  it("rejects future found times and invalid optional age", () => {
    const future = validateFoundReportForm({ ...validInput, foundDate: "2026-12-17" }, new Date("2026-12-16T10:00:00Z"));
    const age = validateFoundReportForm({ ...validInput, approxAge: "2", ageUnit: "" }, new Date("2026-12-16T10:00:00Z"));

    expect(future.valid).toBe(false);
    expect(age.valid).toBe(false);
    if (age.valid === false) expect(age.errors).toHaveProperty("ageUnit");
  });

  it("accepts the original search radius and enforces the report creation instant", () => {
    const createdAt = new Date(2026, 11, 15, 17, 30, 0);
    const boundaryDate = formatLocalCalendarDate(createdAt);
    const boundaryTime = `${String(createdAt.getHours()).padStart(2, "0")}:${String(createdAt.getMinutes()).padStart(2, "0")}`;
    const [hour, minute] = boundaryTime.split(":").map(Number);
    const afterTime = `${String(Math.floor((hour * 60 + minute + 1) / 60) % 24).padStart(2, "0")}:${String((hour * 60 + minute + 1) % 60).padStart(2, "0")}`;
    const exactBoundary = validateFoundReportForm({ ...validInput, foundDate: boundaryDate, foundTime: boundaryTime, searchRadiusKm: 30.25 },
      createdAt, [...[1, 5, 10, 20], 30.25], 50, "Found date exceeds report creation");
    const afterCreation = validateFoundReportForm({ ...validInput, foundDate: boundaryDate, foundTime: afterTime, searchRadiusKm: 30.25 },
      createdAt, [...[1, 5, 10, 20], 30.25], 50, "Found date exceeds report creation");

    expect(exactBoundary.valid).toBe(true);
    expect(afterCreation.valid).toBe(false);
    if (afterCreation.valid === false) expect(afterCreation.errors.foundTime).toBe("Found date exceeds report creation");
  });

  it("rejects local wall-clock times that do not exist during a daylight-saving transition", () => {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const result = validateFoundReportForm({ ...validInput, foundDate: "2026-03-29", foundTime: "02:30" },
      new Date("2026-03-30T12:00:00Z"));
    if (timezone === "Europe/Madrid") {
      expect(result.valid).toBe(false);
      if (result.valid === false) expect(result.errors.foundTime).toBe("This local date and time does not exist");
    } else {
      expect(result.valid).toBe(true);
    }
  });
});
