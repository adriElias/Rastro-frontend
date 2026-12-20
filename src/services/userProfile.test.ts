import {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/services/apiClient";
import { getUserProfile, updateUserProfile, UserProfileApiError } from "@/services/userProfile";

afterEach(() => vi.restoreAllMocks());

describe("user profile API service", () => {
  it("gets and returns only public profile fields", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: {
        name: "Example", lastName: "Person", email: "example@example.com", phoneNumber: null,
        id: "must-not-be-exposed", role: "ADMIN", accountStatus: "BLOCKED",
      },
    } as never);

    const result = await getUserProfile();

    expect(get).toHaveBeenCalledWith("/v1/users/me", { signal: undefined });
    expect(result).toEqual({ name: "Example", lastName: "Person", email: "example@example.com", phoneNumber: null });
    expect(result).not.toHaveProperty("id");
    expect(result).not.toHaveProperty("role");
  });

  it("sends only editable fields and normalizes names and an empty optional phone", async () => {
    const patch = vi.spyOn(apiClient, "patch").mockResolvedValue({
      data: { name: "Example", lastName: "Person", email: "example@example.com", phoneNumber: null },
    } as never);

    await updateUserProfile({
      name: " Example ",
      lastName: " Person ",
      phoneNumber: "   ",
      email: "other@example.com",
      role: "ADMIN",
    } as never);

    expect(patch).toHaveBeenCalledWith("/v1/users/me", {
      name: "Example", lastName: "Person", phoneNumber: null,
    }, { signal: undefined });
  });

  it("preserves omission of phoneNumber and maps backend field errors", async () => {
    const error = new AxiosError("Bad request");
    error.response = {
      status: 400,
      statusText: "Bad Request",
      headers: new AxiosHeaders(),
      config: { headers: new AxiosHeaders() } as InternalAxiosRequestConfig,
      data: {
        code: "INVALID_REQUEST",
        message: "The profile request is invalid",
        fieldErrors: [{ field: "lastName", message: "Last name is invalid." }],
      },
    } as AxiosResponse;
    const patch = vi.spyOn(apiClient, "patch").mockRejectedValue(error);

    await expect(updateUserProfile({ name: "Example", lastName: "Person" })).rejects.toMatchObject({
      status: 400,
      code: "INVALID_REQUEST",
      fieldErrors: [{ field: "lastName", message: "Last name is invalid." }],
    } satisfies Partial<UserProfileApiError>);
    expect(patch).toHaveBeenCalledWith("/v1/users/me", {
      name: "Example", lastName: "Person",
    }, { signal: undefined });
  });
});
