import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import { UserManagementPage } from "@/pages/UserManagementPage";
import * as adminUsers from "@/services/adminUsers";
import type { AdminUserPage } from "@/services/adminUsers";

const firstPage: AdminUserPage = {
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
  totalElements: 21,
  totalPages: 2,
  first: true,
  last: false,
};

function renderPage() {
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={{
        hasAccessToken: true,
        role: "ADMIN",
        setAccessToken: () => true,
        logout: () => undefined,
      }}>
        <UserManagementPage />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("UserManagementPage", () => {
  it("loads and displays one backend page without phone or secret fields", async () => {
    const request = vi.spyOn(adminUsers, "listAdminUsers").mockResolvedValue(firstPage);
    renderPage();

    expect(await screen.findByRole("heading", { level: 1, name: "User Management" })).toBeInTheDocument();
    expect(await screen.findByText("marta@example.com")).toBeInTheDocument();
    expect(screen.getByText("Marta")).toBeInTheDocument();
    expect(screen.getByText("Garcia")).toBeInTheDocument();
    const table = within(screen.getByRole("table"));
    expect(table.getByText("ACTIVE")).toBeInTheDocument();
    expect(table.getByRole("link", { name: /view details/i })).toHaveAttribute(
      "href", "/admin/users/41b832e5-f55d-46c7-bff9-77c2db3c0884",
    );
    expect(screen.queryByText("555123456")).not.toBeInTheDocument();
    expect(screen.queryByText("passwordHash")).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledWith(
      { search: undefined, role: undefined, accountStatus: undefined, page: 0, size: 20 },
      expect.any(AbortSignal),
    );
  });

  it("debounces search and applies role and status filters to the server query", async () => {
    vi.useFakeTimers();
    const request = vi.spyOn(adminUsers, "listAdminUsers").mockResolvedValue(firstPage);
    renderPage();
    await act(async () => { await vi.runOnlyPendingTimersAsync(); });
    expect(request).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search users" }), {
      target: { value: "marta" },
    });
    fireEvent.change(screen.getByLabelText("Filter by role"), { target: { value: "USER" } });
    fireEvent.change(screen.getByLabelText("Filter by account status"), { target: { value: "ACTIVE" } });

    await act(async () => { await vi.advanceTimersByTimeAsync(299); });
    expect(request).toHaveBeenCalledTimes(3);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(request).toHaveBeenCalledTimes(4);
    expect(request).toHaveBeenLastCalledWith(
      { search: "marta", role: "USER", accountStatus: "ACTIVE", page: 0, size: 20 },
      expect.any(AbortSignal),
    );
  });

  it("requests the next page and displays an empty state when no users match", async () => {
    const request = vi.spyOn(adminUsers, "listAdminUsers")
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce({ ...firstPage, content: [], page: 1, totalElements: 0, totalPages: 0, first: false, last: true });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Next page" }));
    expect(await screen.findByRole("heading", { name: "No users found" })).toBeInTheDocument();
    expect(request).toHaveBeenLastCalledWith(
      { search: undefined, role: undefined, accountStatus: undefined, page: 1, size: 20 },
      expect.any(AbortSignal),
    );
  });

  it("shows a retry action after a request error", async () => {
    const request = vi.spyOn(adminUsers, "listAdminUsers")
      .mockRejectedValueOnce(new adminUsers.AdminApiError("Service unavailable", 503, "ACCOUNT_STATUS_UNAVAILABLE"))
      .mockResolvedValueOnce(firstPage);
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("Service unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("marta@example.com")).toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("aborts an obsolete page request when the query changes", async () => {
    vi.useFakeTimers();
    const signals: AbortSignal[] = [];
    vi.spyOn(adminUsers, "listAdminUsers").mockImplementation((_query, signal) => {
      if (signal) signals.push(signal);
      return new Promise(() => undefined);
    });
    renderPage();

    await act(async () => { await vi.runOnlyPendingTimersAsync(); });
    fireEvent.change(screen.getByRole("searchbox", { name: "Search users" }), {
      target: { value: "new query" },
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });

    expect(signals[0]?.aborted).toBe(true);
    expect(screen.getByRole("status")).toHaveTextContent("Loading users");
  });
});
