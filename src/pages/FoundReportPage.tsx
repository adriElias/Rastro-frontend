import { type FormEvent, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { PageContainer } from "@/components/layout/page-parts";
import { BackToReportTypesLink } from "@/components/reports/BackToReportTypesLink";
import { FoundReportFields } from "@/components/reports/FoundReportFields";
import { ReportPhotoField } from "@/components/reports/ReportPhotoField";
import { ReportHeroImage } from "@/components/reports/ReportHeroImage";
import { LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM, type AgeUnit, type AnimalType } from "@/components/reports/lostReportValidation";
import { type FoundReportFormField, validateFoundReportForm } from "@/components/reports/foundReportValidation";
import type { Coordinates } from "@/components/reports/locationValidation";
import { card } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";
import { createFoundReport, FoundReportCreationError } from "@/services/foundReports";
import { useTranslation } from "react-i18next";
import { reportSubmissionErrorKey, translateReportFieldErrors, type ReportSubmissionMessage } from "@/components/reports/reportTranslations";

export function FoundReportPage() {
  const { t } = useTranslation("reports");
  const navigate = useNavigate();
  const [animalType, setAnimalType] = useState<AnimalType>("DOG");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [approxAge, setApproxAge] = useState("");
  const [ageUnit, setAgeUnit] = useState<AgeUnit | "">("");
  const [foundDate, setFoundDate] = useState("");
  const [foundTime, setFoundTime] = useState("");
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [searchRadiusKm, setSearchRadiusKm] = useState<number | null>(null);
  const [isSafekeeping, setIsSafekeeping] = useState(false);
  const [ownerContactAllowed, setOwnerContactAllowed] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPending, setPhotoPending] = useState(false);
  const [validatedFields, setValidatedFields] = useState<Partial<Record<FoundReportFormField, true>>>({});
  const [submissionStatus, setSubmissionStatus] = useState<"idle" | "submitting" | "success" | "uncertain">("idle");
  const [submissionError, setSubmissionError] = useState<ReportSubmissionMessage | null>(null);
  const requestInFlightRef = useRef(false);

  const validation = validateFoundReportForm({ animalType, title, description, approxAge, ageUnit,
    foundDate, foundTime, location, searchRadiusKm }, new Date());
  const errors = validation.valid === true ? {} : validation.errors;
  const visibleError = (field: FoundReportFormField) => validatedFields[field] ? errors[field] : undefined;
  const markValidated = (...fields: FoundReportFormField[]) => setValidatedFields((current) => {
    const next = { ...current };
    for (const field of fields) next[field] = true;
    return next;
  });
  const currentLocation = useCurrentLocation((coordinates) => {
    setLocation(coordinates);
    markValidated("location");
  });

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${t("forms.found.createTitlePrefix")} ${t("forms.found.createTitle")} · RASTRO`;
    return () => { document.title = previousTitle; };
  }, [t]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (requestInFlightRef.current || submissionStatus !== "idle") return;
    markValidated("animalType", "title", "description", "approxAge", "ageUnit", "foundDate", "foundTime", "location", "searchRadiusKm");
    if (photoPending) {
      setSubmissionError({ key: "forms.errors.photoPending", fieldErrors: [] });
      return;
    }
    if (!validation.valid) {
      setSubmissionError({ key: "forms.errors.reviewFields", fieldErrors: [] });
      return;
    }
    requestInFlightRef.current = true;
    setSubmissionError(null);
    setSubmissionStatus("submitting");
    try {
      await createFoundReport({ ...validation.value, isSafekeeping, ownerContactAllowed }, photo ?? undefined);
      setPhoto(null);
      setSubmissionStatus("success");
    } catch (error) {
      if (error instanceof FoundReportCreationError && error.kind === "uncertain") {
        setPhoto(null);
        setSubmissionStatus("uncertain");
        setSubmissionError({ key: reportSubmissionErrorKey(error.code, error.kind, "create", error.message), fieldErrors: error.fieldErrors });
      } else {
        setSubmissionStatus("idle");
        setSubmissionError({
          key: error instanceof FoundReportCreationError
            ? reportSubmissionErrorKey(error.code, error.kind, "create", error.message)
            : "forms.errors.createFailed",
          fieldErrors: error instanceof FoundReportCreationError ? error.fieldErrors : [],
        });
      }
    } finally {
      requestInFlightRef.current = false;
    }
  };

  return (
    <PageContainer className="max-w-3xl pt-5 sm:pt-8 [--mobile-actions-offset:calc(5.5rem+env(safe-area-inset-bottom))]">
      <header className="mb-7">
        <BackToReportTypesLink />
        <div className="mt-5 flex items-baseline justify-between gap-4">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary">{t("forms.found.eyebrow")}</p>
          <span className="text-xs font-semibold text-muted-foreground">{t("forms.found.reportLabel")}</span>
        </div>
        <h1 className="mt-2 text-4xl font-extrabold leading-tight sm:text-5xl">{t("forms.found.createTitlePrefix")} <span className="relative text-primary">{t("forms.found.createTitle")}<span className="absolute -bottom-1 left-0 right-1 h-1 rounded-full bg-secondary" /></span></h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
          {t("forms.found.description")}
        </p>
      </header>

      {submissionStatus === "idle" || submissionStatus === "submitting" ? (
        <ReportHeroImage
          src="/images/found-report-hero.jpeg"
          alt={t("forms.found.heroAlt")}
          status={t("forms.found.heroStatus")}
          captionTitle={t("forms.found.heroCaptionTitle")}
          captionDescription={t("forms.found.heroCaptionDescription")}
        />
      ) : null}

      {submissionStatus === "success" ? (
        <section className={cn(card, "p-6 text-center sm:p-8")} role="status" aria-live="polite">
          <h2 className="text-2xl font-extrabold">{t("forms.found.successTitle")}</h2>
          <p className="mt-2 text-muted-foreground">{t("forms.found.successDescription")}</p>
          <button type="button" onClick={() => navigate("/report")} className="mt-5 rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground">{t("forms.found.returnToReports")}</button>
        </section>
      ) : submissionStatus === "uncertain" ? (
        <section className={cn(card, "p-6 text-center sm:p-8")} role="alert">
          <h2 className="text-2xl font-extrabold">{t("forms.found.creationUncertain")}</h2>
          <p className="mt-2 text-muted-foreground">{submissionError ? <>{t(submissionError.key)}{submissionError.fieldErrors.length ? ` ${translateReportFieldErrors(submissionError.fieldErrors, t)}` : ""}</> : ""}</p>
          <button type="button" onClick={() => navigate("/report")} className="mt-5 rounded-full border border-border px-6 py-3 font-bold">{t("forms.found.returnToReports")}</button>
        </section>
      ) : (
        <form onSubmit={handleSubmit} noValidate aria-busy={submissionStatus === "submitting"} className="flex flex-col">
          {submissionError ? <p className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm font-semibold text-destructive" role="alert">{t(submissionError.key)}{submissionError.fieldErrors.length ? ` ${translateReportFieldErrors(submissionError.fieldErrors, t)}` : ""}</p> : null}
          <fieldset disabled={submissionStatus === "submitting"} className="contents">
            <ReportPhotoField value={photo} onFileChange={setPhoto} onPendingChange={setPhotoPending} />

            <FoundReportFields
              animalType={animalType} onAnimalTypeChange={setAnimalType}
              title={title} onTitleChange={setTitle}
              description={description} onDescriptionChange={setDescription}
              approxAge={approxAge} onApproxAgeChange={setApproxAge}
              ageUnit={ageUnit} onAgeUnitChange={setAgeUnit}
              foundDate={foundDate} onFoundDateChange={setFoundDate}
              foundTime={foundTime} onFoundTimeChange={setFoundTime}
              location={location}
              searchRadiusKm={searchRadiusKm} onSearchRadiusChange={setSearchRadiusKm}
              isSafekeeping={isSafekeeping} onSafekeepingChange={setIsSafekeeping}
              ownerContactAllowed={ownerContactAllowed} onContactConsentChange={setOwnerContactAllowed}
              radiusOptions={LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM} maxSearchRadiusKm={20}
              errorFor={visibleError} markValidated={markValidated}
              onLocationSelected={(next) => { currentLocation.cancelPendingRequest(); setLocation(next); markValidated("location"); }}
              currentLocation={{ isLoading: currentLocation.isLoading, error: currentLocation.error, onRequest: currentLocation.requestCurrentLocation }}
            />
          </fieldset>
          <div role="group" aria-label={t("forms.common.reportActions")} className="sticky bottom-[var(--mobile-actions-offset)] z-20 w-full pb-5 pt-8 before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:bg-gradient-to-t before:from-background before:via-background/95 before:to-transparent before:content-[''] lg:bottom-0">
            <div className="mx-auto flex max-w-3xl gap-2">
              <button type="button" disabled={submissionStatus === "submitting"} onClick={() => navigate("/report")} className="h-13 rounded-full border border-border bg-card px-5 text-sm font-extrabold disabled:opacity-70">{t("forms.common.cancel")}</button>
              <button type="submit" disabled={submissionStatus !== "idle" || photoPending} className="h-13 flex-1 rounded-full bg-primary text-base font-extrabold text-primary-foreground shadow-[var(--shadow-lift)] disabled:cursor-not-allowed disabled:opacity-70">{submissionStatus === "submitting" ? t("forms.common.creating") : t("forms.common.create")}</button>
            </div>
            <p className="mt-2 text-center text-xs text-muted-foreground">{t("forms.common.contactPrivate")}</p>
          </div>
        </form>
      )}
    </PageContainer>
  );
}
