import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { AuthContext, type AuthContextValue } from "@/auth/AuthContext";
import { ACCESS_TOKEN_STORAGE_KEY } from "@/auth/authTokenStore";
import { MobileNav } from "@/components/layout/mobile-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { AdminLayout } from "@/layouts/AdminLayout";
import { AuthLayout } from "@/layouts/AuthLayout";
import { LoginForm } from "@/components/auth/login-form";
import { RegisterForm } from "@/components/auth/register-form";
import { i18n } from "@/i18n";

const token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhZG1pbiIsInJvbGUiOiJBRE1JTiIsImV4cCI6NDEwMjQ0NDgwMH0.signature";

function CurrentPath() {
  return <output data-testid="current-path">{useLocation().pathname}</output>;
}

function renderChrome(path: string) {
  const authValue: AuthContextValue = {
    hasAccessToken: true,
    role: "ADMIN",
    setAccessToken: () => true,
    logout: () => undefined,
  };
  localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthContext.Provider value={authValue}>
        <SiteHeader />
        <MobileNav />
        <SiteFooter />
        <input aria-label="Draft pet name" defaultValue="Luna" />
        <CurrentPath />
        <output data-testid="auth-role">{authValue.role}</output>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage("en");
  localStorage.clear();
});

describe("shared navigation internationalization", () => {
  it("updates desktop and mobile navigation without changing route, session, or form input", async () => {
    const { container } = renderChrome("/my-reports");
    const desktop = within(container).getByRole("navigation", { name: "Main" });
    const mobile = within(container).getByRole("navigation", { name: "Mobile" });

    expect(desktop).toHaveClass("lg:flex");
    expect(mobile).toHaveClass("lg:hidden");
    expect(screen.getByRole("combobox", { name: "Select language" })).not.toHaveClass("hidden");
    fireEvent.change(screen.getByRole("combobox", { name: "Select language" }), {
      target: { value: "es" },
    });

    expect(within(desktop).getByRole("link", { name: "Mis reportes" })).toHaveAttribute("aria-current", "page");
    expect(within(mobile).getByRole("link", { name: "Explorar" })).toHaveAttribute("href", "/lost");
    expect(within(container).getByRole("navigation", { name: "Principal" })).toBeInTheDocument();
    expect(screen.getByLabelText("Draft pet name")).toHaveValue("Luna");
    expect(screen.getByTestId("current-path")).toHaveTextContent("/my-reports");
    expect(screen.getByTestId("auth-role")).toHaveTextContent("ADMIN");
    expect(localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY)).toBe(token);
    expect(within(screen.getByRole("contentinfo")).getByRole("heading", { name: "Explorar" })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Cuenta" })[0]);
    expect(screen.getByRole("menuitem", { name: "Mi perfil" })).toHaveAttribute("href", "/profile");
  });

  it("localizes administration navigation without changing its routes or permissions", () => {
    render(
      <MemoryRouter initialEntries={["/admin/users"]}>
        <AuthContext.Provider value={{ hasAccessToken: true, role: "ADMIN", setAccessToken: () => true, logout: () => undefined }}>
          <AdminLayout />
        </AuthContext.Provider>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Select language" }), {
      target: { value: "ca" },
    });

    expect(screen.getByRole("navigation", { name: "Administració" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Gestió d'usuaris" })).toHaveAttribute("href", "/admin/users");
  });
});

describe("shared authentication internationalization", () => {
  function renderAuthRoute(path: "/login" | "/register") {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <AuthContext.Provider value={{ hasAccessToken: false, role: null, setAccessToken: () => true, logout: () => undefined }}>
          <Routes>
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<LoginForm />} />
              <Route path="/register" element={<RegisterForm />} />
            </Route>
          </Routes>
          <CurrentPath />
        </AuthContext.Provider>
      </MemoryRouter>,
    );
  }

  it("localizes login and keeps the entered credentials and current route", () => {
    renderAuthRoute("/login");
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "person@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret1" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Select language" }), {
      target: { value: "es" },
    });

    expect(screen.getByRole("heading", { name: "Qué bueno verte de nuevo" })).toBeInTheDocument();
    expect(screen.getByLabelText("Correo electrónico")).toHaveValue("person@example.com");
    expect(screen.getByLabelText("Contraseña")).toHaveValue("secret1");
    fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "invalid" } });
    fireEvent.submit(screen.getByRole("button", { name: "Iniciar sesión" }).closest("form")!);
    expect(screen.getByRole("alert")).toHaveTextContent("Revisa el correo electrónico y la contraseña.");
    expect(screen.getByTestId("current-path")).toHaveTextContent("/login");
  });

  it("localizes registration and preserves all form values when the language changes", () => {
    renderAuthRoute("/register");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Lucia" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "lucia@example.com" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Select language" }), {
      target: { value: "ca" },
    });

    expect(screen.getByRole("heading", { name: "Converteix-te en el seu heroi" })).toBeInTheDocument();
    expect(screen.getByLabelText("Nom")).toHaveValue("Lucia");
    expect(screen.getByLabelText("Correu electrònic")).toHaveValue("lucia@example.com");
    fireEvent.submit(screen.getByRole("button", { name: "Crea un compte" }).closest("form")!);
    expect(screen.getByLabelText("Contrasenya")).toHaveAccessibleDescription("La contrasenya ha de tenir com a mínim 5 caràcters.");
    expect(screen.getByTestId("current-path")).toHaveTextContent("/register");
  });
});
