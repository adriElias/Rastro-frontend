import { createElement, useMemo } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Bird, Cat, Dog, PawPrint } from "lucide-react";
import L, { type DivIcon } from "leaflet";
import { Link } from "react-router";
import { Marker, Popup } from "react-leaflet";
import { ReportPhoto } from "@/components/reports/ReportPhoto";
import type { CommunityMapReportGroup } from "@/components/community-map/geography";
import { useTranslation } from "react-i18next";
import { formatDate, formatNumber } from "@/lib/formatters";
import { i18n, type SupportedLanguage } from "@/i18n";

type CommunityMapAnimalType = CommunityMapReportGroup["reports"][number]["animalType"];
const ANIMAL_ICONS = { DOG: Dog, CAT: Cat, BIRD: Bird, OTHER: PawPrint } satisfies Record<CommunityMapAnimalType, typeof PawPrint>;

function staticIcon(icon: typeof PawPrint, size: number): string {
  return renderToStaticMarkup(createElement(icon, { size, strokeWidth: 2.4, "aria-hidden": true }));
}

function reportIcon(group: CommunityMapReportGroup): DivIcon {
  const types = new Set(group.reports.map((report) => report.type));
  const kindClass = types.size > 1 ? "mixed" : types.has("LOST") ? "lost" : "found";
  const icon = group.reports.length === 1 ? ANIMAL_ICONS[group.reports[0].animalType] : PawPrint;
  const count = group.reports.length > 1
    ? `<span class="rastro-report-pin__count">${group.reports.length}</span>`
    : "";
  return L.divIcon({
    className: `rastro-report-icon rastro-report-icon--${kindClass}`,
    html: `<span class="rastro-report-pin">${staticIcon(icon, 19)}${count}</span>`,
    iconSize: [40, 48],
    iconAnchor: [20, 45],
  });
}

function ReportSummary({ report }: { report: CommunityMapReportGroup["reports"][number] }) {
  const { t } = useTranslation("map");
  const locale = (i18n.resolvedLanguage ?? "en") as SupportedLanguage;
  const detailPath = report.type === "LOST" ? `/pets/${encodeURIComponent(report.id)}` : `/found/${encodeURIComponent(report.id)}`;
  const reportKind = report.type === "LOST" ? "lost" : "found";
  const statusLabel = t(`marker.${reportKind}`);
  const dateLabel = t(`marker.${reportKind}Date`);
  const age = report.approxAge !== null && report.ageUnit
    ? t(`marker.age.${report.ageUnit.toLowerCase()}`, {
      count: report.approxAge,
      formattedCount: formatNumber(report.approxAge, locale),
    })
    : null;

  return (
    <article className="rastro-community-map__summary">
      <div className="rastro-community-map__summary-photo">
        <ReportPhoto reportId={report.id} src={report.photoUrl} animalType={report.animalType}
          alt={report.title} className="size-full" />
      </div>
      <div className="rastro-community-map__summary-content">
        <span className={`rastro-community-map__report-type rastro-community-map__report-type--${report.type.toLowerCase()}`}>
          {statusLabel}
        </span>
        <h3 className="mt-1 line-clamp-2 text-sm font-extrabold text-foreground">{report.title}</h3>
        <p className="mt-1 text-xs text-muted-foreground">
           {t(`marker.animal.${report.animalType}`)}{age ? ` · ${age}` : ""}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{dateLabel}: {Number.isNaN(new Date(report.reportDate).getTime()) ? t("marker.dateUnavailable") : formatDate(report.reportDate, locale, { dateStyle: "medium" })}</p>
        <Link className="mt-2 inline-flex min-h-9 items-center rounded-full bg-accent px-3 text-xs font-extrabold text-accent-foreground outline-none focus-visible:ring-4 focus-visible:ring-ring/30"
          to={detailPath}>
          {t("marker.viewReport", { type: t(`marker.${reportKind}`) })}
        </Link>
      </div>
    </article>
  );
}

export function CommunityReportMarker({ group }: { group: CommunityMapReportGroup }) {
  const { t } = useTranslation("map");
  const locale = (i18n.resolvedLanguage ?? "en") as SupportedLanguage;
  const icon = useMemo(() => reportIcon(group), [group]);
  const statuses = Array.from(new Set(group.reports.map((report) => report.type === "LOST" ? "lost" : "found")));
  const types = statuses.map((status) => t(`marker.${status}`)).join(` ${t("marker.and")} `);
  const accessibleName = t("marker.accessible", {
    count: group.reports.length,
    formattedCount: formatNumber(group.reports.length, locale),
    types,
  });

  return (
    <Marker
      position={[group.latitude, group.longitude]}
      icon={icon}
      title={accessibleName}
      alt={accessibleName}
      keyboard
    >
      <Popup className="rastro-community-map__popup" minWidth={270} maxWidth={340}>
         <div className="rastro-community-map__popup-list" aria-label={t("marker.popupReports", { count: group.reports.length, formattedCount: formatNumber(group.reports.length, locale) })}>
           {group.reports.length > 1 ? (
             <p className="mb-2 text-xs font-bold text-muted-foreground">
               {t("marker.popupReports", { count: group.reports.length, formattedCount: formatNumber(group.reports.length, locale) })}
            </p>
          ) : null}
          {group.reports.map((report) => <ReportSummary key={report.id} report={report} />)}
        </div>
      </Popup>
    </Marker>
  );
}
