import axios from "axios";
import type { AgeUnit, AnimalType } from "@/components/reports/lostReportValidation";
import type { NormalizedFoundReportForm } from "@/components/reports/foundReportValidation";
import { apiClient } from "@/services/apiClient";
import type { ReportPhotoAction } from "@/components/reports/reportPhotoAction";

export type CreateFoundReportPayload = Pick<NormalizedFoundReportForm,
  "title" | "description" | "animalType" | "foundAt" | "location" | "searchRadiusKm">
  & Partial<Pick<NormalizedFoundReportForm, "approxAge" | "ageUnit">>
  & { isSafekeeping: boolean; ownerContactAllowed: boolean };

export type FoundReportResponse = {
  id: string;
  title: string;
  description: string;
  animalType: AnimalType;
  foundAt: string;
  latitude: number;
  longitude: number;
  searchRadiusKm: number;
  approxAge: number | null;
  ageUnit: AgeUnit | null;
  isSafekeeping: boolean;
  ownerContactAllowed: boolean;
  photoUrl: string | null;
  status: string;
  createdAt: string;
};

export type FoundReport = {
  id: string;
  title: string;
  description: string;
  animalType: AnimalType;
  foundAt: string;
  isSafekeeping: boolean;
  approxAge: number | null;
  ageUnit: AgeUnit | null;
  searchRadiusKm: number;
  photoUrl: string | null;
  status: string;
  createdAt: string;
  approximateLatitude: number;
  approximateLongitude: number;
  isOwner: boolean;
};

