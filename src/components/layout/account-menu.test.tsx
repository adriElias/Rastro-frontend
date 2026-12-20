import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { AuthContext, type AuthContextValue } from "@/auth/AuthContext";
import { ACCESS_TOKEN_STORAGE_KEY } from "@/auth/authTokenStore";
import { AuthProvider } from "@/auth/AuthProvider";
import { AccountMenu } from "@/components/layout/account-menu";

function renderMenu(initiallyAuthenticated = false) {
  function Wrapper({ children }: { children: ReactNode }) {
    const [hasAccessToken, setHasAccessToken] = useState(initiallyAuthenticated);
    const value: AuthContextValue = {
      hasAccessToken,
      setAccessToken: () => true,
      logout: () => setHasAccessToken(false),
    };
    return (
      <MemoryRouter>
      <AuthContext.Provider value={value}>
        {children}
        <Location />
      </AuthContext.Provider>
      </MemoryRouter>
    );
  }
  return render(<Wrapper><AccountMenu /></Wrapper>);
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("AccountMenu", () => {
  it("shows login and registration actions to anonymous visitors", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account" }));

    expect(screen.getByRole("menuitem", { name: "Log in" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("menuitem", { name: "Create account" })).toHaveAttribute("href", "/register");
    expect(screen.queryByRole("menuitem", { name: "Log out" })).not.toBeInTheDocument();
  });

  it("shows profile and logout actions to authenticated users and clears session on logout", () => {
    renderMenu(true);
    fireEvent.click(screen.getByRole("button", { name: "Account" }));

    expect(screen.getByRole("menuitem", { name: "My profile" })).toHaveAttribute("href", "/profile");
    expect(screen.getByRole("menuitem", { name: "My reports" })).toHaveAttribute("href", "/my-reports");
    fireEvent.click(screen.getByRole("menuitem", { name: "Log out" }));

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Account" }));
    expect(screen.getByRole("menuitem", { name: "Log in" })).toBeInTheDocument();
  });

  it("closes after navigating from the account menu", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Log in" }));

    expect(screen.getByTestId("path")).toHaveTextContent("/login");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("clears the persisted token when logout is selected", () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyIiwiZXhwIjo0MTAyNDQ0ODAwfQ.signature";
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token);
    render(
      <MemoryRouter>
        <AuthProvider><AccountMenu /></AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Account" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Log out" }));

    expect(localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY)).toBeNull();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

function Location() {
  return <span data-testid="path">{useLocation().pathname}</span>;
}
