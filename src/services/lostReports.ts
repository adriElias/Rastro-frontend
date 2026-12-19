import axios from "axios";
import type { AgeUnit, AnimalType, NormalizedLostReportForm } from "@/components/reports/lostReportValidation";
import { apiClient } from "@/services/apiClient";
import type { ReportPhotoAction } from "@/components/reports/reportPhotoAction";

export type CreateLostReportPayload = Pick<
  NormalizedLostReportForm,
  "title" | "description" | "animalType" | "lostAt" | "location" | "searchRadiusKm"
> & Partial<Pick<NormalizedLostReportForm, "approxAge" | "ageUnit">> & { ownerContactAllowed?: boolean };

export type LostReportResponse = {
  id: string;
  title: string;
  description: string;
  animalType: AnimalType;
  lostAt: string;
  latitude: number;
  longitude: number;
  searchRadiusKm: number;
  approxAge: number | null;
  ageUnit: AgeUnit | null;
  photoUrl: string | null;
  status: string;
  createdAt: string;
};

export type LostReport = {
  id: string;
  title: string;
  description: string;
  animalType: AnimalType;
  approxAge: number | null;
  ageUnit: AgeUnit | null;
  lostAt: string;
  searchRadiusKm: number;
  photoUrl: string | null;
  status: string;
  createdAt: string;
  approximateLatitude: number;
  approximateLongitude: number;
  isOwner: boolean;
};

