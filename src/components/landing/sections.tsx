import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Bell,
  Camera,
  HeartHandshake,
  MapPinned,
  Quote,
} from "lucide-react";
import { Link } from "react-router";
import { AnimatedCounter, Reveal } from "@/components/motion/reveal";
import { PetCard } from "@/components/pets/pet-card";
import {
  communityStats,
  getPet,
  successStories,
} from "@/lib/data";
import { action, card } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { listLostReports, type LostReport } from "@/services/lostReports";
import { listFoundReports, type FoundReport } from "@/services/foundReports";
import { useTranslation } from "react-i18next";
import { i18n, type SupportedLanguage } from "@/i18n";

function SectionHeading({
  eyebrow,
  title,
  description,
  action: cta,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
      <div className="max-w-2xl">
        <p className="text-sm font-extrabold uppercase tracking-widest text-primary">
          {eyebrow}
        </p>
        <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">{title}</h2>
        {description ? (
          <p className="mt-3 text-pretty text-lg text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {cta}
    </div>
  );
}

export function StatsBand() {
  const { t } = useTranslation("home");
  const locale = (i18n.resolvedLanguage ?? "en") as SupportedLanguage;
  const stats = [
    { key: "reunited", label: t("stats.reunited"), value: communityStats.reunited, tone: "text-success" },
    {
      key: "sightings",
      label: t("stats.sightings"),
      value: communityStats.sightingsThisWeek,
      tone: "text-info",
    },
    { key: "neighbours", label: t("stats.neighbours"), value: communityStats.members, tone: "text-foreground" },
  ];

  return (
    <section
      aria-label={t("stats.communityImpact")}
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
    >
      <div className={cn(card, "grid grid-cols-2 divide-border p-2 md:grid-cols-4 md:divide-x")}>
        {stats.map((stat, index) => (
          <Reveal
            key={stat.key}
            delay={index * 80}
            className="flex flex-col items-center gap-1 px-4 py-6 text-center"
          >
            <AnimatedCounter
              value={stat.value}
              locale={locale}
              className={cn(
                "font-heading text-3xl font-extrabold sm:text-4xl",
                stat.tone,
              )}
            />
            <span className="text-sm font-semibold text-muted-foreground">
              {stat.label}
            </span>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function RecentlyLost() {
  const { t } = useTranslation("home");
  return <RecentlyPublishedReports title={t("recent.lostTitle")} eyebrow={t("recent.lostEyebrow")}
    description={t("recent.lostDescription")} href="/lost"
    load={listLostReports} />;
}

export function RecentlyFound() {
  const { t } = useTranslation("home");
  return <RecentlyPublishedReports title={t("recent.foundTitle")} eyebrow={t("recent.foundEyebrow")}
    description={t("recent.foundDescription")} href="/found"
    load={listFoundReports} />;
}

function RecentlyPublishedReports({
  title, eyebrow, description, href, load,
}: {
  title: string;
  eyebrow: string;
  description: string;
  href: string;
  load: (page: number, size: number, signal?: AbortSignal) => Promise<{ content: Array<LostReport | FoundReport> }>;
}) {
  const { t } = useTranslation("home");
  const [recent, setRecent] = useState<Array<LostReport | FoundReport>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    load(0, 4, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setRecent(result.content);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      <SectionHeading
        eyebrow={eyebrow}
        title={title}
        description={description}
        action={
          <Link to={href} className={action({ variant: "outline" })}>
            {t("recent.seeAll")}
            <ArrowRight aria-hidden="true" />
          </Link>
        }
      />
      {loading ? <p className="mt-8 text-muted-foreground" role="status">{t("recent.loading")}</p> : null}
      {error ? <p className="mt-8 text-destructive" role="alert">{t("recent.error")}</p> : null}
      {!loading && !error && recent.length === 0 ? (
        <p className="mt-8 text-muted-foreground">{t("recent.empty")}</p>
      ) : null}
      {!loading && !error && recent.length > 0 ? (
        <div className="-mx-4 mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-6 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            {recent.map((report, index) => (
              <Reveal key={report.id} delay={index * 60} className="w-72 shrink-0 snap-start">
                <PetCard report={report} className="h-full" />
              </Reveal>
            ))}
        </div>
      ) : null}
    </section>
  );
}

const steps = [
  {
    key: "post",
    Icon: Camera,
    tone: "bg-primary/15 text-primary",
  },
  {
    key: "notify",
    Icon: Bell,
    tone: "bg-secondary/40 text-secondary-foreground",
  },
  {
    key: "sighting",
    Icon: MapPinned,
    tone: "bg-info/15 text-info",
  },
  {
    key: "reunite",
    Icon: HeartHandshake,
    tone: "bg-success/15 text-success",
  },
];

export function HowItWorks() {
  const { t } = useTranslation("home");
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="text-center">
        <p className="text-sm font-extrabold uppercase tracking-widest text-primary">
          {t("howItWorks.eyebrow")}
        </p>
        <h2 className="mx-auto mt-2 max-w-2xl text-3xl font-extrabold sm:text-4xl">
          {t("howItWorks.title")}
        </h2>
      </div>
      <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, index) => (
          <Reveal
            as="li"
            key={step.key}
            delay={index * 100}
            className={cn(
              card,
              "relative p-6 transition-transform hover:-translate-y-1",
            )}
          >
            <span className="absolute right-5 top-5 font-heading text-5xl font-extrabold text-muted">
              {index + 1}
            </span>
            <span
              className={cn(
                "flex size-14 items-center justify-center rounded-2xl",
                step.tone,
              )}
            >
              <step.Icon className="size-7" aria-hidden="true" />
            </span>
            <h3 className="mt-5 text-xl font-bold">{t(`howItWorks.${step.key}Title`)}</h3>
            <p className="mt-2 leading-relaxed text-muted-foreground">{t(`howItWorks.${step.key}Text`)}</p>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

export function SuccessStories() {
  const { t } = useTranslation("home");

  return (
    <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
      <SectionHeading eyebrow={t("stories.eyebrow")} title={t("stories.title")} />
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {successStories.map((story, index) => {
          const pet = getPet(story.petId);
          if (!pet) return null;

          return (
            <Reveal
              key={story.petId}
              delay={index * 100}
              className={cn(card, "flex flex-col overflow-hidden")}
            >
              <div className="relative aspect-[16/10]">
                <img
                  src={pet.image || "/placeholder.svg"}
                  alt={pet.name ?? pet.breed}
                  loading="lazy"
                  sizes="(min-width: 768px) 33vw, 100vw"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <span className="absolute left-3 top-3 rounded-full bg-success px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-white">
                  {t("stories.homeIn", { count: story.days })}
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-4 p-6">
                <Quote className="size-7 text-secondary" aria-hidden="true" />
                <blockquote className="flex-1 leading-relaxed">{t(`stories.${story.petId}`)}</blockquote>
                <p className="text-sm font-bold">
                  {story.author}{" "}
                  <span className="font-semibold text-muted-foreground">
                    · {t("stories.withPet", { name: pet.name })}
                  </span>
                </p>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

export function FinalCta() {
  const { t } = useTranslation("home");

  return (
    <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
      <Reveal className="relative overflow-hidden rounded-[2.5rem] bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12">
        <div
          aria-hidden="true"
          className="absolute -left-10 -top-10 size-48 rounded-full bg-secondary/50 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-16 -right-10 size-64 rounded-full bg-white/20 blur-2xl"
        />
        <div className="relative mx-auto max-w-2xl">
          <h2 className="text-3xl font-extrabold sm:text-5xl">
            {t("finalCta.title")}
          </h2>
          <p className="mt-4 text-lg opacity-90">
            {t("finalCta.description")}
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/register"
              className={cn(action({ size: "lg", variant: "secondary" }))}
            >
              {t("finalCta.join")}
            </Link>
            <Link
              to="/map"
              className={cn(
                action({ size: "lg", variant: "ghost" }),
                "text-primary-foreground hover:bg-white/15",
              )}
            >
              {t("finalCta.explore")}
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
