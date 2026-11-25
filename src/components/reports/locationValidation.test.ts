import { describe, expect, it } from "vitest";
import { normalizeCoordinates } from "@/components/reports/locationValidation";

describe("normalizeCoordinates", () => {
  it("accepts valid coordinates and normalizes them to six decimal places", () => {
    expect(normalizeCoordinates(41.4033876, 2.1740349)).toEqual({
      latitude: 41.403388,
      longitude: 2.174035,
    });
  });

  it("accepts negative coordinates and the valid geographic boundaries", () => {
    expect(normalizeCoordinates(-33.8688, -151.2093)).toEqual({
      latitude: -33.8688,
      longitude: -151.2093,
    });
    expect(normalizeCoordinates(-90, -180)).toEqual({
      latitude: -90,
      longitude: -180,
    });
    expect(normalizeCoordinates(90, 180)).toEqual({
      latitude: 90,
      longitude: 180,
    });
  });

  it("accepts zero coordinates", () => {
    expect(normalizeCoordinates(0, 0)).toEqual({ latitude: 0, longitude: 0 });
  });

  it.each([
    [90.0000001, 0],
    [-90.0000001, 0],
    [0, 180.0000001],
    [0, -180.0000001],
    [Number.NaN, 0],
    [0, Number.NaN],
    [Number.POSITIVE_INFINITY, 0],
    [Number.NEGATIVE_INFINITY, 0],
    [0, Number.POSITIVE_INFINITY],
    [0, Number.NEGATIVE_INFINITY],
    ["41.4", 2.1],
    [41.4, "2.1"],
    [null, 2.1],
    [41.4, undefined],
    ["", ""],
  ])("rejects invalid coordinate values %s, %s", (latitude, longitude) => {
    expect(normalizeCoordinates(latitude, longitude)).toBeNull();
  });

  it("validates original values before rounding", () => {
    expect(normalizeCoordinates(90.0000001, 2.174035)).toBeNull();
    expect(normalizeCoordinates(41.4033876, 180.0000001)).toBeNull();
  });
});
