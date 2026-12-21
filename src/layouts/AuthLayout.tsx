import { HeartHandshake } from "lucide-react";
import { Outlet } from "react-router";
import { Logo } from "@/components/brand/logo";
import { communityStats } from "@/lib/data";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "@/components/layout/LanguageSelector";
import { formatNumber } from "@/lib/formatters";
import { i18n, type SupportedLanguage } from "@/i18n";

export function AuthLayout() {
  const { t } = useTranslation();
  const locale = (i18n.resolvedLanguage ?? "en") as SupportedLanguage;

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <main className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-start justify-between gap-3">
          <Logo />
          <LanguageSelector />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <Outlet />
        </div>
      </main>
      <aside className="relative hidden overflow-hidden bg-secondary/30 lg:block">
        <img
          src="/images/auth.png"
          alt={t("auth.imageAlt")}
          loading="eager"
          fetchPriority="high"
          sizes="50vw"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute inset-x-10 bottom-10 text-white">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-1.5 text-sm font-bold backdrop-blur">
            <HeartHandshake className="size-4" aria-hidden="true" />
            {t("auth.communityStat", { count: formatNumber(communityStats.reunited, locale) })}
          </span>
          <p className="mt-4 max-w-md font-heading text-3xl font-extrabold leading-tight text-balance">
            {t("auth.testimonial")}
          </p>
          <p className="mt-2 font-semibold opacity-90">
            {t("auth.testimonialAuthor")}
          </p>
        </div>
      </aside>
    </div>
  );
}
