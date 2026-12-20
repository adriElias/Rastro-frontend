import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/services/apiClient";
import { createFoundReport, getFoundReport, getFoundReportContact, getFoundReportForEdit,
  listFoundReports, updateFoundReport, deleteFoundReport } from "@/services/foundReports";

afterEach(() => vi.restoreAllMocks());

describe("createFoundReport", () => {
  it("sends explicit safekeeping and contact consent in a multipart report", async () => {
    const adapter = vi.fn(async (config) => ({ data: { id: "found-id" }, status: 201,
      statusText: "Created", headers: {}, config }));
    const previousAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = adapter;
    const photo = new File(["photo"], "found.png", { type: "image/png" });
    try {
      await createFoundReport({
        title: "Found dog", description: "Brown coat", animalType: "DOG",
        foundAt: "2026-12-15T16:30:00.000Z", location: { latitude: 41.3, longitude: 2.1 },
        searchRadiusKm: 5, isSafekeeping: true, ownerContactAllowed: false,
      }, photo);
      const request = adapter.mock.calls[0][0];
      expect(request.url).toBe("/v1/found-reports");
      const formData = request.data as FormData;
      expect(formData.get("photo")).toBe(photo);
      const part = formData.get("report") as Blob;
      expect(part.type).toBe("application/json");
      expect(JSON.parse(await part.text())).toEqual({
        title: "Found dog", description: "Brown coat", animalType: "DOG",
        foundAt: "2026-12-15T16:30:00.000Z", latitude: 41.3, longitude: 2.1,
        searchRadiusKm: 5, isSafekeeping: true, ownerContactAllowed: false,
      });
      expect(request.headers.get("Content-Type")).not.toMatch(/multipart\/form-data/i);
    } finally {
      apiClient.defaults.adapter = previousAdapter;
    }
  });

  it("omits optional age fields together when absent", async () => {
    const adapter = vi.fn(async (config) => ({ data: {}, status: 201, statusText: "Created", headers: {}, config }));
    const previousAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = adapter;
    try {
      await createFoundReport({ title: "Found cat", description: "Description", animalType: "CAT",
        foundAt: "2026-12-15T10:00:00Z", location: { latitude: 41, longitude: 2 }, searchRadiusKm: 1,
        isSafekeeping: false, ownerContactAllowed: false });
      const part = (adapter.mock.calls[0][0].data as FormData).get("report") as Blob;
      const json = JSON.parse(await part.text());
      expect(json).not.toHaveProperty("approxAge");
      expect(json).not.toHaveProperty("ageUnit");
    } finally {
      apiClient.defaults.adapter = previousAdapter;
    }
  });
});

describe("readFoundReports", () => {
  it("requests public pages, detail and contact using the shared API client", async () => {
    const adapter = vi.fn(async (config) => ({ data: { phoneNumber: null }, status: 200,
      statusText: "OK", headers: {}, config }));
    const previousAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = adapter;
    const controller = new AbortController();
    try {
      await listFoundReports(2, 4, controller.signal);
      await getFoundReport("found/id", controller.signal);
      await getFoundReportContact("found/id", controller.signal);
      expect(adapter.mock.calls.map(([request]) => request.url)).toEqual([
        "/v1/found-reports", "/v1/found-reports/found%2Fid", "/v1/found-reports/found%2Fid/contact",
      ]);
      expect(adapter.mock.calls[0][0].params).toEqual({ page: 2, size: 4 });
      expect(adapter.mock.calls.every(([request]) => request.signal === controller.signal)).toBe(true);
    } finally {
      apiClient.defaults.adapter = previousAdapter;
    }
  });
});

describe("deleteFoundReport", () => {
  it("sends DELETE to the encoded FOUND report resource", async () => {
    const adapter = vi.fn(async (config) => ({ data: "", status: 204, statusText: "No Content", headers: {}, config }));
    const previousAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = adapter;
    try {
      await deleteFoundReport("found/id");
      expect(adapter.mock.calls[0][0].method).toBe("delete");
      expect(adapter.mock.calls[0][0].url).toBe("/v1/found-reports/found%2Fid");
    } finally { apiClient.defaults.adapter = previousAdapter; }
  });

  it("classifies moderation, recoverable and uncertain outcomes", async () => {
    const adapter = vi.fn(async (config) => { throw { isAxiosError: true, config,
      response: { status: 503, data: { code: "REPORT_DELETION_UNCERTAIN" } } }; });
    const previousAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = adapter;
    try {
      await expect(deleteFoundReport("id")).rejects.toMatchObject({ kind: "uncertain" });
      adapter.mockImplementationOnce(async (config) => { throw { isAxiosError: true, config,
        response: { status: 409, data: { code: "REPORT_MODERATION_CONFLICT" } } }; });
      await expect(deleteFoundReport("id")).rejects.toMatchObject({ kind: "conflict" });
      adapter.mockImplementationOnce(async (config) => { throw { isAxiosError: true, config,
        response: { status: 400, data: { code: "INVALID_REQUEST" } } }; });
      await expect(deleteFoundReport("id")).rejects.toMatchObject({ kind: "recoverable", name: "FoundReportDeletionError" });
    } finally { apiClient.defaults.adapter = previousAdapter; }
  });
});

describe("updateFoundReport", () => {
  it("loads private edit data and sends complete multipart updates with photo action", async () => {
    const adapter = vi.fn(async (config) => ({ data: { id: "found-id" }, status: 200, statusText: "OK", headers: {}, config }));
    const previousAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = adapter;
    const controller = new AbortController();
    const photo = new File(["photo"], "replacement.png", { type: "image/png" });
    try {
      await getFoundReportForEdit("found/id", controller.signal);
      await updateFoundReport("found/id", {
        title: "Updated dog", description: "Brown coat", animalType: "DOG", foundAt: "2026-12-15T16:30:45Z",
        latitude: 41.387401, longitude: 2.168601, searchRadiusKm: 30.25, approxAge: null, ageUnit: null,
        isSafekeeping: false, ownerContactAllowed: true, photoAction: "REPLACE",
      }, photo);
      expect(adapter.mock.calls[0][0].url).toBe("/v1/found-reports/found%2Fid/edit");
      expect(adapter.mock.calls[0][0].signal).toBe(controller.signal);
      const request = adapter.mock.calls[1][0];
      expect(request.url).toBe("/v1/found-reports/found%2Fid");
      const formData = request.data as FormData;
      expect(formData.get("photo")).toBe(photo);
      expect(JSON.parse(await (formData.get("report") as Blob).text())).toMatchObject({
        photoAction: "REPLACE", approxAge: null, ageUnit: null, isSafekeeping: false, ownerContactAllowed: true,
      });
    } finally { apiClient.defaults.adapter = previousAdapter; }
  });
});
