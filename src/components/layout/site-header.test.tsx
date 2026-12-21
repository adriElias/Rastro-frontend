import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { SiteHeader } from "@/components/layout/site-header";
import { AuthContext } from "@/auth/AuthContext";

function renderHeader(path: string, role: "USER" | "ADMIN" | null = null) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthContext.Provider value={{ hasAccessToken: role !== null, role, setAccessToken: () => true, logout: () => undefined }}>
        <SiteHeader />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe("SiteHeader", () => {
  it("renders brand, internal navigation, and report/profile actions", () => {
    renderHeader("/lost");

    expect(screen.getByRole("link", { name: "RASTRO home" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getByRole("link", { name: "Create report" })).toHaveAttribute(
      "href",
      "/report",
    );
    expect(within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "My Reports" })).toHaveAttribute("href", "/my-reports");
    expect(screen.getByRole("button", { name: "Account" })).toBeInTheDocument();
  });

  it("shows the administration entry only to administrators", () => {
    const user = renderHeader("/", "USER");
    expect(within(user.container).queryByRole("link", { name: "Administration" })).not.toBeInTheDocument();
    user.unmount();

    const administrator = renderHeader("/", "ADMIN");
    expect(within(administrator.container).getByRole("navigation", { name: "Main" }).querySelector('a[href="/admin"]'))
      .toHaveAttribute("href", "/admin");
  });

  it("marks the current route as active in the main navigation", () => {
    const { container } = renderHeader("/lost/details");

    const nav = within(container).getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Lost" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("keeps the community map link active on the public map route", () => {
    const { container } = renderHeader("/map");
    const nav = within(container).getByRole("navigation", { name: "Main" });

    expect(within(nav).getByRole("link", { name: "Map" })).toHaveAttribute("aria-current", "page");
  });

  it("links Home to the public root route", () => {
    const { container } = renderHeader("/");

    const nav = within(container).getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("keeps the sticky header free of the viewport-fixed mobile navigation", () => {
    const { container } = renderHeader("/dashboard");

    const mainNav = within(container).getByRole("navigation", { name: "Main" });
    expect(mainNav).toHaveClass("lg:flex");
    expect(
      within(container).queryByRole("navigation", { name: "Mobile" }),
    ).not.toBeInTheDocument();
  });
});
