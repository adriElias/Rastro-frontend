import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/services/apiClient";
import {
  AdminApiError,
  blockAdminUser,
  getAdminUser,
  listAdminUsers,
  reactivateAdminUser,
  updateAdminUser,
  type AdminUserDetails,
  type AdminUserPage,
} from "@/services/adminUsers";

const response: AdminUserPage = {
  content: [{
    id: "41b832e5-f55d-46c7-bff9-77c2db3c0884",
    name: "Marta",
    lastName: "Garcia",
    email: "marta@example.com",
    role: "USER",
    accountStatus: "ACTIVE",
    registrationDate: "2026-12-10T12:00:00Z",
  }],
  page: 0,
  size: 20,
  totalElements: 1,
  totalPages: 1,
  first: true,
  last: true,
};

const userDetails: AdminUserDetails = {
  ...response.content[0],
  phoneNumber: "555123456",
};

afterEach(() => vi.restoreAllMocks());

describe("admin user API service", () => {
  it("requests one backend page with the supplied filters and signal", async () => {
    const request = vi.spyOn(apiClient, "get").mockResolvedValue({ data: response } as never);
    const controller = new AbortController();

    await expect(listAdminUsers({
      search: "Marta",
      role: "USER",
      accountStatus: "ACTIVE",
      page: 2,
      size: 10,
    }, controller.signal)).resolves.toEqual(response);

    expect(request).toHaveBeenCalledWith("/v1/admin/users", {
      params: { search: "Marta", role: "USER", accountStatus: "ACTIVE", page: 2, size: 10 },
      signal: controller.signal,
    });
  });

  it("maps backend status and conflict code into an actionable error", async () => {
    const request = vi.spyOn(apiClient, "get").mockRejectedValue(new AxiosError(
      "Request failed",
      undefined,
      undefined,
      undefined,
      {
        status: 403,
        statusText: "Forbidden",
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: { code: "ACCESS_DENIED", message: "Access denied" },
      },
    ));

    await expect(listAdminUsers()).rejects.toMatchObject({
      name: "AdminApiError",
      status: 403,
      code: "ACCESS_DENIED",
      message: "Access denied",
    });
    expect(request).toHaveBeenCalledOnce();
  });

  it("uses a safe generic message for non-Axios failures", async () => {
    vi.spyOn(apiClient, "get").mockRejectedValue(new Error("internal detail"));

    await expect(listAdminUsers()).rejects.toBeInstanceOf(AdminApiError);
  });

  it("loads user detail through the administrative endpoint", async () => {
    const request = vi.spyOn(apiClient, "get").mockResolvedValue({ data: userDetails } as never);
    const signal = new AbortController().signal;

    await expect(getAdminUser(userDetails.id, signal)).resolves.toEqual(userDetails);
    expect(request).toHaveBeenCalledWith(`/v1/admin/users/${userDetails.id}`, { signal });
  });

  it("patches only the allowlisted personal profile fields", async () => {
    const request = vi.spyOn(apiClient, "patch").mockResolvedValue({ data: userDetails } as never);
    const patch = { name: "Maria", lastName: "Garcia", phoneNumber: null };
    const signal = new AbortController().signal;

    await expect(updateAdminUser(userDetails.id, patch, signal)).resolves.toEqual(userDetails);
    expect(request).toHaveBeenCalledWith(`/v1/admin/users/${userDetails.id}`, patch, { signal });
  });

  it.each([
    ["block", blockAdminUser, "block", "BLOCKED"],
    ["reactivate", reactivateAdminUser, "reactivate", "ACTIVE"],
  ] as const)("posts the explicit %s operation to the matching endpoint", async (_operation, call, path, status) => {
    const request = vi.spyOn(apiClient, "post").mockResolvedValue({
      data: { id: userDetails.id, previousStatus: status === "BLOCKED" ? "ACTIVE" : "BLOCKED", accountStatus: status, changed: true },
    } as never);
    const signal = new AbortController().signal;

    await expect(call(userDetails.id, signal)).resolves.toMatchObject({ accountStatus: status, changed: true });
    expect(request).toHaveBeenCalledWith(`/v1/admin/users/${userDetails.id}/${path}`, undefined, { signal });
  });
});
