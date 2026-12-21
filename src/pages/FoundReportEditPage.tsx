import { type FormEvent, useEffect, useRef, useState } from "react";
import axios from "axios";
import { Link, useNavigate, useParams } from "react-router";
import { PageContainer } from "@/components/layout/page-parts";
import { FoundReportEditPhotoField } from "@/components/reports/FoundReportEditPhotoField";
import { FoundReportFields } from "@/components/reports/FoundReportFields";
import { ReportHeroImage } from "@/components/reports/ReportHeroImage";
import { useReportPhotoEdit } from "@/hooks/useReportPhotoEdit";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";
import { useAuth } from "@/auth/useAuth";
import { LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM, type AgeUnit, type AnimalType } from "@/components/reports/lostReportValidation";
import { formatLocalCalendarDate, validateFoundReportForm, type FoundReportFormField } from "@/components/reports/foundReportValidation";
import type { Coordinates } from "@/components/reports/locationValidation";
import { card, action } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { FoundReportUpdateError, getFoundReportForEdit, updateFoundReport } from "@/services/foundReports";
import { useTranslation } from "react-i18next";
import { formatDate } from "@/lib/formatters";
import type { SupportedLanguage } from "@/i18n";
import { reportSubmissionErrorKey, translateReportFieldErrors, translateReportMessage, type ReportSubmissionMessage } from "@/components/reports/reportTranslations";

type LoadState = "loading" | "ready" | "notFound" | "error";

function localDateTimeParts(value: string) {
  const date = new Date(value);
  return {
    date: formatLocalCalendarDate(date),
    time: `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`,
  };
}

