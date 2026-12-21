import { useState } from "react";
import { LogOut, UserRound } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "@/auth/useAuth";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

export function AccountMenu({ className, label }: { className?: string; label?: string }) {
  const { hasAccessToken, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [openFor, setOpenFor] = useState<string | null>(null);
  const menuKey = `${hasAccessToken}:${location.pathname}`;
  const open = openFor === menuKey;

  function handleLogout() {
    logout();
    setOpenFor(null);
    navigate("/", { replace: true });
  }

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        aria-label={t("account.button")}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpenFor(open ? null : menuKey)}
        className={cn("flex size-10 items-center justify-center rounded-full bg-secondary text-secondary-foreground ring-offset-2 ring-offset-background transition hover:ring-2 hover:ring-primary focus-visible:ring-2 focus-visible:ring-primary", label && "mx-auto size-8 bg-transparent text-muted-foreground")}
      >
        <UserRound className="size-5" aria-hidden="true" />
      </button>
      {label ? <span className="mt-1 block text-center text-[11px] font-bold text-muted-foreground">{label}</span> : null}
      {open ? (
        <div
          role="menu"
          aria-label={t("account.actions")}
          className={cn("absolute right-0 top-full z-[1200] mt-2 min-w-48 rounded-2xl border border-border bg-card p-2 shadow-lg", label && "bottom-full top-auto mb-2 mt-0")}
        >
          {hasAccessToken ? (
            <>
              <Link role="menuitem" to="/profile" onClick={() => setOpenFor(null)} className={itemClass}>
                {t("account.profile")}
              </Link>
              <Link role="menuitem" to="/my-reports" onClick={() => setOpenFor(null)} className={itemClass}>
                {t("account.reports")}
              </Link>
              <button role="menuitem" type="button" onClick={handleLogout} className={itemClass}>
                <LogOut className="size-4" aria-hidden="true" />{t("account.logout")}
              </button>
            </>
          ) : (
            <>
              <Link role="menuitem" to="/login" onClick={() => setOpenFor(null)} className={itemClass}>
                {t("account.login")}
              </Link>
              <Link role="menuitem" to="/register" onClick={() => setOpenFor(null)} className={itemClass}>
                {t("account.create")}
              </Link>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

const itemClass = "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-foreground hover:bg-muted focus-visible:bg-muted focus-visible:outline-none";
