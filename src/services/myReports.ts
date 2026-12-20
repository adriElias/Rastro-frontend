import type { AgeUnit, AnimalType } from "@/components/reports/lostReportValidation";
import { apiClient } from "@/services/apiClient";

export type MyReportType = "LOST" | "FOUND";

export type MyReport = {
  id: string;
  type: MyReportType;
  title: string;
  description: string;
  animalType: AnimalType;
  createdAt: string;
  status: string;
  photoUrl: string | null;
  searchRadiusKm: number;
  approxAge: number | null;
  ageUnit: AgeUnit | null;
  lostAt: string | null;
  foundAt: string | null;
  isSafekeeping: boolean;
};

export type MyReportPage = {
  content: MyReport[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
};

export async function listMyReports(
  page = 0,
  size = 12,
  type?: MyReportType,
  signal?: AbortSignal,
): Promise<MyReportPage> {
  const response = await apiClient.get<MyReportPage>("/v1/reports/me", {
    params: { page, size, ...(type ? { type } : {}) },
    signal,
  });
  return response.data;
}
