import { describe, expect, it } from "vitest";
import {
  normalizeCoordinates,
  normalizeSearchRadiusKm,
} from "@/components/reports/locationValidation";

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

describe("normalizeSearchRadiusKm", () => {
  it.each([1, 5, 10, 20])("accepts the approved %s km radius", (radius) => {
    expect(normalizeSearchRadiusKm(radius)).toBe(radius);
  });

  it("accepts decimal radii and normalizes to two decimal places", () => {
    expect(normalizeSearchRadiusKm(5.126)).toBe(5.13);
    expect(normalizeSearchRadiusKm(0.01)).toBe(0.01);
  });

  it.each([
    0,
    -1,
    -0.25,
    20.0001,
    21,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    "5",
    "",
    null,
    undefined,
  ])("rejects invalid search radius %s", (radius) => {
    expect(normalizeSearchRadiusKm(radius)).toBeNull();
  });

  it("rejects positive values that normalize to zero", () => {
    expect(normalizeSearchRadiusKm(0.001)).toBeNull();
    expect(normalizeSearchRadiusKm(0.004)).toBeNull();
  });

  it("validates values against the maximum before rounding", () => {
    expect(normalizeSearchRadiusKm(20.0001)).toBeNull();
  });
});
