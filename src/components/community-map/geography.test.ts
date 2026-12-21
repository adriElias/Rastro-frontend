import { describe, expect, it } from "vitest";
import {
  getViewportQueries,
  groupReportsByLocation,
  viewportQueryKey,
  type CommunityMapReport,
} from "@/components/community-map/geography";

const report = (id: string, latitude: number, longitude: number, type: "LOST" | "FOUND" = "LOST"): CommunityMapReport => ({
  id,
  type,
  title: `Report ${id}`,
  animalType: "DOG",
  approxAge: null,
  ageUnit: null,
  reportDate: "2026-12-01T10:00:00Z",
  photoUrl: null,
  approximateLatitude: latitude,
  approximateLongitude: longitude,
});

describe("community map geography", () => {
  it("rounds viewport bounds outward to include public two-decimal marker coordinates", () => {
    expect(getViewportQueries({ west: 2.165, south: 41.385, east: 2.174, north: 41.394 })).toEqual({
      kind: "ready",
      bounds: [{ west: 2.16, south: 41.38, east: 2.18, north: 41.4 }],
    });
  });

  it("splits a narrow antimeridian viewport into valid non-wrapping requests", () => {
    expect(getViewportQueries({ west: 179.5, south: -0.2, east: 180.4, north: 0.2 })).toEqual({
      kind: "ready",
      bounds: [
        { west: 179.5, south: -0.2, east: 180, north: 0.2 },
        { west: -180, south: -0.2, east: -179.6, north: 0.2 },
      ],
    });
  });

  it("normalizes world-wrap coordinates and omits empty seam segments", () => {
    expect(getViewportQueries({ west: 180, south: -0.2, east: -179, north: 0.2 })).toEqual({
      kind: "ready",
      bounds: [{ west: -180, south: -0.2, east: -179, north: 0.2 }],
    });
    expect(getViewportQueries({ west: 179.5, south: -0.2, east: 180, north: 0.2 })).toEqual({
      kind: "ready",
      bounds: [{ west: 179.5, south: -0.2, east: 180, north: 0.2 }],
    });
  });

  it.each([
    { west: 2, south: 41, east: 4.01, north: 42 },
    { west: 2, south: 41, east: 3, north: 43.01 },
    { west: 2, south: 91, east: 2.2, north: 91.2 },
    { west: Number.NaN, south: 41, east: 2.2, north: 41.2 },
  ])("rejects invalid or oversized viewports without normalizing them", (bounds) => {
    expect(getViewportQueries(bounds)).toEqual({ kind: "too-large" });
  });

  it("deduplicates equivalent normalized viewport requests", () => {
    expect(viewportQueryKey(getViewportQueries({ west: 2.1651, south: 41.3851, east: 2.1741, north: 41.3941 })))
      .toBe(viewportQueryKey(getViewportQueries({ west: 2.1659, south: 41.3859, east: 2.1749, north: 41.3949 })));
  });

  it("groups identical approximate coordinates while preserving every report and original location", () => {
    const reports = [report("lost-1", 41.39, 2.17), report("found-1", 41.39, 2.17, "FOUND"), report("lost-2", 41.4, 2.17)];

    const groups = groupReportsByLocation(reports);

    expect(groups).toHaveLength(2);
    expect(groups[0].reports.map((item) => item.id)).toEqual(["lost-1", "found-1"]);
    expect(groups[0].latitude).toBe(41.39);
    expect(groups[0].longitude).toBe(2.17);
    expect(groups.flatMap((group) => group.reports).map((item) => item.id)).toEqual(reports.map((item) => item.id));
  });
});
