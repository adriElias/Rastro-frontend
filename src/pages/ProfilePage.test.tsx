import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthContextValue } from "@/auth/AuthContext";
import { apiClient } from "@/services/apiClient";
import { ProfilePage } from "@/pages/ProfilePage";

const profile = {
  name: "Example",
  lastName: "Person",
  email: "example@example.com",
  phoneNumber: "+34600111222",
};

function renderProfile() {
  const authValue: AuthContextValue = {
    hasAccessToken: true,
    setAccessToken: () => true,
    logout: () => undefined,
  };
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={authValue}>
        <ProfilePage />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ProfilePage", () => {
  it("shows a loading state while the profile request is pending", async () => {
    let resolveProfile!: (result: { data: typeof profile }) => void;
    vi.spyOn(apiClient, "get").mockImplementationOnce(() => new Promise((resolve) => {
      resolveProfile = resolve;
    }) as never);
    renderProfile();

    expect(screen.getByRole("status")).toHaveTextContent("Loading your profile");
    resolveProfile({ data: profile });
    expect(await screen.findByLabelText("Name")).toHaveValue("Example");
  });

  it("shows a load error and allows retrying", async () => {
    vi.spyOn(apiClient, "get")
      .mockRejectedValueOnce(new Error("Profile unavailable"))
      .mockResolvedValueOnce({ data: profile });
    renderProfile();

    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to complete the profile request.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Name")).toHaveValue("Example");
  });

  it("loads personal information and keeps email read-only", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
    renderProfile();

    expect(await screen.findByDisplayValue("Example")).toBeInTheDocument();
    expect(screen.getByLabelText("Last name")).toHaveValue("Person");
    expect(screen.getByLabelText("Email")).toHaveValue("example@example.com");
    expect(screen.getByLabelText("Email")).toHaveAttribute("readonly");
    expect(get).toHaveBeenCalledWith("/v1/users/me", expect.any(Object));
  });

  it("sends only editable fields and shows success after saving", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
    const patch = vi.spyOn(apiClient, "patch").mockResolvedValue({
      data: { ...profile, name: "Updated", phoneNumber: null },
    });
    renderProfile();

    const name = await screen.findByLabelText("Name");
    fireEvent.change(name, { target: { value: "Updated" } });
    fireEvent.change(screen.getByLabelText("Phone number (optional)"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await screen.findByRole("status");
    expect(patch).toHaveBeenCalledWith(
      "/v1/users/me",
      { name: "Updated", lastName: "Person", phoneNumber: null },
      expect.any(Object),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Profile updated successfully.");
  });

  it("shows server errors without discarding edited values", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
    vi.spyOn(apiClient, "patch").mockRejectedValue(new Error("Request failed"));
    renderProfile();

    const name = await screen.findByLabelText("Name");
    fireEvent.change(name, { target: { value: "Updated" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Updated");
  });

  it("shows a field validation error without sending the update", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
    const patch = vi.spyOn(apiClient, "patch");
    renderProfile();

    fireEvent.change(await screen.findByLabelText("Name"), {
      target: { value: "Al" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Name must contain between 3 and 10 characters.")).toBeInTheDocument();
    expect(patch).not.toHaveBeenCalled();
  });

  it("aborts a pending profile request and ignores its response after the auth session changes", async () => {
    let resolveFirst!: (result: { data: typeof profile }) => void;
    let resolveSecond!: (result: { data: typeof profile }) => void;
    let firstSignal: { aborted: boolean } | undefined;
    const firstRequest = new Promise<{ data: typeof profile }>((resolve) => {
      resolveFirst = resolve;
    });
    const secondRequest = new Promise<{ data: typeof profile }>((resolve) => {
      resolveSecond = resolve;
    });
    const get = vi.spyOn(apiClient, "get")
      .mockImplementationOnce((_url, config) => {
        firstSignal = config?.signal;
        return firstRequest as never;
      })
      .mockImplementationOnce(() => secondRequest as never);

    function SessionHarness() {
      const [, setSession] = useState(0);
      const value: AuthContextValue = {
        hasAccessToken: true,
        setAccessToken: () => true,
        logout: () => undefined,
      };
      return (
        <MemoryRouter>
          <AuthContext.Provider value={value}>
            <ProfilePage />
            <button type="button" onClick={() => setSession((current) => current + 1)}>Switch session</button>
          </AuthContext.Provider>
        </MemoryRouter>
      );
    }

    render(<SessionHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Switch session" }));
    expect(screen.queryByLabelText("Name")).not.toBeInTheDocument();
    resolveSecond({ data: { ...profile, name: "Second" } });
    expect(await screen.findByLabelText("Name")).toHaveValue("Second");
    expect(firstSignal?.aborted).toBe(true);

    resolveFirst({ data: profile });
    expect(get).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText("Name")).toHaveValue("Second");
  });

  it("aborts a pending update and does not apply its response to a new auth session", async () => {
    let resolvePatch!: (result: { data: typeof profile }) => void;
    let patchSignal: { aborted: boolean } | undefined;
    const get = vi.spyOn(apiClient, "get")
      .mockResolvedValueOnce({ data: profile } as never)
      .mockResolvedValueOnce({ data: { ...profile, name: "Second" } } as never);
    const pendingUpdate = new Promise<{ data: typeof profile }>((resolve) => {
      resolvePatch = resolve;
    });
    const patch = vi.spyOn(apiClient, "patch").mockImplementationOnce((_url, _payload, config) => {
      patchSignal = config?.signal;
      return pendingUpdate as never;
    });

    function SessionHarness() {
      const [, setSession] = useState(0);
      const value: AuthContextValue = {
        hasAccessToken: true,
        setAccessToken: () => true,
        logout: () => undefined,
      };
      return (
        <MemoryRouter>
          <AuthContext.Provider value={value}>
            <ProfilePage />
            <button type="button" onClick={() => setSession((current) => current + 1)}>Switch session</button>
          </AuthContext.Provider>
        </MemoryRouter>
      );
    }

    render(<SessionHarness />);
    fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "Older" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(patch).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Switch session" }));

    expect(await screen.findByLabelText("Name")).toHaveValue("Second");
    expect(patchSignal?.aborted).toBe(true);
    resolvePatch({ data: { ...profile, name: "Older" } });
    expect(screen.getByLabelText("Name")).toHaveValue("Second");
    expect(get).toHaveBeenCalledTimes(2);
  });
});
