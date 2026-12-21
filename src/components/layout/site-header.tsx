/* eslint-disable react-refresh/only-export-components -- mainNav is exported as a shared navigation definition. */
import { Bell, Plus } from "lucide-react";
import { Link, NavLink } from "react-router";
import { Logo } from "@/components/brand/logo";
import { action } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { AccountMenu } from "@/components/layout/account-menu";
import { useAuth } from "@/auth/useAuth";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "@/components/layout/LanguageSelector";

export const mainNav = [
  { href: "/", key: "navigation.home" },
  { href: "/lost", key: "navigation.lost" },
  { href: "/found", key: "navigation.found" },
  { href: "/map", key: "navigation.map" },
  { href: "/my-reports", key: "navigation.myReports" },
];

export function SiteHeader() {
  const { role } = useAuth();
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 z-[1100] border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />
        <nav aria-label={t("navigation.main")} className="ml-6 hidden items-center gap-1 lg:flex">
          {mainNav.map(({ href, key }) => (
            <NavLink
              key={href}
              to={href}
              className={({ isActive }) =>
                cn(
                  "relative rounded-full px-4 py-2 text-sm font-bold transition-colors",
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )
              }
            >
              {t(key)}
            </NavLink>
          ))}
          {role === "ADMIN" ? (
            <NavLink
              to="/admin"
              className={({ isActive }) => cn(
                "relative rounded-full px-4 py-2 text-sm font-bold transition-colors",
                isActive
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {t("navigation.administration")}
            </NavLink>
          ) : null}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link
            to="/report"
            className={cn(action({ size: "sm" }), "hidden sm:inline-flex")}
          >
            <Plus aria-hidden="true" />
            {t("navigation.createReport")}
          </Link>
          <Link
            to="/dashboard#activity"
            className="relative flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted"
          >
            <Bell className="size-5" aria-hidden="true" />
            <span className="sr-only">{t("navigation.notificationsUnread", { count: 3 })}</span>
            <span className="absolute right-2 top-2 size-2.5 rounded-full border-2 border-background bg-primary" />
          </Link>
          <LanguageSelector />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