export type FoundReportPage = {
  content: FoundReport[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
};

export type FoundReportContact = { phoneNumber: string | null };

export type FoundReportEditData = {
  id: string;
  title: string;
  description: string;
  animalType: AnimalType;
  foundAt: string;
  createdAt: string;
  latitude: number;
  longitude: number;
  searchRadiusKm: number;
  approxAge: number | null;
  ageUnit: AgeUnit | null;
  isSafekeeping: boolean;
  photoUrl: string | null;
  ownerContactAllowed: boolean;
};

export type UpdateFoundReportPayload = {
  title: string;
  description: string;
  animalType: AnimalType;
  foundAt: string;
  latitude: number;
  longitude: number;
  searchRadiusKm: number;
  approxAge: number | null;
  ageUnit: AgeUnit | null;
  isSafekeeping: boolean;
  ownerContactAllowed: boolean;
  photoAction: ReportPhotoAction;
};

export class FoundReportUpdateError extends Error {
  readonly kind: "recoverable" | "rejected" | "uncertain";
  readonly code?: string;
  readonly fieldErrors: Array<{ field: string; message: string }>;

  constructor(message: string, kind: "recoverable" | "rejected" | "uncertain", code?: string,
              fieldErrors: Array<{ field: string; message: string }> = []) {
    super(message);
    this.name = "FoundReportUpdateError";
    this.kind = kind;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export class FoundReportDeletionError extends Error {
  readonly kind: "recoverable" | "rejected" | "conflict" | "uncertain";
  readonly code?: string;

  constructor(message: string, kind: "recoverable" | "rejected" | "conflict" | "uncertain", code?: string) {
    super(message);
    this.name = "FoundReportDeletionError";
    this.kind = kind;
    this.code = code;
  }
}

export async function getFoundReportForEdit(id: string, signal?: AbortSignal): Promise<FoundReportEditData> {
  const response = await apiClient.get<FoundReportEditData>(`/v1/found-reports/${encodeURIComponent(id)}/edit`, { signal });
  return response.data;
}

export async function updateFoundReport(
  id: string,
  payload: UpdateFoundReportPayload,
  photo?: File,
): Promise<FoundReport> {
  const formData = new FormData();
  formData.append("report", new Blob([JSON.stringify(payload)], { type: "application/json" }));
  if (photo) formData.append("photo", photo);
  try {
    const response = await apiClient.put<FoundReport>(`/v1/found-reports/${encodeURIComponent(id)}`, formData);
    return response.data;
  } catch (error) {
    if (!axios.isAxiosError<ApiErrorResponse>(error)) {
      throw new FoundReportUpdateError("The update outcome could not be confirmed. Do not submit the same update again yet.", "uncertain");
    }
    const { status, data } = error.response ?? {};
    const code = data?.code;
    const kind = !error.response || (status ?? 0) >= 500
      ? code === "IMAGE_STORAGE_UNAVAILABLE" ? "recoverable" : "uncertain"
      : status === 400 || status === 413 || status === 415 ? "recoverable" : "rejected";
    throw new FoundReportUpdateError(data?.message ?? "The found report could not be updated. Review the details and try again.",
      kind, code, data?.fieldErrors ?? []);
  }
}

export async function listFoundReports(page = 0, size = 12, signal?: AbortSignal): Promise<FoundReportPage> {
  const response = await apiClient.get<FoundReportPage>("/v1/found-reports", { params: { page, size }, signal });
  return response.data;
}

export async function getFoundReport(id: string, signal?: AbortSignal): Promise<FoundReport> {
  const response = await apiClient.get<FoundReport>(`/v1/found-reports/${encodeURIComponent(id)}`, { signal });
  return response.data;
}

export async function getFoundReportContact(id: string, signal?: AbortSignal): Promise<FoundReportContact> {
  const response = await apiClient.get<FoundReportContact>(
    `/v1/found-reports/${encodeURIComponent(id)}/contact`, { signal },
  );
  return response.data;
}

export async function deleteFoundReport(id: string): Promise<void> {
  try {
    await apiClient.delete(`/v1/found-reports/${encodeURIComponent(id)}`);
  } catch (error) {
    if (!axios.isAxiosError<ApiErrorResponse>(error)) {
      throw new FoundReportDeletionError(
        "The deletion outcome could not be confirmed. Do not retry; check the report listing before taking further action.",
        "uncertain",
      );
    }
    const status = error.response?.status;
    const code = error.response?.data?.code;
    if (code === "REPORT_DELETION_UNCERTAIN" || !error.response || (status ?? 0) >= 500) {
      throw new FoundReportDeletionError(
        "The deletion outcome could not be confirmed. Do not retry; check the report listing before taking further action.",
        "uncertain", code,
      );
    }
    if (status === 409) {
      throw new FoundReportDeletionError(
        "This report cannot be deleted because it has moderation history.", "conflict", code,
      );
    }
    if (status === 404 || status === 401) {
      throw new FoundReportDeletionError(
        status === 404 ? "This report is no longer available for deletion." : "Your session is no longer authorized. Sign in again.",
        "rejected", code,
      );
    }
    throw new FoundReportDeletionError(
      "The report could not be deleted. Check your connection and try again.", "recoverable", code,
    );
  }
}

export class FoundReportCreationError extends Error {
  readonly kind: "recoverable" | "rejected" | "uncertain";
  readonly code?: string;
  readonly fieldErrors: Array<{ field: string; message: string }>;

  constructor(
    message: string,
    kind: "recoverable" | "rejected" | "uncertain",
    code?: string,
    fieldErrors: Array<{ field: string; message: string }> = [],
  ) {
    super(message);
    this.name = "FoundReportCreationError";
    this.kind = kind;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

type ApiErrorResponse = {
  code?: string;
  message?: string;
  fieldErrors?: Array<{ field: string; message: string }>;
};

export async function createFoundReport(
  report: CreateFoundReportPayload,
  photo?: File,
): Promise<FoundReportResponse> {
  const json = {
    title: report.title,
    description: report.description,
    animalType: report.animalType,
    foundAt: report.foundAt,
    latitude: report.location.latitude,
    longitude: report.location.longitude,
    searchRadiusKm: report.searchRadiusKm,
    isSafekeeping: report.isSafekeeping,
    ownerContactAllowed: report.ownerContactAllowed,
    ...(report.approxAge !== undefined && report.ageUnit !== undefined
      ? { approxAge: report.approxAge, ageUnit: report.ageUnit }
      : {}),
  };
  const formData = new FormData();
  formData.append("report", new Blob([JSON.stringify(json)], { type: "application/json" }));
  if (photo) formData.append("photo", photo);
  try {
    const response = await apiClient.post<FoundReportResponse>("/v1/found-reports", formData);
    return response.data;
  } catch (error) {
    if (!axios.isAxiosError<ApiErrorResponse>(error) || !error.response) {
      throw new FoundReportCreationError(
        "We could not confirm whether your report was created. Do not submit it again yet.", "uncertain",
      );
    }
    const { status, data } = error.response;
    const code = data?.code;
    if (code === "REPORT_CREATION_UNCERTAIN" || status >= 500 && code !== "IMAGE_STORAGE_UNAVAILABLE") {
      throw new FoundReportCreationError("We could not confirm whether your report was created. Do not submit it again yet.", "uncertain", code);
    }
    if (status === 503 && code === "IMAGE_STORAGE_UNAVAILABLE") {
      throw new FoundReportCreationError("Image storage is temporarily unavailable. Your report was not saved; you can try again.", "recoverable", code);
    }
    throw new FoundReportCreationError(data?.message ?? "The found report could not be created. Review your details and try again.",
      status === 400 || status === 413 || status === 415 ? "recoverable" : "rejected",
      code, data?.fieldErrors ?? []);
  }
}
