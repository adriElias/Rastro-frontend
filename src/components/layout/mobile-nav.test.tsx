import { fireEvent, render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { MobileNav } from "@/components/layout/mobile-nav";
import { AuthContext } from "@/auth/AuthContext";

function renderNav(path = "/", authenticated = false, role: "USER" | "ADMIN" | null = null) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthContext.Provider value={{ hasAccessToken: authenticated, role, setAccessToken: () => true, logout: () => undefined }}>
        <MobileNav />
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe("MobileNav", () => {
  it("uses a bottom-fixed mobile-only bar with safe-area padding", () => {
    const { container } = renderNav();
    const nav = within(container).getByRole("navigation", { name: "Mobile" });

    expect(nav).toHaveClass(
      "fixed",
      "inset-x-3",
      "bottom-3",
      "lg:hidden",
      "pb-[max(env(safe-area-inset-bottom),0.25rem)]",
    );
  });

  it("uses five equal columns and keeps the elevated Report control in the center", () => {
    const { container } = renderNav();
    const nav = within(container).getByRole("navigation", { name: "Mobile" });
    const list = nav.querySelector("ul");
    const items = within(nav).getAllByRole("listitem");

    expect(list).toHaveClass("grid", "grid-cols-5", "items-end");
    expect(items).toHaveLength(5);
    for (const item of items) {
      expect(item).toHaveClass("flex", "justify-center");
    }

    const report = within(nav).getByRole("link", { name: "Report" });
    expect(report).toHaveClass("-mt-6", "flex-col", "items-center", "gap-1");
    expect(report.firstElementChild).toHaveClass(
      "size-14",
      "rounded-2xl",
      "bg-primary",
      "text-primary-foreground",
    );

    for (const label of ["Home", "Browse", "Map"]) {
      expect(within(nav).getByRole("link", { name: label })).toHaveClass(
        "items-center",
        "gap-1",
        "py-2",
      );
    }
  });

  it("renders accessible mobile links and marks grouped routes active", () => {
    const { container } = renderNav("/found/123");

    const nav = within(container).getByRole("navigation", { name: "Mobile" });
    expect(within(nav).getByRole("link", { name: "Browse" })).toHaveAttribute(
      "href",
      "/lost",
    );
    expect(within(nav).getByRole("link", { name: "Browse" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(nav).getByRole("button", { name: "Account" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Report" })).toHaveAttribute(
      "href",
      "/report",
    );
  });

  it("links Home to the public root route", () => {
    const { container } = renderNav();

    const nav = within(container).getByRole("navigation", { name: "Mobile" });
    expect(within(nav).getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("keeps the map destination active on the public community map route", () => {
    const { container } = renderNav("/map");
    const nav = within(container).getByRole("navigation", { name: "Mobile" });

    expect(within(nav).getByRole("link", { name: "Map" })).toHaveAttribute("href", "/map");
    expect(within(nav).getByRole("link", { name: "Map" })).toHaveAttribute("aria-current", "page");
  });

  it("keeps the account menu available on my reports", () => {
    const { container } = renderNav("/my-reports", true);

    const nav = within(container).getByRole("navigation", { name: "Mobile" });
    expect(within(nav).getByRole("button", { name: "Account" })).toBeInTheDocument();
    fireEvent.click(within(nav).getByRole("button", { name: "Account" }));
    expect(within(nav).getByRole("menuitem", { name: "My reports" })).toHaveAttribute("href", "/my-reports");
  });

  it("shows the administration entry on mobile only for administrators", () => {
    const user = renderNav("/", true, "USER");
    const userNav = within(user.container).getByRole("navigation", { name: "Mobile" });
    expect(within(userNav).queryByRole("link", { name: "Administration" })).not.toBeInTheDocument();
    user.unmount();

    const administrator = renderNav("/", true, "ADMIN");
    const adminNav = within(administrator.container).getByRole("navigation", { name: "Mobile" });
    expect(within(adminNav).getByRole("link", { name: "Administration" })).toHaveAttribute("href", "/admin");
    expect(adminNav.querySelector("ul")).toHaveClass("grid-cols-6");
  });
});
