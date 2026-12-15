import { afterEach, describe, expect, it, vi } from "vitest";
import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { apiClient } from "@/services/apiClient";
import { createLostReport, getLostReport, getLostReportContact, listLostReports } from "@/services/lostReports";

const report = {
  title: "Lost dog",
  description: "Brown coat",
  animalType: "DOG" as const,
  lostAt: "2026-12-14T10:00:00.000Z",
  location: { latitude: 41.40338, longitude: 2.17403 },
  searchRadiusKm: 5,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createLostReport", () => {
  it("sends only backend-supported report fields as an application/json Blob", async () => {
    const adapter = vi.fn(async (config) => ({
      data: { id: "report-id", title: report.title, status: "ACTIVE" },
      status: 201,
      statusText: "Created",
      headers: {},
      config,
    }));
    const originalAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = adapter;

    try {
      await createLostReport(report);

      expect(adapter).toHaveBeenCalledOnce();
      const request = adapter.mock.calls[0][0];
      expect(request.url).toBe("/v1/lost-reports");
      expect(request.data).toBeInstanceOf(FormData);
      const formData = request.data as FormData;
      expect(formData.get("photo")).toBeNull();
      const reportPart = formData.get("report");
      expect(reportPart).toBeInstanceOf(Blob);
      expect((reportPart as Blob).type).toBe("application/json");
      expect(JSON.parse(await (reportPart as Blob).text())).toEqual({
        title: "Lost dog",
        description: "Brown coat",
        animalType: "DOG",
        lostAt: "2026-12-14T10:00:00.000Z",
        latitude: 41.40338,
        longitude: 2.17403,
        searchRadiusKm: 5,
        ownerContactAllowed: false,
      });
      expect(request.headers.get("Content-Type")).not.toMatch(/multipart\/form-data/i);
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it("includes optional age and only the accepted photo", async () => {
    const adapter = vi.fn(async (config) => ({
      data: { id: "report-id", title: report.title, status: "ACTIVE" },
      status: 201,
      statusText: "Created",
      headers: {},
      config,
    }));
    const originalAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = adapter;
    const photo = new File(["image"], "pet.png", { type: "image/png" });

    try {
      await createLostReport({ ...report, approxAge: 3, ageUnit: "YEARS", ownerContactAllowed: true }, photo);

      const request = adapter.mock.calls[0][0];
      const formData = request.data as FormData;
      expect(formData.get("photo")).toBe(photo);
      const reportPart = formData.get("report") as Blob;
      expect(JSON.parse(await reportPart.text())).toMatchObject({
        approxAge: 3,
        ageUnit: "YEARS",
        latitude: 41.40338,
        longitude: 2.17403,
        ownerContactAllowed: true,
      });
      expect(JSON.parse(await reportPart.text())).not.toHaveProperty("photoUrl");
      expect(JSON.parse(await reportPart.text())).not.toHaveProperty("photoPublicId");
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it("classifies known image-storage failure as recoverable and uncertain creation separately", async () => {
    const originalAdapter = apiClient.defaults.adapter;
    let responseCode = "IMAGE_STORAGE_UNAVAILABLE";
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError("Request failed", undefined, config, undefined, {
        data: { code: responseCode, message: "backend message", fieldErrors: [] },
        status: 503,
        statusText: "Service Unavailable",
        headers: {},
        config,
      });
    });
    apiClient.defaults.adapter = adapter;

    try {
      await expect(createLostReport(report)).rejects.toMatchObject({ kind: "recoverable", code: "IMAGE_STORAGE_UNAVAILABLE" });
      responseCode = "REPORT_CREATION_UNCERTAIN";
      await expect(createLostReport(report)).rejects.toMatchObject({ kind: "uncertain", code: "REPORT_CREATION_UNCERTAIN" });
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });
});

describe("lost report read API", () => {
  it("requests only the requested page and maps detail/contact to their API resources", async () => {
    const adapter = vi.fn(async (config) => ({
      data: config.url?.endsWith("/contact")
        ? { phoneNumber: null }
        : config.url?.endsWith("/report-1")
          ? { id: "report-1", title: "Lost dog", isOwner: false }
          : { content: [], page: 2, size: 12, totalElements: 0, totalPages: 0, first: false, last: true },
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    }));
    const originalAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = adapter;

    try {
      await listLostReports(2, 12);
      expect(adapter.mock.calls[0][0].url).toBe("/v1/lost-reports");
      expect(adapter.mock.calls[0][0].params).toEqual({ page: 2, size: 12 });
      await getLostReport("report-1");
      expect(adapter.mock.calls[1][0].url).toBe("/v1/lost-reports/report-1");
      await getLostReportContact("report-1");
      expect(adapter.mock.calls[2][0].url).toBe("/v1/lost-reports/report-1/contact");
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });
});
