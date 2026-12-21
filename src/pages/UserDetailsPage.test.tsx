import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import { UserDetailsPage } from "@/pages/UserDetailsPage";
import * as adminUsers from "@/services/adminUsers";
import type { AdminUserDetails } from "@/services/adminUsers";

const user: AdminUserDetails = {
  id: "41b832e5-f55d-46c7-bff9-77c2db3c0884",
  name: "Marta",
  lastName: "Garcia",
  email: "marta@example.com",
  phoneNumber: "555123456",
  role: "USER",
  accountStatus: "ACTIVE",
  registrationDate: "2026-12-10T12:00:00Z",
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={[`/admin/users/${user.id}`]}>
      <AuthContext.Provider value={{
        hasAccessToken: true,
        role: "ADMIN",
        setAccessToken: () => true,
        logout: () => undefined,
      }}>
        <Routes>
          <Route path="/admin/users/:id" element={<UserDetailsPage />} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("UserDetailsPage", () => {
  it("displays protected account information as read-only and allows personal profile editing", async () => {
    vi.spyOn(adminUsers, "getAdminUser").mockResolvedValue(user);
    const update = vi.spyOn(adminUsers, "updateAdminUser").mockResolvedValue({ ...user, name: "Maria" });
    renderPage();

    expect(await screen.findByRole("heading", { level: 1, name: "Marta Garcia" })).toBeInTheDocument();
    expect(screen.getByText("marta@example.com")).toBeInTheDocument();
    expect(screen.queryByText("passwordHash")).not.toBeInTheDocument();
    expect(screen.getByText("USER")).toBeInTheDocument();
    expect(screen.getByText("ACTIVE")).toBeInTheDocument();
    expect(screen.getByText("555123456")).toBeInTheDocument();

    const form = screen.getByRole("form", { name: "Edit personal information" });
    expect(within(form).queryByLabelText("Email")).not.toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText("Name"), { target: { value: "Maria" } });
    fireEvent.submit(form);

    expect(await screen.findByRole("status")).toHaveTextContent("Profile updated successfully.");
    expect(update).toHaveBeenCalledWith(user.id, {
      name: "Maria",
      lastName: "Garcia",
      phoneNumber: "555123456",
    }, expect.any(AbortSignal));
    expect(screen.getByRole("heading", { level: 1, name: "Maria Garcia" })).toBeInTheDocument();
  });

  it("validates name and phone rules before sending a patch", async () => {
    vi.spyOn(adminUsers, "getAdminUser").mockResolvedValue(user);
    const update = vi.spyOn(adminUsers, "updateAdminUser").mockResolvedValue(user);
    renderPage();

    const form = await screen.findByRole("form", { name: "Edit personal information" });
    fireEvent.change(within(form).getByLabelText("Name"), { target: { value: "Ab" } });
    fireEvent.change(within(form).getByLabelText("Phone number (optional)"), { target: { value: "123456789012345678901" } });
    fireEvent.submit(form);

    expect(await within(form).findByText("Name must contain between 3 and 10 characters.")).toBeInTheDocument();
    expect(within(form).getByText("Phone number must contain at most 20 characters.")).toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
  });

  it("preserves entered values and displays a save error", async () => {
    vi.spyOn(adminUsers, "getAdminUser").mockResolvedValue(user);
    vi.spyOn(adminUsers, "updateAdminUser").mockRejectedValue(new adminUsers.AdminApiError("Could not save changes", 503));
    renderPage();

    const form = await screen.findByRole("form", { name: "Edit personal information" });
    fireEvent.change(within(form).getByLabelText("Name"), { target: { value: "Maria" } });
    fireEvent.submit(form);

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save changes");
    expect(within(form).getByLabelText("Name")).toHaveValue("Maria");
  });
});
