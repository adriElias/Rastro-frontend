import axios from "axios";
import { apiClient } from "@/services/apiClient";

export type AdminUserRole = "USER" | "ADMIN";
export type AdminAccountStatus = "ACTIVE" | "BLOCKED";

export type AdminUserSummary = {
  id: string;
  name: string;
  lastName: string;
  email: string;
  role: AdminUserRole;
  accountStatus: AdminAccountStatus;
  registrationDate: string;
};

export type AdminUserDetails = AdminUserSummary & {
  phoneNumber: string | null;
};

export type AdminUserUpdateRequest = {
  name?: string;
  lastName?: string;
  phoneNumber?: string | null;
};

export type AdminAccountStatusResult = {
  id: string;
  previousStatus: AdminAccountStatus;
  accountStatus: AdminAccountStatus;
  changed: boolean;
};

export type AdminUserPage = {
  content: AdminUserSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
};

export type AdminUserListQuery = {
  search?: string;
  role?: AdminUserRole;
  accountStatus?: AdminAccountStatus;
  page?: number;
  size?: number;
};

type BackendErrorResponse = {
  code?: string;
  message?: string;
};

export class AdminApiError extends Error {
  readonly status?: number;
  readonly code?: string;

  constructor(
    message: string,
    status?: number,
    code?: string,
  ) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
  }
}

function mapAdminError(error: unknown): AdminApiError {
  if (!axios.isAxiosError<BackendErrorResponse>(error)) {
    return new AdminApiError("Unable to complete the administration request.");
  }

  const response = error.response;
  if (!response) {
    return new AdminApiError("Unable to connect to RASTRO. Please try again.");
  }

  const defaultMessage = response.status === 401
    ? "Your session has expired. Log in and try again."
    : response.status === 403
      ? "You do not have permission to manage users."
      : "Unable to complete the administration request.";
  return new AdminApiError(response.data?.message ?? defaultMessage, response.status, response.data?.code);
}

export async function listAdminUsers(
  query: AdminUserListQuery = {},
  signal?: AbortSignal,
): Promise<AdminUserPage> {
  try {
    const response = await apiClient.get<AdminUserPage>("/v1/admin/users", {
      params: query,
      signal,
    });
    return response.data;
  } catch (error) {
    throw mapAdminError(error);
  }
}

export async function getAdminUser(id: string, signal?: AbortSignal): Promise<AdminUserDetails> {
  try {
    const response = await apiClient.get<AdminUserDetails>(`/v1/admin/users/${encodeURIComponent(id)}`, { signal });
    return response.data;
  } catch (error) {
    throw mapAdminError(error);
  }
}

export async function updateAdminUser(
  id: string,
  request: AdminUserUpdateRequest,
  signal?: AbortSignal,
): Promise<AdminUserDetails> {
  const payload: AdminUserUpdateRequest = {};
  if (request.name !== undefined) payload.name = request.name;
  if (request.lastName !== undefined) payload.lastName = request.lastName;
  if (request.phoneNumber !== undefined) payload.phoneNumber = request.phoneNumber;

  try {
    const response = await apiClient.patch<AdminUserDetails>(
      `/v1/admin/users/${encodeURIComponent(id)}`,
      payload,
      { signal },
    );
    return response.data;
  } catch (error) {
    throw mapAdminError(error);
  }
}

export async function blockAdminUser(id: string, signal?: AbortSignal): Promise<AdminAccountStatusResult> {
  try {
    const response = await apiClient.post<AdminAccountStatusResult>(
      `/v1/admin/users/${encodeURIComponent(id)}/block`,
      undefined,
      { signal },
    );
    return response.data;
  } catch (error) {
    throw mapAdminError(error);
  }
}

export async function reactivateAdminUser(id: string, signal?: AbortSignal): Promise<AdminAccountStatusResult> {
  try {
    const response = await apiClient.post<AdminAccountStatusResult>(
      `/v1/admin/users/${encodeURIComponent(id)}/reactivate`,
      undefined,
      { signal },
    );
    return response.data;
  } catch (error) {
    throw mapAdminError(error);
  }
}
