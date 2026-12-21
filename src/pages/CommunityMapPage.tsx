import { useState } from "react";
import { CommunityMap } from "@/components/community-map/CommunityMap";
import type { CommunityMapFilter } from "@/services/communityMap";
import { useTranslation } from "react-i18next";

const filters: Array<{ value: CommunityMapFilter; key: "filter.all" | "filter.lost" | "filter.found" }> = [
  { value: "ALL", key: "filter.all" },
  { value: "LOST", key: "filter.lost" },
  { value: "FOUND", key: "filter.found" },
];

export function CommunityMapPage() {
  const { t } = useTranslation("map");
  const [filter, setFilter] = useState<CommunityMapFilter>("ALL");

  return (
    <section className="flex h-[calc(100dvh-4rem)] flex-col pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-0" aria-labelledby="community-map-title">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border bg-background px-4 py-3 sm:px-6">
          <h1 id="community-map-title" className="text-xl font-extrabold sm:text-2xl">{t("title")}</h1>
        <div className="flex items-center gap-1 rounded-full border border-border bg-card p-1" role="group" aria-label={t("filter.label")}>
          {filters.map(({ value, key }) => (
            <button key={value} type="button" aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={`min-h-10 rounded-full px-4 text-sm font-extrabold outline-none transition-colors focus-visible:ring-4 focus-visible:ring-ring/30 ${filter === value ? "bg-primary text-primary-foreground shadow-[var(--shadow-soft)]" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}>
              {t(key)}
            </button>
          ))}
        </div>
      </header>
      <div className="min-h-0 flex-1 p-3 sm:p-4">
        <CommunityMap filter={filter} />
      </div>
    </section>
  );
}
