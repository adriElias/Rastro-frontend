import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import {
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/auth/AuthProvider";
import { ACCESS_TOKEN_STORAGE_KEY, clearAccessToken } from "@/auth/authTokenStore";
import { useAuth } from "@/auth/useAuth";
import { apiClient } from "@/services/apiClient";

const TEST_TOKEN = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyIiwiZXhwIjo0MTAyNDQ0ODAwfQ.signature";

function AuthStateProbe() {
  const { hasAccessToken, role, sessionVersion, setAccessToken, logout } = useAuth();

  return (
    <div>
      <span data-testid="auth-state">
        {hasAccessToken ? "token-present" : "no-token"}
      </span>
      <span data-testid="session-version">{sessionVersion}</span>
      <span data-testid="auth-role">{role ?? "none"}</span>
      <button type="button" onClick={() => setAccessToken(TEST_TOKEN)}>
        Set test token
      </button>
      <button type="button" onClick={logout}>
        Log out
      </button>
    </div>
  );
}

function renderAuthState() {
  return render(
    <AuthProvider>
      <AuthStateProbe />
    </AuthProvider>,
  );
}

async function sendRequest(config: AxiosRequestConfig = {}) {
  let interceptedConfig: InternalAxiosRequestConfig | undefined;
  const adapter: AxiosAdapter = async (requestConfig) => {
    interceptedConfig = requestConfig;
    return {
      data: { ok: true },
      status: 200,
      statusText: "OK",
      headers: new AxiosHeaders(),
      config: requestConfig,
    };
  };

  await apiClient.request({
    url: "/v1/test",
    method: "get",
    ...config,
    adapter,
  });
  return interceptedConfig!;
}

afterEach(() => {
  cleanup();
  clearAccessToken();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("AuthProvider", () => {
  it("starts without a token when storage has no persisted session", () => {
    const { container } = renderAuthState();

    expect(within(container).getByTestId("auth-state")).toHaveTextContent(
      "no-token",
    );
    fireEvent.click(within(container).getByRole("button", { name: "Set test token" }));
    fireEvent.click(within(container).getByRole("button", { name: "Log out" }));
    expect(localStorage.getItem("rastro.accessToken")).toBeNull();
  });

  it("restores a persisted token before rendering authenticated state", () => {
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, TEST_TOKEN);

    const { container } = renderAuthState();

    expect(within(container).getByTestId("auth-state")).toHaveTextContent(
      "token-present",
    );
  });

  it("updates React authentication state when another tab logs out", () => {
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, TEST_TOKEN);
    const { container } = renderAuthState();

    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: ACCESS_TOKEN_STORAGE_KEY,
          newValue: null,
          storageArea: localStorage,
        }),
      );
    });

    expect(within(container).getByTestId("auth-state")).toHaveTextContent(
      "no-token",
    );
  });

  it("derives administrator role from the stored token and clears it on logout", () => {
    const adminToken = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhZG1pbiIsInJvbGUiOiJBRE1JTiIsImV4cCI6NDEwMjQ0NDgwMH0.signature";
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, adminToken);

    const { container } = renderAuthState();
    const content = within(container);
    expect(content.getByTestId("auth-role")).toHaveTextContent("ADMIN");
    fireEvent.click(content.getByRole("button", { name: "Log out" }));
    expect(content.getByTestId("auth-role")).toHaveTextContent("none");
  });

  it("sets and clears the in-memory token through the public context", () => {
    const { container } = renderAuthState();
    const content = within(container);

    fireEvent.click(content.getByRole("button", { name: "Set test token" }));
    expect(content.getByTestId("auth-state")).toHaveTextContent("token-present");

    fireEvent.click(content.getByRole("button", { name: "Log out" }));
    expect(content.getByTestId("auth-state")).toHaveTextContent("no-token");
  });

  it("advances an opaque session version when authentication changes", () => {
    const { container } = renderAuthState();
    const content = within(container);
    const initialVersion = Number(content.getByTestId("session-version").textContent);

    fireEvent.click(content.getByRole("button", { name: "Set test token" }));
    const authenticatedVersion = Number(content.getByTestId("session-version").textContent);
    expect(authenticatedVersion).toBeGreaterThan(initialVersion);

    fireEvent.click(content.getByRole("button", { name: "Log out" }));
    expect(Number(content.getByTestId("session-version").textContent)).toBeGreaterThan(authenticatedVersion);
  });

  it("injects Bearer authorization on same-origin API requests", async () => {
    const { container } = renderAuthState();
    fireEvent.click(within(container).getByRole("button", { name: "Set test token" }));

    const request = await sendRequest({ url: "/v1/reports" });
    expect(request.headers.get("Authorization")).toBe(`Bearer ${TEST_TOKEN}`);
  });

  it("never injects Bearer authorization on the login endpoint", async () => {
    const { container } = renderAuthState();
    fireEvent.click(within(container).getByRole("button", { name: "Set test token" }));

    const request = await sendRequest({
      url: "/v1/auth/login",
      method: "post",
      data: { email: "person@example.com", password: "secret" },
    });
    expect(request.headers.get("Authorization")).toBeUndefined();
  });

  it("never injects Bearer authorization on the register endpoint", async () => {
    const { container } = renderAuthState();
    fireEvent.click(within(container).getByRole("button", { name: "Set test token" }));

    const request = await sendRequest({
      url: "/v1/auth/register",
      method: "post",
      data: {
        name: "Example",
        lastName: "Person",
        email: "person@example.com",
        password: "Valid1",
      },
    });
    expect(request.headers.get("Authorization")).toBeUndefined();
  });

  it.each(["get", "put"])(
    "injects Bearer authorization on %s requests to the register path",
    async (method) => {
      const { container } = renderAuthState();
      fireEvent.click(
        within(container).getByRole("button", { name: "Set test token" }),
      );

      const request = await sendRequest({
        url: "/v1/auth/register",
        method,
      });
      expect(request.headers.get("Authorization")).toBe(`Bearer ${TEST_TOKEN}`);
    },
  );

  it("injects Bearer authorization on paths similar to register", async () => {
    const { container } = renderAuthState();
    fireEvent.click(within(container).getByRole("button", { name: "Set test token" }));

    const request = await sendRequest({
      url: "/v1/auth/register-extra",
      method: "post",
    });
    expect(request.headers.get("Authorization")).toBe(`Bearer ${TEST_TOKEN}`);
  });

  it("does not send the in-memory token to a different origin", async () => {
    const { container } = renderAuthState();
    fireEvent.click(within(container).getByRole("button", { name: "Set test token" }));

    const request = await sendRequest({
      baseURL: "https://external.example",
      url: "/v1/resource",
    });
    expect(request.headers.get("Authorization")).toBeUndefined();
  });

  it("stops injecting the Bearer token immediately after logout", async () => {
    const { container } = renderAuthState();
    const logout = within(container).getByRole("button", { name: "Log out" });
    fireEvent.click(within(container).getByRole("button", { name: "Set test token" }));

    let requestPromise!: ReturnType<typeof sendRequest>;
    act(() => {
      fireEvent.click(logout);
      requestPromise = sendRequest({ url: "/v1/reports" });
    });

    const request = await requestPromise;
    expect(request.headers.get("Authorization")).toBeUndefined();
    expect(within(container).getByTestId("auth-state")).toHaveTextContent(
      "no-token",
    );
  });

  it("does not register duplicate Axios interceptors when provider state changes", () => {
    const interceptorCount = apiClient.interceptors.request.handlers?.length ?? 0;
    const { container } = renderAuthState();
    const setToken = within(container).getByRole("button", { name: "Set test token" });

    fireEvent.click(setToken);
    fireEvent.click(setToken);

    expect(apiClient.interceptors.request.handlers?.length ?? 0).toBe(
      interceptorCount,
    );
  });
});
