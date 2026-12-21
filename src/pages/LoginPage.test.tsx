import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/auth/AuthProvider";
import { clearAccessToken } from "@/auth/authTokenStore";
import { LoginPage } from "@/pages/LoginPage";
import { login, LoginApiError } from "@/services/auth/login";

const TEST_TOKEN =
  "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhZG1pbiIsInJvbGUiOiJBRE1JTiIsImV4cCI6NDEwMjQ0NDgwMH0.signature";

vi.mock("@/services/auth/login", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/auth/login")>();
  return { ...actual, login: vi.fn() };
});

const mockedLogin = vi.mocked(login);

function CurrentPath() {
  return <span data-testid="current-path">{useLocation().pathname}</span>;
}

function renderLogin(state?: unknown) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[{ pathname: "/login", state }]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/report/lost" element={<p>Lost report destination</p>} />
          <Route path="/report/found" element={<p>Found report destination</p>} />
          <Route path="/my-reports" element={<p>My Reports destination</p>} />
          <Route path="/profile" element={<p>Profile destination</p>} />
          <Route path="/admin" element={<p>Administration destination</p>} />
          <Route path="/" element={<p>Home destination</p>} />
        </Routes>
        <CurrentPath />
      </MemoryRouter>
    </AuthProvider>,
  );
}

function submitValidCredentials(container: HTMLElement) {
  const content = within(container);
  fireEvent.change(content.getByLabelText("Email"), {
    target: { value: "person@example.com" },
  });
  fireEvent.change(content.getByLabelText("Password"), {
    target: { value: "password" },
  });
  fireEvent.submit(container.querySelector("form")!);
}

afterEach(() => {
  cleanup();
  clearAccessToken();
  localStorage.clear();
});

beforeEach(() => {
  mockedLogin.mockReset();
});

describe("LoginPage return navigation", () => {
  it.each([
    [
      "/report/lost",
      "Log in to create a lost pet report. You'll continue where you left off after logging in.",
    ],
    [
      "/report/found",
      "Log in to create a found pet report. You'll continue where you left off after logging in.",
    ],
  ])("explains why login is required for %s", (returnTo, message) => {
    const { container } = renderLogin({ returnTo });
    const guidance = within(container).getByRole("complementary", {
      name: "Login required",
    });

    expect(guidance).toHaveTextContent(message);
  });

  it("returns to the selected reporting route after successful login", async () => {
    mockedLogin.mockResolvedValue({ accessToken: TEST_TOKEN });
    const { container } = renderLogin({ returnTo: "/report/found" });

    submitValidCredentials(container);

    expect(await within(container).findByText("Found report destination")).toBeInTheDocument();
    expect(within(container).getByTestId("current-path")).toHaveTextContent(
      "/report/found",
    );
  });

  it("redirects direct login to Home after successful authentication", async () => {
    mockedLogin.mockResolvedValue({ accessToken: TEST_TOKEN });
    const { container } = renderLogin();
    const content = within(container);

    expect(
      content.queryByRole("complementary", { name: "Login required" }),
    ).not.toBeInTheDocument();

    submitValidCredentials(container);

    expect(await content.findByText("Home destination")).toBeInTheDocument();
    expect(content.getByTestId("current-path")).toHaveTextContent("/");
  });

  it("allows Home as a safe return destination after successful login", async () => {
    mockedLogin.mockResolvedValue({ accessToken: TEST_TOKEN });
    const { container } = renderLogin({ returnTo: "/" });

    submitValidCredentials(container);

    expect(await within(container).findByText("Home destination")).toBeInTheDocument();
    expect(within(container).getByTestId("current-path")).toHaveTextContent("/");
  });

  it.each([
    ["/my-reports", "My Reports destination"],
    ["/profile", "Profile destination"],
  ])("returns to the safe protected destination %s after successful login", async (returnTo, destination) => {
    mockedLogin.mockResolvedValue({ accessToken: TEST_TOKEN });
    const { container } = renderLogin({ returnTo });

    submitValidCredentials(container);

    expect(await within(container).findByText(destination)).toBeInTheDocument();
    expect(within(container).getByTestId("current-path")).toHaveTextContent(returnTo);
  });

  it("returns an administrator to the requested administration route after login", async () => {
    mockedLogin.mockResolvedValue({ accessToken: TEST_TOKEN });
    const { container } = renderLogin({ returnTo: "/admin" });

    submitValidCredentials(container);

    expect(await within(container).findByText("Administration destination")).toBeInTheDocument();
    expect(within(container).getByTestId("current-path")).toHaveTextContent("/admin");
  });

  it.each([
    { returnTo: "https://external.example/report" },
    { returnTo: "//external.example/report" },
    { returnTo: "/dashboard" },
    { returnTo: 42 },
  ])("ignores an unsafe or unsupported return destination and uses Home", async (state) => {
    mockedLogin.mockResolvedValue({ accessToken: TEST_TOKEN });
    const { container } = renderLogin(state);
    const content = within(container);

    expect(
      content.queryByRole("complementary", { name: "Login required" }),
    ).not.toBeInTheDocument();

    submitValidCredentials(container);

    expect(await content.findByText("Home destination")).toBeInTheDocument();
    expect(content.getByTestId("current-path")).toHaveTextContent("/");
  });

  it("keeps the pending destination after a failed login", async () => {
    mockedLogin.mockRejectedValue(
      new LoginApiError("AUTHENTICATION_FAILED", "Authentication failed.", 401),
    );
    const { container } = renderLogin({ returnTo: "/report/lost" });
    const content = within(container);

    submitValidCredentials(container);

    expect(await content.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
    expect(content.getByTestId("current-path")).toHaveTextContent("/login");
  });
});
