import { afterEach, describe, expect, it, vi } from "vitest";
import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { apiClient } from "@/services/apiClient";
import { createLostReport } from "@/services/lostReports";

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
      await createLostReport({ ...report, approxAge: 3, ageUnit: "YEARS" }, photo);

      const request = adapter.mock.calls[0][0];
      const formData = request.data as FormData;
      expect(formData.get("photo")).toBe(photo);
      const reportPart = formData.get("report") as Blob;
      expect(JSON.parse(await reportPart.text())).toMatchObject({
        approxAge: 3,
        ageUnit: "YEARS",
        latitude: 41.40338,
        longitude: 2.17403,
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
