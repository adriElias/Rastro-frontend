import { NavLink, Outlet } from "react-router";
import { Gauge, PawPrint, Users } from "lucide-react";
import { AccountMenu } from "@/components/layout/account-menu";
import { Logo } from "@/components/brand/logo";
import { SiteFooter } from "@/components/layout/site-footer";
import { card } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "@/components/layout/LanguageSelector";

const navigation = [
  { href: "/admin", key: "admin.dashboard", Icon: Gauge, end: true },
  { href: "/admin/users", key: "admin.users", Icon: Users, end: false },
];

export function AdminLayout() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-[1100] border-b border-border/70 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
          <Logo />
          <span className="hidden rounded-full bg-accent px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-accent-foreground sm:inline-flex">
            {t("admin.label")}
          </span>
          <div className="ml-auto flex items-center gap-4">
            <LanguageSelector />
            <AccountMenu />
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-5 sm:px-6 sm:py-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8 lg:px-8">
        <aside className={cn(card, "h-fit p-3 sm:p-4")}>
          <p className="px-3 pb-2 pt-1 text-xs font-extrabold uppercase tracking-widest text-primary">
            {t("admin.panel")}
          </p>
          <nav aria-label={t("admin.navigation")} className="grid gap-1">
            {navigation.map(({ href, key, Icon, end }) => (
              <NavLink
                key={href}
                to={href}
                end={end}
                className={({ isActive }) => cn(
                  "flex min-h-11 items-center gap-3 rounded-2xl px-3 py-2 text-sm font-bold transition-colors",
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {t(key)}
              </NavLink>
            ))}
          </nav>
          <div className="mt-3 rounded-2xl bg-muted/60 p-3" aria-label={t("admin.moderationComingSoon")}>
            <div className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
              <PawPrint className="size-4" aria-hidden="true" />
              {t("admin.moderation")}
            </div>
            <span className="ml-6 mt-1 inline-block text-xs font-semibold text-primary">{t("admin.comingSoon")}</span>
          </div>
        </aside>

        <main id="admin-main" className="min-w-0">
          <Outlet />
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}
