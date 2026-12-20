import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/services/apiClient";
import { listMyReports } from "@/services/myReports";

afterEach(() => vi.restoreAllMocks());

describe("listMyReports", () => {
  it("omits the type parameter for All and sends pagination with the authenticated client", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data: { content: [] } });
    const signal = new AbortController().signal;

    await listMyReports(2, 12, undefined, signal);

    expect(get).toHaveBeenCalledWith("/v1/reports/me", {
      params: { page: 2, size: 12 },
      signal,
    });
  });

  it.each(["LOST", "FOUND"] as const)("includes the %s filter when requested", async (type) => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data: { content: [] } });

    await listMyReports(0, 12, type);

    expect(get).toHaveBeenCalledWith("/v1/reports/me", {
      params: { page: 0, size: 12, type },
      signal: undefined,
    });
  });
});
