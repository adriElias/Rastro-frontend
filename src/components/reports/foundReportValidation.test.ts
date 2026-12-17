import { describe, expect, it } from "vitest";
import { validateFoundReportForm } from "@/components/reports/foundReportValidation";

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
});
