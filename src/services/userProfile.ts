import axios from "axios";
import { apiClient } from "@/services/apiClient";

export type UserProfile = {
  name: string;
  lastName: string;
  email: string;
  phoneNumber: string | null;
};

export type UpdateUserProfileRequest = {
  name: string;
  lastName: string;
  phoneNumber?: string | null;
};

export type UserProfileFieldError = { field: string; message: string };

type BackendErrorResponse = {
  code?: string;
  message?: string;
  fieldErrors?: UserProfileFieldError[];
};

export class UserProfileApiError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly fieldErrors: UserProfileFieldError[];

  constructor(message: string, status?: number, code?: string, fieldErrors: UserProfileFieldError[] = []) {
    super(message);
    this.name = "UserProfileApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

function mapApiError(error: unknown) {
  if (!axios.isAxiosError<BackendErrorResponse>(error)) {
    return new UserProfileApiError("Unable to complete the profile request.");
  }

  const response = error.response;
  if (!response) {
    return new UserProfileApiError("Unable to connect to RASTRO. Please try again.");
  }

  return new UserProfileApiError(
    response.data?.message ?? "Unable to complete the profile request.",
    response.status,
    response.data?.code,
    Array.isArray(response.data?.fieldErrors) ? response.data.fieldErrors : [],
  );
}

function publicProfile(profile: UserProfile): UserProfile {
  return {
    name: profile.name,
    lastName: profile.lastName,
    email: profile.email,
    phoneNumber: profile.phoneNumber ?? null,
  };
}

export async function getUserProfile(signal?: AbortSignal): Promise<UserProfile> {
  try {
    const response = await apiClient.get<UserProfile>("/v1/users/me", { signal });
    return publicProfile(response.data);
  } catch (error) {
    throw mapApiError(error);
  }
}

export async function updateUserProfile(
  request: UpdateUserProfileRequest,
  signal?: AbortSignal,
): Promise<UserProfile> {
  const payload: UpdateUserProfileRequest = {
    name: request.name.trim(),
    lastName: request.lastName.trim(),
  };
  if (request.phoneNumber !== undefined) {
    payload.phoneNumber = request.phoneNumber?.trim() ? request.phoneNumber : null;
  }

  try {
    const response = await apiClient.patch<UserProfile>("/v1/users/me", payload, { signal });
    return publicProfile(response.data);
  } catch (error) {
    throw mapApiError(error);
  }
}
