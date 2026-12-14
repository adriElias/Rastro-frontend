import axios from "axios";
import type { AgeUnit, AnimalType, NormalizedLostReportForm } from "@/components/reports/lostReportValidation";
import { apiClient } from "@/services/apiClient";

export type CreateLostReportPayload = Pick<
  NormalizedLostReportForm,
  "title" | "description" | "animalType" | "lostAt" | "location" | "searchRadiusKm"
> & Partial<Pick<NormalizedLostReportForm, "approxAge" | "ageUnit">>;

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
