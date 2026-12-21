import { Heart } from "lucide-react";
import { Link } from "react-router";
import { Logo } from "@/components/brand/logo";
import { useTranslation } from "react-i18next";

const groups = [
  {
    title: "footer.explore",
    links: [
      { href: "/lost", label: "footer.lostAnimals" },
      { href: "/found", label: "footer.foundAnimals" },
      { href: "/map", label: "footer.map" },
    ],
  },
  {
    title: "footer.act",
    links: [
      { href: "/report/lost", label: "footer.reportLost" },
      { href: "/report/found", label: "footer.reportFound" },
      { href: "/my-reports", label: "footer.reports" },
    ],
  },
  {
    title: "footer.account",
    links: [
      { href: "/login", label: "footer.login" },
      { href: "/register", label: "footer.createAccount" },
      { href: "/admin", label: "footer.admin" },
    ],
  },
];

export function SiteFooter() {
  const { t } = useTranslation();

  return (
    <footer className="border-t border-border bg-card pb-[calc(7rem_+_env(safe-area-inset-bottom))] lg:pb-0">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)] lg:px-8">
        <div className="flex flex-col gap-4">
          <Logo />
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            {t("footer.description")}
          </p>
        </div>
        {groups.map((group) => (
          <div key={group.title}>
            <h2 className="font-heading text-sm font-bold">{t(group.title)}</h2>
            <ul className="mt-4 flex flex-col gap-3">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    className="text-sm text-muted-foreground transition-colors hover:text-primary"
                  >
                    {t(link.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <p className="mx-auto flex max-w-7xl items-center gap-1.5 px-4 py-5 text-xs text-muted-foreground sm:px-6 lg:px-8">
          © 2026 RASTRO. {t("footer.madeWithPrefix")}{" "}
          <Heart
            className="size-3.5 fill-primary text-primary"
            aria-hidden="true"
          />{" "}
          {t("footer.madeWith")}
        </p>
      </div>
    </footer>
  );
}
