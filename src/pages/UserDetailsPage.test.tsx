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

function renderPage(subject = "admin-id") {
  return render(
    <MemoryRouter initialEntries={[`/admin/users/${user.id}`]}>
      <AuthContext.Provider value={{
        hasAccessToken: true,
        role: "ADMIN",
        subject,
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

  it("requires explicit confirmation and then blocks the account", async () => {
    vi.spyOn(adminUsers, "getAdminUser").mockResolvedValue(user);
    const block = vi.spyOn(adminUsers, "blockAdminUser").mockResolvedValue({
      id: user.id, previousStatus: "ACTIVE", accountStatus: "BLOCKED", changed: true,
    });
    renderPage();

    expect(await screen.findByRole("heading", { level: 1, name: "Marta Garcia" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Deactivate account" }));
    const dialog = screen.getByRole("dialog", { name: "Deactivate account?" });
    expect(dialog).toHaveTextContent("Marta Garcia");
    expect(dialog).toHaveTextContent("marta@example.com");
    expect(dialog).toHaveTextContent("Current status: ACTIVE");
    expect(dialog).toHaveTextContent("Are you sure you want to deactivate this account?");
    expect(block).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(block).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Deactivate account" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Confirm deactivation" }));
    expect(await screen.findByText("Account deactivated.")).toBeInTheDocument();
    expect(screen.getByText("BLOCKED")).toBeInTheDocument();
    expect(block).toHaveBeenCalledWith(user.id);
  });

  it("asks for confirmation before reactivating a blocked account", async () => {
    const blockedUser = { ...user, accountStatus: "BLOCKED" as const };
    vi.spyOn(adminUsers, "getAdminUser").mockResolvedValue(blockedUser);
    const reactivate = vi.spyOn(adminUsers, "reactivateAdminUser").mockResolvedValue({
      id: user.id, previousStatus: "BLOCKED", accountStatus: "ACTIVE", changed: true,
    });
    renderPage();

    expect(await screen.findByRole("heading", { level: 1, name: "Marta Garcia" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reactivate account" }));
    const dialog = screen.getByRole("dialog", { name: "Reactivate account?" });
    expect(dialog).toHaveTextContent("Current status: BLOCKED");
    expect(dialog).toHaveTextContent("Are you sure you want to reactivate this account?");
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirm reactivation" }));

    expect(await screen.findByText("Account reactivated.")).toBeInTheDocument();
    expect(reactivate).toHaveBeenCalledWith(user.id);
  });

  it("shows last-active-administrator conflicts without closing the confirmation", async () => {
    vi.spyOn(adminUsers, "getAdminUser").mockResolvedValue(user);
    vi.spyOn(adminUsers, "blockAdminUser").mockRejectedValue(
      new adminUsers.AdminApiError("Conflict", 409, "LAST_ACTIVE_ADMIN"),
    );
    renderPage();

    expect(await screen.findByRole("heading", { level: 1, name: "Marta Garcia" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Deactivate account" }));
    const dialog = screen.getByRole("dialog", { name: "Deactivate account?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirm deactivation" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("The last active administrator cannot be deactivated.");
    expect(screen.getByRole("dialog", { name: "Deactivate account?" })).toBeInTheDocument();
  });

  it("explains self-block conflicts returned by the backend", async () => {
    vi.spyOn(adminUsers, "getAdminUser").mockResolvedValue(user);
    vi.spyOn(adminUsers, "blockAdminUser").mockRejectedValue(
      new adminUsers.AdminApiError("Conflict", 409, "SELF_BLOCKING"),
    );
    renderPage();

    expect(await screen.findByRole("heading", { level: 1, name: "Marta Garcia" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Deactivate account" }));
    const dialog = screen.getByRole("dialog", { name: "Deactivate account?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirm deactivation" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("You cannot deactivate your own account.");
  });

  it("does not offer an administrator a button to block their own account", async () => {
    const administrator = { ...user, role: "ADMIN" as const };
    vi.spyOn(adminUsers, "getAdminUser").mockResolvedValue(administrator);
    renderPage(user.id);

    expect(await screen.findByRole("heading", { level: 1, name: "Marta Garcia" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Deactivate account" })).not.toBeInTheDocument();
  });
});
