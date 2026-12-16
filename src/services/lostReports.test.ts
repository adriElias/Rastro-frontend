import { afterEach, describe, expect, it, vi } from "vitest";
import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { apiClient } from "@/services/apiClient";
import {
  createLostReport,
  deleteLostReport,
  getLostReport,
  getLostReportContact,
  getLostReportForEdit,
  listLostReports,
  updateLostReport,
} from "@/services/lostReports";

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
  it("sends a typed DELETE request for the selected report", async () => {
    const adapter = vi.fn(async (config) => ({
      data: "",
      status: 204,
      statusText: "No Content",
      headers: {},
      config,
    }));
    const originalAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = adapter;

    try {
      await deleteLostReport("report/1");
      expect(adapter.mock.calls[0][0].method).toBe("delete");
      expect(adapter.mock.calls[0][0].url).toBe("/v1/lost-reports/report%2F1");
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });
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

  it("loads owner-only edit data and sends the complete JSON update payload", async () => {
    const adapter = vi.fn(async (config) => ({
      data: config.method === "put"
        ? { ...report, id: "report-1", approximateLatitude: 41.39, approximateLongitude: 2.17, isOwner: true }
        : { ...report, id: "report-1", ownerContactAllowed: true },
      status: config.method === "put" ? 200 : 200,
      statusText: "OK",
      headers: {},
      config,
    }));
    const originalAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = adapter;
    const updatePayload = {
      title: "Lost dog",
      description: "Brown coat",
      animalType: "DOG" as const,
      lostAt: "2026-12-14T10:00:00.000Z",
      latitude: 41.40338,
      longitude: 2.17403,
      searchRadiusKm: 5,
      approxAge: null,
      ageUnit: null,
      ownerContactAllowed: false,
      photoAction: "KEEP" as const,
    };

    try {
      const edit = await getLostReportForEdit("report-1");
      expect(edit.ownerContactAllowed).toBe(true);
      expect(adapter.mock.calls[0][0].url).toBe("/v1/lost-reports/report-1/edit");
      const updated = await updateLostReport("report-1", updatePayload);
      expect(updated.isOwner).toBe(true);
      expect(adapter.mock.calls[1][0].url).toBe("/v1/lost-reports/report-1");
      const requestData = adapter.mock.calls[1][0].data as FormData;
      expect(requestData).toBeInstanceOf(FormData);
      expect(requestData.get("photo")).toBeNull();
      const reportPart = requestData.get("report") as Blob;
      expect(reportPart.type).toBe("application/json");
      expect(JSON.parse(await reportPart.text())).toEqual(updatePayload);
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it("includes a photo only for REPLACE and preserves REMOVE as a complete multipart action", async () => {
    const adapter = vi.fn(async (config) => ({
      data: { id: "report-1", title: "Lost dog", isOwner: true },
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    }));
    const originalAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = adapter;
    const updatePayload = {
      title: "Lost dog", description: "Brown coat", animalType: "DOG" as const,
      lostAt: "2026-12-14T10:00:00.000Z", latitude: 41.40338, longitude: 2.17403,
      searchRadiusKm: 5, approxAge: null, ageUnit: null, ownerContactAllowed: false,
      photoAction: "REPLACE" as const,
    };
    const photo = new File(["valid image bytes"], "pet.png", { type: "image/png" });

    try {
      await updateLostReport("report-1", updatePayload, photo);
      const replaceRequest = adapter.mock.calls[0][0];
      const replaceForm = replaceRequest.data as FormData;
      expect(replaceRequest.method).toBe("put");
      expect(replaceForm.get("photo")).toBe(photo);
      expect(JSON.parse(await (replaceForm.get("report") as Blob).text())).toEqual(updatePayload);

      await updateLostReport("report-1", { ...updatePayload, photoAction: "REMOVE" });
      const removeForm = adapter.mock.calls[1][0].data as FormData;
      expect(removeForm.get("photo")).toBeNull();
      expect(JSON.parse(await (removeForm.get("report") as Blob).text())).toMatchObject({ photoAction: "REMOVE" });
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it("classifies uncertain update outcomes so the edit flow can prevent an unsafe retry", async () => {
    const originalAdapter = apiClient.defaults.adapter;
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError("Request failed", undefined, config, undefined, {
        data: { code: "REPORT_UPDATE_UNCERTAIN", message: "Update could not be confirmed", fieldErrors: [] },
        status: 503,
        statusText: "Service Unavailable",
        headers: {},
        config,
      });
    });
    apiClient.defaults.adapter = adapter;

    try {
      await expect(updateLostReport("report-1", {
        title: "Lost dog", description: "Brown coat", animalType: "DOG",
        lostAt: "2026-12-14T10:00:00Z", latitude: 41.4, longitude: 2.17,
        searchRadiusKm: 5, approxAge: null, ageUnit: null,
        ownerContactAllowed: false, photoAction: "KEEP",
      })).rejects.toMatchObject({ kind: "uncertain", code: "REPORT_UPDATE_UNCERTAIN" });
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });
});