export function FoundReportEditPage() {
  const { t, i18n } = useTranslation("reports");
  const locale = (i18n.resolvedLanguage ?? "en") as SupportedLanguage;
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const authSession = useAuth();
  const { imageSelection, photoAction, inputRef: photoInputRef, handleImageSelection,
    handleCandidateLoad, handleCandidateError, cancelImageReplacement, stagePhotoAction,
    reset: resetPhotoEdit } = useReportPhotoEdit();
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [loadRetry, setLoadRetry] = useState(0);
  const [submissionStatus, setSubmissionStatus] = useState<"idle" | "submitting" | "uncertain">("idle");
  const [submissionError, setSubmissionError] = useState<ReportSubmissionMessage | null>(null);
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
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(null);
  const [baseline, setBaseline] = useState<{ createdAt: string; foundAt: string; foundDate: string; foundTime: string;
    latitude: number; longitude: number; searchRadiusKm: number } | null>(null);
  const [validatedFields, setValidatedFields] = useState<Partial<Record<FoundReportFormField, true>>>({});
  const requestInFlightRef = useRef(false);
  const requestKey = `${id}:${loadRetry}:${authSession.hasAccessToken}`;
  useEffect(() => {
    const controller = new AbortController();
    getFoundReportForEdit(id, controller.signal).then((report) => {
      if (controller.signal.aborted) return;
      const dateParts = localDateTimeParts(report.foundAt);
      setAnimalType(report.animalType);
      setTitle(report.title);
      setDescription(report.description);
      setApproxAge(report.approxAge === null ? "" : String(report.approxAge));
      setAgeUnit(report.ageUnit ?? "");
      setFoundDate(dateParts.date);
      setFoundTime(dateParts.time);
      setLocation({ latitude: report.latitude, longitude: report.longitude });
      setSearchRadiusKm(report.searchRadiusKm);
      setIsSafekeeping(report.isSafekeeping);
      setOwnerContactAllowed(report.ownerContactAllowed);
      setExistingPhotoUrl(report.photoUrl);
      setBaseline({ createdAt: report.createdAt, foundAt: report.foundAt, foundDate: dateParts.date,
        foundTime: dateParts.time, latitude: report.latitude, longitude: report.longitude,
        searchRadiusKm: report.searchRadiusKm });
      resetPhotoEdit();
      setLoadState("ready");
      setLoadedKey(requestKey);
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      setLoadState(axios.isAxiosError(error) && error.response?.status === 404 ? "notFound" : "error");
      setLoadedKey(requestKey);
    });
    return () => controller.abort();
  }, [authSession.hasAccessToken, id, loadRetry, requestKey, resetPhotoEdit]);

  const radiusOptions = searchRadiusKm !== null && !LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM.includes(
    searchRadiusKm as (typeof LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM)[number],
  ) ? [...LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM, searchRadiusKm].sort((a, b) => a - b) : LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM;
  const validation = validateFoundReportForm({ animalType, title, description, approxAge, ageUnit,
    foundDate, foundTime, location, searchRadiusKm }, baseline ? new Date(baseline.createdAt) : new Date(),
  radiusOptions, 50, "The found date and time cannot be later than the report creation date.");
  const errors = validation.valid === false ? validation.errors : {};
  const visibleError = (field: FoundReportFormField) =>
    validatedFields[field] && errors[field] ? translateReportMessage(errors[field]!, t) : undefined;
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
    document.title = `${t("forms.found.editTitle")} · RASTRO`;
    return () => { document.title = previousTitle; };
  }, [t]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (requestInFlightRef.current || submissionStatus !== "idle" || !baseline) return;
    markValidated("animalType", "title", "description", "approxAge", "ageUnit", "foundDate", "foundTime", "location", "searchRadiusKm");
    if (imageSelection.candidate) {
      setSubmissionError({ key: "forms.errors.photoPending", fieldErrors: [] });
      return;
    }
    if (photoAction === "REPLACE" && !imageSelection.accepted) {
      setSubmissionError({ key: "forms.errors.replacementRequired", fieldErrors: [] });
      return;
    }
    if (!validation.valid) {
      setSubmissionError({ key: "forms.errors.reviewFields", fieldErrors: [] });
      return;
    }
    const unchangedDateTime = foundDate === baseline.foundDate && foundTime === baseline.foundTime;
    const unchangedCoordinates = location?.latitude === baseline.latitude && location.longitude === baseline.longitude;
    requestInFlightRef.current = true;
    setSubmissionError(null);
    setSubmissionStatus("submitting");
    try {
      await updateFoundReport(id, {
        title: validation.value.title,
        description: validation.value.description,
        animalType: validation.value.animalType,
        foundAt: unchangedDateTime ? baseline.foundAt : validation.value.foundAt,
        latitude: unchangedCoordinates ? baseline.latitude : validation.value.location.latitude,
        longitude: unchangedCoordinates ? baseline.longitude : validation.value.location.longitude,
        searchRadiusKm: validation.value.searchRadiusKm,
        approxAge: validation.value.approxAge ?? null,
        ageUnit: validation.value.ageUnit ?? null,
        isSafekeeping,
        ownerContactAllowed,
        photoAction,
      }, photoAction === "REPLACE" ? imageSelection.accepted?.file : undefined);
      navigate(`/found/${id}`, { replace: true, state: { reportUpdated: true } });
    } catch (error) {
      if (error instanceof FoundReportUpdateError && error.kind === "uncertain") {
        setSubmissionStatus("uncertain");
      } else setSubmissionStatus("idle");
      setSubmissionError({
        key: error instanceof FoundReportUpdateError
          ? reportSubmissionErrorKey(error.code, error.kind, "update", error.message)
          : "forms.errors.updateFailed",
        fieldErrors: error instanceof FoundReportUpdateError ? error.fieldErrors : [],
      });
    } finally {
      requestInFlightRef.current = false;
    }
  };

  const activeLoadState = loadedKey === requestKey ? loadState : "loading";
  if (activeLoadState === "loading") return <PageContainer className="max-w-3xl py-16"><p role="status">{t("forms.edit.loading")}</p></PageContainer>;
  if (activeLoadState !== "ready") {
    const unavailable = activeLoadState === "notFound";
    return <PageContainer className="max-w-3xl py-16"><section className={cn(card, "p-6")} role={unavailable ? "status" : "alert"}>
      <h1 className="text-2xl font-extrabold">{t(unavailable ? "forms.edit.unavailable" : "forms.edit.loadError")}</h1>
      <p className="mt-3 text-muted-foreground">{t(unavailable ? "forms.edit.notAvailable" : "forms.edit.connectionError")}</p>
      {!unavailable ? <button className={cn(action({ variant: "outline" }), "mt-5")} type="button" onClick={() => { setLoadedKey(null); setLoadRetry((value) => value + 1); }}>{t("forms.edit.tryAgain")}</button> : null}
      <Link className={cn(action({ variant: "outline" }), "mt-5")} to={`/found/${id}`}>{t("forms.edit.returnToReport")}</Link>
    </section></PageContainer>;
  }
  if (submissionStatus === "uncertain") return <PageContainer className="max-w-3xl py-16"><section className={cn(card, "p-6")} role="alert">
    <h1 className="text-2xl font-extrabold">{t("forms.edit.updateUncertain")}</h1><p className="mt-3 text-muted-foreground">{submissionError ? <>{t(submissionError.key)}{submissionError.fieldErrors.length ? ` ${translateReportFieldErrors(submissionError.fieldErrors, t)}` : ""}</> : t("forms.edit.verifyBeforeRetry")}</p>
    <button className={cn(action({ variant: "outline" }), "mt-5")} type="button" onClick={() => navigate(`/found/${id}`)}>{t("forms.edit.returnToReport")}</button>
  </section></PageContainer>;

  const busy = submissionStatus === "submitting";
  return (
    <PageContainer className="max-w-3xl pt-5 sm:pt-8 [--mobile-actions-offset:calc(5.5rem+env(safe-area-inset-bottom))]">
      <header className="mb-7">
        <Link to={`/found/${id}`} className="text-sm font-bold text-primary underline underline-offset-2">{t("forms.edit.cancelAndReturn")}</Link>
        <div className="mt-5 flex items-baseline justify-between gap-4">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary">{t("forms.found.eyebrow")}</p>
          <span className="text-xs font-semibold text-muted-foreground">{t("forms.found.reportLabel")}</span>
        </div>
        <h1 className="mt-2 text-4xl font-extrabold leading-tight sm:text-5xl">{t("forms.found.editTitle")}</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">{t("forms.found.editDescription")}</p>
        <p className="mt-2 text-xs text-muted-foreground">{t("forms.edit.foundDateConstraint", { date: formatDate(baseline!.createdAt, locale, { dateStyle: "short", timeStyle: "short" }) })}</p>
      </header>
      <ReportHeroImage src="/images/found-report-hero.jpeg"
        alt={t("forms.found.heroAlt")}
        status={t("forms.found.heroStatus")} captionTitle={t("forms.found.heroCaptionTitle")} captionDescription={t("forms.found.heroCaptionDescription")} />
      <form onSubmit={submit} noValidate aria-busy={busy} className="flex flex-col">
        {submissionError ? <p className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm font-semibold text-destructive" role="alert">{t(submissionError.key)}{submissionError.fieldErrors.length ? ` ${translateReportFieldErrors(submissionError.fieldErrors, t)}` : ""}</p> : null}
        <fieldset disabled={busy} className="contents">
          <FoundReportEditPhotoField reportId={id} photoUrl={existingPhotoUrl} photoEditor={{ imageSelection, photoAction,
            inputRef: photoInputRef, handleImageSelection, handleCandidateLoad, handleCandidateError,
            cancelImageReplacement, stagePhotoAction }} />
          <FoundReportFields
            animalType={animalType} onAnimalTypeChange={setAnimalType}
            title={title} onTitleChange={setTitle}
            description={description} onDescriptionChange={setDescription}
            approxAge={approxAge} onApproxAgeChange={setApproxAge}
            ageUnit={ageUnit} onAgeUnitChange={setAgeUnit}
            foundDate={foundDate} onFoundDateChange={setFoundDate}
            foundTime={foundTime} onFoundTimeChange={setFoundTime}
            location={location} searchRadiusKm={searchRadiusKm} onSearchRadiusChange={setSearchRadiusKm}
            isSafekeeping={isSafekeeping} onSafekeepingChange={setIsSafekeeping}
            ownerContactAllowed={ownerContactAllowed} onContactConsentChange={setOwnerContactAllowed}
            radiusOptions={radiusOptions} maxSearchRadiusKm={50} errorFor={visibleError} markValidated={markValidated}
            onLocationSelected={(next) => { currentLocation.cancelPendingRequest(); setLocation(next); markValidated("location"); }}
            currentLocation={{ isLoading: currentLocation.isLoading, error: currentLocation.error, onRequest: currentLocation.requestCurrentLocation }}
            dateHelpText={t("forms.common.foundDateEditHelp")} />
        </fieldset>
        <div role="group" aria-label={t("forms.common.reportActions")} className="sticky bottom-[var(--mobile-actions-offset)] z-20 w-full pb-5 pt-8 before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:bg-gradient-to-t before:from-background before:via-background/95 before:to-transparent before:content-[''] lg:bottom-0">
          <div className="mx-auto flex max-w-3xl gap-2">
            <button type="button" disabled={busy} onClick={() => navigate(`/found/${id}`)} className="h-13 rounded-full border border-border bg-card px-5 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-70">{t("forms.common.cancel")}</button>
            <button type="submit" disabled={busy || Boolean(imageSelection.candidate)} className="h-13 flex-1 rounded-full bg-primary text-base font-extrabold text-primary-foreground shadow-[var(--shadow-lift)] disabled:cursor-not-allowed disabled:opacity-70">{busy ? t("forms.common.saving") : t("forms.common.save")}</button>
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground">{t("forms.common.contactHidden")}</p>
        </div>
      </form>
    </PageContainer>
  );
}
