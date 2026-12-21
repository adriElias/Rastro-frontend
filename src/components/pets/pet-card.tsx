import { CalendarDays, Clock, MapPin, ShieldCheck } from "lucide-react";
import { Link } from "react-router";
import { displayName, relativeTime, type Pet } from "@/lib/data";
import type { LostReport } from "@/services/lostReports";
import type { FoundReport } from "@/services/foundReports";
import type { MyReport } from "@/services/myReports";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/pets/status-badge";
import { ReportPhoto } from "@/components/reports/ReportPhoto";
import { LayeredPhoto } from "@/components/reports/LayeredPhoto";
import { useTranslation } from "react-i18next";
import { formatDate, formatNumber } from "@/lib/formatters";
import { i18n, type SupportedLanguage } from "@/i18n";

type PetCardProps = {
  className?: string;
  priority?: boolean;
  compact?: boolean;
} & ({ pet: Pet; report?: never } | { report: LostReport | FoundReport | MyReport; pet?: never });

export function PetCard({ pet, report, className, priority = false, compact = false }: PetCardProps) {
  const { t } = useTranslation("reports");
  const locale = (i18n.resolvedLanguage ?? "en") as SupportedLanguage;
  const image = report?.photoUrl || pet?.image || "/placeholder.svg";
  const animalType = report ? t(`animals.${report.animalType}`) : pet?.breed ?? "";
  const description = report?.description ?? pet?.title ?? "";
  const reportDate = report
    ? "type" in report ? report.type === "FOUND" ? report.foundAt : report.lostAt
      : "lostAt" in report ? report.lostAt : report.foundAt
    : pet?.date;
  const foundReport = report
    ? "type" in report ? report.type === "FOUND" ? report : null
      : "foundAt" in report ? report : null
    : null;
  const id = report?.id ?? pet?.id;
  const date = reportDate;
  const reportType = foundReport ? "found" : "lost";
  const reportTypeLabel = t(`status.${reportType}`);
  const formattedReportDate = date && !Number.isNaN(new Date(date).getTime())
    ? formatDate(date, locale)
    : t("card.dateUnavailable");
  return (
    <Link
      to={foundReport ? `/found/${id}` : `/pets/${id}`}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-[var(--shadow-soft)] outline-none transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)] focus-visible:ring-4 focus-visible:ring-ring/30",
        className,
      )}
    >
      <div
        className={cn(
          "relative overflow-hidden bg-muted",
          compact ? "aspect-[4/3]" : "aspect-[4/3.4]",
        )}
      >
        {report ? <ReportPhoto reportId={report.id} src={report.photoUrl} animalType={report.animalType} alt={t("card.reportImageAlt", { type: locale.startsWith("en") ? reportTypeLabel : reportTypeLabel.toLocaleLowerCase(locale), title: report.title })}
          presentation="cover"
          priority={priority}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
          className="transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" /> : <LayeredPhoto
          src={image} alt={`${displayName(pet!)}, ${pet!.breed}`} priority={priority}
        presentation="cover"
        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
        className="transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
        />}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <StatusBadge status={report ? reportType : pet!.status} pulse />
          {foundReport ? (
            <span className="rounded-full bg-card/95 px-2.5 py-1 text-xs font-bold text-foreground backdrop-blur">
              {foundReport.isSafekeeping ? t("card.inCare") : t("card.sighted")}
            </span>
          ) : null}
          {!report && pet!.safekeeping ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-1 text-xs font-bold text-success backdrop-blur">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              {t("card.safe")}
            </span>
          ) : null}
        </div>
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/30 to-transparent" />
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-1 text-xs font-bold backdrop-blur">
          <MapPin className="size-3.5 text-primary" aria-hidden="true" />
          {report
            ? t("card.searchRadius", { radius: formatNumber(report.searchRadiusKm, locale) })
            : `${formatNumber(pet!.distanceKm, locale, { maximumFractionDigits: 1 })} km`}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="truncate text-lg font-bold">{report ? report.title : pet!.name ?? t("card.unknownName")}</h3>
          <span className="shrink-0 text-xs font-semibold text-muted-foreground">
            {animalType}
          </span>
        </div>
        {!compact ? (
          <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-xs font-semibold text-muted-foreground">
          <span className="inline-flex items-center gap-1 truncate">
            {report ? <CalendarDays className="size-3.5" aria-hidden="true" /> : <MapPin className="size-3.5" aria-hidden="true" />}
            {report
              ? t(`card.${reportType}Date`, { date: formattedReportDate })
              : pet!.zone}
          </span>
          {!report ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden="true" />
              {relativeTime(pet!.date, locale)}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
