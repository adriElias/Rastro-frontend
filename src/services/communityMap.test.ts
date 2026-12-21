import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/services/apiClient";
import { getCommunityMapReports, type CommunityMapFilter } from "@/services/communityMap";
import type { ViewportQueryResult } from "@/components/community-map/geography";

vi.mock("@/services/apiClient", () => ({ apiClient: { get: vi.fn() } }));

const query: ViewportQueryResult = {
  kind: "ready",
  bounds: [{ west: 2.16, south: 41.38, east: 2.18, north: 41.4 }],
};

const report = {
  id: "report-1",
  type: "LOST" as const,
  title: "Missing dog",
  animalType: "DOG" as const,
  approxAge: null,
  ageUnit: null,
  reportDate: "2026-12-01T10:00:00Z",
  photoUrl: null,
  approximateLatitude: 41.39,
  approximateLongitude: 2.17,
};

describe("community map API service", () => {
  beforeEach(() => vi.mocked(apiClient.get).mockReset());

  it("requests the actual endpoint, omits type for All and passes cancellation", async () => {
    const signal = new AbortController().signal;
    vi.mocked(apiClient.get).mockResolvedValue({ data: { reports: [report], limitReached: false } });

    await expect(getCommunityMapReports(query, "ALL", signal)).resolves.toEqual({
      reports: [report],
      limitReached: false,
    });

    expect(apiClient.get).toHaveBeenCalledWith("/v1/community-map/reports", {
      params: { west: 2.16, south: 41.38, east: 2.18, north: 41.4 },
      signal,
    });
  });

  it.each([["LOST", "LOST"], ["FOUND", "FOUND"]] as const)(
    "adds only the selected %s type filter",
    async (filter: CommunityMapFilter, type) => {
      vi.mocked(apiClient.get).mockResolvedValue({ data: { reports: [], limitReached: false } });

      await getCommunityMapReports(query, filter);

      expect(apiClient.get).toHaveBeenCalledWith("/v1/community-map/reports", {
        params: { west: 2.16, south: 41.38, east: 2.18, north: 41.4, type },
        signal: undefined,
      });
    },
  );

  it("combines antimeridian responses, deduplicates report IDs and preserves any limit notice", async () => {
    const splitQuery: ViewportQueryResult = {
      kind: "ready",
      bounds: [
        { west: 179.5, south: -0.2, east: 180, north: 0.2 },
        { west: -180, south: -0.2, east: -179.5, north: 0.2 },
      ],
    };
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: { reports: [report], limitReached: false } })
      .mockResolvedValueOnce({ data: { reports: [report, { ...report, id: "report-2" }], limitReached: true } });

    const result = await getCommunityMapReports(splitQuery, "ALL");

    expect(result.reports.map(({ id }) => id)).toEqual(["report-1", "report-2"]);
    expect(result.limitReached).toBe(true);
    expect(apiClient.get).toHaveBeenCalledTimes(2);
  });

  it("rejects a viewport that was marked too large instead of issuing a request", async () => {
    await expect(getCommunityMapReports({ kind: "too-large" }, "ALL")).rejects.toThrow(/zoom in/i);
    expect(apiClient.get).not.toHaveBeenCalled();
  });
});
