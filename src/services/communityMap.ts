import type { CommunityMapReport, ViewportQueryResult } from "@/components/community-map/geography";
import { apiClient } from "@/services/apiClient";

export type CommunityMapFilter = "ALL" | "LOST" | "FOUND";
export type CommunityMapReports = { reports: CommunityMapReport[]; limitReached: boolean };

export async function getCommunityMapReports(
  query: ViewportQueryResult,
  filter: CommunityMapFilter,
  signal?: AbortSignal,
): Promise<CommunityMapReports> {
  if (query.kind === "too-large") {
    throw new Error("Zoom in to discover animal reports in this area.");
  }

  const responses = await Promise.all(query.bounds.map(async (bounds) => {
    const response = await apiClient.get<CommunityMapReports>("/v1/community-map/reports", {
      params: {
        west: bounds.west,
        south: bounds.south,
        east: bounds.east,
        north: bounds.north,
        ...(filter === "ALL" ? {} : { type: filter }),
      },
      signal,
    });
    return response.data;
  }));

  const reportsById = new Map<string, CommunityMapReport>();
  for (const response of responses) {
    for (const report of response.reports) reportsById.set(report.id, report);
  }
  return {
    reports: Array.from(reportsById.values()),
    limitReached: responses.some((response) => response.limitReached),
  };
}