export type LostReportPage = {
  content: LostReport[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
};

export type LostReportContact = { phoneNumber: string | null };
export type LostReportPhotoAction = ReportPhotoAction;

export type LostReportEditData = {
  id: string;
  createdAt: string;
  title: string;
  description: string;
  animalType: AnimalType;
  lostAt: string;
  latitude: number;
  longitude: number;
  searchRadiusKm: number;
  approxAge: number | null;
  ageUnit: AgeUnit | null;
  photoUrl: string | null;
  ownerContactAllowed: boolean;
};

export type UpdateLostReportPayload = {
  title: string;
  description: string;
  animalType: AnimalType;
  lostAt: string;
  latitude: number;
  longitude: number;
  searchRadiusKm: number;
  approxAge: number | null;
  ageUnit: AgeUnit | null;
  ownerContactAllowed: boolean;
  photoAction: LostReportPhotoAction;
};

export type LostReportUpdateFailureKind = "recoverable" | "rejected" | "uncertain";

export type LostReportDeletionFailureKind = "recoverable" | "rejected" | "conflict" | "uncertain";

export class LostReportDeletionError extends Error {
  readonly kind: LostReportDeletionFailureKind;
  readonly code?: string;

  constructor(message: string, kind: LostReportDeletionFailureKind, code?: string) {
    super(message);
    this.name = "LostReportDeletionError";
    this.kind = kind;
    this.code = code;
  }
}

export class LostReportUpdateError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly kind: LostReportUpdateFailureKind;
  readonly fieldErrors: Array<{ field: string; message: string }>;

  constructor(
    message: string,
    kind: LostReportUpdateFailureKind,
    status?: number,
    code?: string,
    fieldErrors: Array<{ field: string; message: string }> = [],
  ) {
    super(message);
    this.name = "LostReportUpdateError";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

type ApiErrorResponse = {
  code?: string;
  message?: string;
  fieldErrors?: Array<{ field: string; message: string }>;
};

export type LostReportCreationFailureKind = "recoverable" | "rejected" | "uncertain";

export class LostReportCreationError extends Error {
  readonly fieldErrors: Array<{ field: string; message: string }>;
  readonly kind: LostReportCreationFailureKind;
  readonly code?: string;

  constructor(
    message: string,
    kind: LostReportCreationFailureKind,
    code?: string,
    fieldErrors: Array<{ field: string; message: string }> = [],
  ) {
    super(message);
    this.name = "LostReportCreationError";
    this.kind = kind;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

function mapCreationError(error: unknown): LostReportCreationError {
  if (!axios.isAxiosError<ApiErrorResponse>(error) || !error.response) {
    return new LostReportCreationError(
      "We could not confirm whether your report was created. Do not submit it again yet.",
      "uncertain",
    );
  }

  const { status, data } = error.response;
  const code = data?.code;
  const message = data?.message;
  if (code === "REPORT_CREATION_UNCERTAIN") {
    return new LostReportCreationError(
      "We could not confirm whether your report was created. Do not submit it again yet.",
      "uncertain",
      code,
    );
  }
  if (status === 503 && code === "IMAGE_STORAGE_UNAVAILABLE") {
    return new LostReportCreationError(
      "Image storage is temporarily unavailable. Your report was not saved; you can try again.",
      "recoverable",
      code,
    );
  }
  if (status >= 500) {
    return new LostReportCreationError(
      "The server could not confirm the result. Do not submit this report again yet.",
      "uncertain",
      code,
    );
  }
  if (status === 400 && code === "INVALID_REQUEST") {
    return new LostReportCreationError(
      message ?? "Some report details need correction.",
      "recoverable",
      code,
      data?.fieldErrors ?? [],
    );
  }
  if (status === 413 || status === 415 || status === 400) {
    return new LostReportCreationError(
      message ?? "The report or photo could not be accepted. Review it and try again.",
      "recoverable",
      code,
      data?.fieldErrors ?? [],
    );
  }

  return new LostReportCreationError(
    message ?? "The report could not be created. Review your details and try again.",
    "rejected",
    code,
    data?.fieldErrors ?? [],
  );
}

export async function createLostReport(
  report: CreateLostReportPayload,
  photo?: File,
): Promise<LostReportResponse> {
  const backendReport = {
    title: report.title,
    description: report.description,
    animalType: report.animalType,
    lostAt: report.lostAt,
    latitude: report.location.latitude,
    longitude: report.location.longitude,
    searchRadiusKm: report.searchRadiusKm,
    ownerContactAllowed: report.ownerContactAllowed === true,
    ...(report.approxAge !== undefined && report.ageUnit !== undefined
      ? { approxAge: report.approxAge, ageUnit: report.ageUnit }
      : {}),
  };
  const formData = new FormData();
  formData.append("report", new Blob([JSON.stringify(backendReport)], { type: "application/json" }));
  if (photo) formData.append("photo", photo);

  try {
    const response = await apiClient.post<LostReportResponse>("/v1/lost-reports", formData);
    return response.data;
  } catch (error) {
    throw mapCreationError(error);
  }
}

export async function listLostReports(
  page = 0,
  size = 12,
  signal?: AbortSignal,
): Promise<LostReportPage> {
  const response = await apiClient.get<LostReportPage>("/v1/lost-reports", {
    params: { page, size },
    signal,
  });
  return response.data;
}

export async function getLostReport(id: string, signal?: AbortSignal): Promise<LostReport> {
  const response = await apiClient.get<LostReport>(`/v1/lost-reports/${encodeURIComponent(id)}`, { signal });
  return response.data;
}

export async function getLostReportContact(
  id: string,
  signal?: AbortSignal,
): Promise<LostReportContact> {
  const response = await apiClient.get<LostReportContact>(
    `/v1/lost-reports/${encodeURIComponent(id)}/contact`,
    { signal },
  );
  return response.data;
}

export async function getLostReportForEdit(
  id: string,
  signal?: AbortSignal,
): Promise<LostReportEditData> {
  const response = await apiClient.get<LostReportEditData>(
    `/v1/lost-reports/${encodeURIComponent(id)}/edit`,
    { signal },
  );
  return response.data;
}

export async function updateLostReport(
  id: string,
  payload: UpdateLostReportPayload,
  photo?: File,
): Promise<LostReport> {
  const formData = new FormData();
  const { photoAction, ...report } = payload;
  formData.append("report", new Blob([
    JSON.stringify({ ...report, photoAction }),
  ], { type: "application/json" }));
  if (photo) formData.append("photo", photo);

  try {
    const response = await apiClient.put<LostReport>(
      `/v1/lost-reports/${encodeURIComponent(id)}`,
      formData,
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
      const code = error.response?.data?.code;
      const status = error.response?.status;
      const kind: LostReportUpdateFailureKind = !error.response || status! >= 500
        ? code === "IMAGE_STORAGE_UNAVAILABLE" ? "recoverable" : "uncertain"
        : status === 400 ? "recoverable" : "rejected";
      throw new LostReportUpdateError(
        error.response?.data?.message ?? "The report could not be updated. Review the details and try again.",
        kind,
        status,
        code,
        error.response?.data?.fieldErrors ?? [],
      );
    }
    throw new LostReportUpdateError(
      "The update outcome could not be confirmed. Do not submit the same update again yet.",
      "uncertain",
    );
  }
}

export async function deleteLostReport(id: string): Promise<void> {
  try {
    await apiClient.delete(`/v1/lost-reports/${encodeURIComponent(id)}`);
  } catch (error) {
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
      const status = error.response?.status;
      const code = error.response?.data?.code;
      if (code === "REPORT_DELETION_UNCERTAIN" || !error.response || status! >= 500) {
        throw new LostReportDeletionError(
          "The deletion outcome could not be confirmed. Do not retry; check the report listing before taking further action.",
          "uncertain",
          code,
        );
      }
      if (status === 409) {
        throw new LostReportDeletionError(
          "This report cannot be deleted because it has moderation history.",
          "conflict",
          code,
        );
      }
      if (status === 404 || status === 401) {
        throw new LostReportDeletionError(
          status === 404 ? "This report is no longer available for deletion." : "Your session is no longer authorized. Sign in again.",
          "rejected",
          code,
        );
      }
      throw new LostReportDeletionError(
        "The report could not be deleted. Check your connection and try again.",
        "recoverable",
        code,
      );
    }
    throw new LostReportDeletionError(
      "The deletion outcome could not be confirmed. Do not retry; check the report listing before taking further action.",
      "uncertain",
    );
  }
}
