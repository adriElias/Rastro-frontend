import { type FormEvent, useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  Bird,
  CalendarDays,
  Camera,
  Cat,
  ChevronDown,
  Clock3,
  Dog,
  MapPin,
  PawPrint,
  Rabbit,
  Sparkles,
} from "lucide-react";
import { PageContainer } from "@/components/layout/page-parts";
import { LocationMapPicker } from "@/components/reports/LocationMapPicker";
import { ContactConsentField } from "@/components/reports/ContactConsentField";
import { BackToReportTypesLink } from "@/components/reports/BackToReportTypesLink";
import { ReportPhotoField } from "@/components/reports/ReportPhotoField";
import { LayeredPhoto } from "@/components/reports/LayeredPhoto";
import { CurrentLocationButton } from "@/components/reports/CurrentLocationButton";
import { ReportHeroImage } from "@/components/reports/ReportHeroImage";
import { SearchRadiusSelector } from "@/components/reports/SearchRadiusSelector";
import { useReportPhotoEdit } from "@/hooks/useReportPhotoEdit";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { card } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";
import { Link, useNavigate, useParams } from "react-router";
import { useAuth } from "@/auth/useAuth";
import type { AuthContextValue } from "@/auth/AuthContext";
import {
  type AnimalType,
  type AgeUnit,
  formatLocalCalendarDate,
  LOST_AT_AFTER_REPORT_CREATION_MESSAGE,
  LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM,
  type LostReportFormField,
  validateLostReportForm,
} from "@/components/reports/lostReportValidation";
import type { Coordinates } from "@/components/reports/locationValidation";
import {
  createLostReport,
  getLostReportForEdit,
  LostReportCreationError,
  LostReportUpdateError,
  updateLostReport,
} from "@/services/lostReports";
import { useTranslation } from "react-i18next";
import { formatDate } from "@/lib/formatters";
import type { SupportedLanguage } from "@/i18n";
import { reportSubmissionErrorKey, translateReportFieldErrors, translateReportMessage, type ReportSubmissionMessage } from "@/components/reports/reportTranslations";

const animalTypes = [
  { value: "DOG", key: "animals.DOG", Icon: Dog },
  { value: "CAT", key: "animals.CAT", Icon: Cat },
  { value: "BIRD", key: "animals.BIRD", Icon: Bird },
  { value: "OTHER", key: "animals.OTHER", Icon: Rabbit },
] as const;

export function LostReportPage({ mode = "create" }: { mode?: "create" | "edit" }) {
  const { t, i18n } = useTranslation("reports");
  const locale = (i18n.resolvedLanguage ?? "en") as SupportedLanguage;
  const navigate = useNavigate();
  const { id = "" } = useParams();
  const authSession = useAuth();
  const { hasAccessToken } = authSession;
  const isEdit = mode === "edit";
  const [selectedLocation, setSelectedLocation] = useState<Coordinates | null>(null);
  const [searchRadiusKm, setSearchRadiusKm] = useState<number | null>(null);
  const [animalType, setAnimalType] = useState<AnimalType>("DOG");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [approxAge, setApproxAge] = useState("");
  const [ageUnit, setAgeUnit] = useState<AgeUnit | "">("");
  const [lostDate, setLostDate] = useState("");
  const [lostTime, setLostTime] = useState("");
  const [ownerContactAllowed, setOwnerContactAllowed] = useState(false);
  const [creationPhoto, setCreationPhoto] = useState<File | null>(null);
  const [creationPhotoPending, setCreationPhotoPending] = useState(false);
  const {
    photoAction, imageSelection, inputRef: imageInputRef, handleImageSelection,
    handleCandidateLoad, handleCandidateError, cancelImageReplacement,
    stagePhotoAction: stageEditPhotoAction, reset: resetPhotoEdit,
  } = useReportPhotoEdit();
  const [validatedFields, setValidatedFields] = useState<Partial<Record<LostReportFormField, true>>>({});
  const requestInFlightRef = useRef(false);
  const [submissionStatus, setSubmissionStatus] = useState<"idle" | "submitting" | "success" | "uncertain">("idle");
  const [submissionError, setSubmissionError] = useState<ReportSubmissionMessage | null>(null);
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(null);
  const [editLoadResult, setEditLoadResult] = useState<{
    key: string;
    authSession: AuthContextValue;
    status: "ready" | "notFound" | "error";
  } | null>(null);
  const [editBaseline, setEditBaseline] = useState<{
    createdAt: string;
    lostAt: string;
    lostDate: string;
    lostTime: string;
    latitude: number;
    longitude: number;
    searchRadiusKm: number;
  } | null>(null);

  const originalSearchRadius = isEdit ? editBaseline?.searchRadiusKm : undefined;
  const searchRadiusOptions = originalSearchRadius !== undefined
    && !LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM.includes(originalSearchRadius as (typeof LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM)[number])
    ? [...LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM, originalSearchRadius].sort((left, right) => left - right)
    : LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM;

  const validationResult = validateLostReportForm(
    {
      animalType,
      title,
      description,
      approxAge,
      ageUnit,
      lostDate,
      lostTime,
      location: selectedLocation,
      searchRadiusKm,
    },
    isEdit && editBaseline ? new Date(editBaseline.createdAt) : new Date(),
    searchRadiusOptions,
    isEdit ? 50 : 20,
    isEdit ? LOST_AT_AFTER_REPORT_CREATION_MESSAGE : undefined,
  );
  const validationErrors: Partial<Record<LostReportFormField, string>> =
    validationResult.valid === false ? validationResult.errors : {};
  const getVisibleError = (field: LostReportFormField) =>
    validatedFields[field] && validationErrors[field] ? translateReportMessage(validationErrors[field]!, t) : undefined;
  const editRequestKey = `${id}:${hasAccessToken}`;

  useEffect(() => {
    if (!isEdit) return;
    const controller = new AbortController();
    getLostReportForEdit(id, controller.signal)
      .then((report) => {
        if (controller.signal.aborted) return;
        const lostDateTime = new Date(report.lostAt);
        const localDate = formatLocalCalendarDate(lostDateTime);
        const localTime = `${String(lostDateTime.getHours()).padStart(2, "0")}:${String(lostDateTime.getMinutes()).padStart(2, "0")}`;
        setTitle(report.title);
        setDescription(report.description);
        setAnimalType(report.animalType);
        setApproxAge(report.approxAge === null ? "" : String(report.approxAge));
        setAgeUnit(report.ageUnit ?? "");
        setLostDate(localDate);
        setLostTime(localTime);
        setSelectedLocation({ latitude: report.latitude, longitude: report.longitude });
        setSearchRadiusKm(report.searchRadiusKm);
        setOwnerContactAllowed(report.ownerContactAllowed);
        resetPhotoEdit();
        setExistingPhotoUrl(report.photoUrl);
        setEditBaseline({
          createdAt: report.createdAt,
          lostAt: report.lostAt,
          lostDate: localDate,
          lostTime: localTime,
          latitude: report.latitude,
          longitude: report.longitude,
          searchRadiusKm: report.searchRadiusKm,
        });
        setEditLoadResult({ key: editRequestKey, authSession, status: "ready" });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const status = axios.isAxiosError(error) && error.response?.status === 404
          ? "notFound"
          : "error";
        setEditLoadResult({ key: editRequestKey, authSession, status });
      });
    return () => controller.abort();
  }, [authSession, editRequestKey, id, isEdit, resetPhotoEdit]);
  const markValidated = (...fields: LostReportFormField[]) => {
    setValidatedFields((current) => {
      const next = { ...current };
      for (const field of fields) next[field] = true;
      return next;
    });
  };
  const currentLocation = useCurrentLocation((coordinates) => {
    setSelectedLocation(coordinates);
    markValidated("location");
  });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (requestInFlightRef.current || submissionStatus !== "idle") return;
    markValidated("animalType", "title", "description", "approxAge", "ageUnit", "lostDate", "lostTime", "location", "searchRadiusKm");
    if ((isEdit && imageSelection.candidate) || (!isEdit && creationPhotoPending)) {
      setSubmissionError({ key: "forms.errors.photoPending", fieldErrors: [] });
      return;
    }
    if (isEdit && photoAction === "REPLACE" && !imageSelection.accepted) {
      setSubmissionError({ key: "forms.errors.replacementRequired", fieldErrors: [] });
      return;
    }
    if (!validationResult.valid) {
      setSubmissionError({ key: "forms.errors.reviewFields", fieldErrors: [] });
      return;
    }

    requestInFlightRef.current = true;
    setSubmissionError(null);
    setSubmissionStatus("submitting");
    try {
      if (isEdit) {
        const baseline = editBaseline;
        const unchangedDateTime = baseline !== null
          && lostDate === baseline.lostDate
          && lostTime === baseline.lostTime;
        const unchangedCoordinates = baseline !== null
          && validationResult.value.location.latitude === baseline.latitude
          && validationResult.value.location.longitude === baseline.longitude;
        const unchangedRadius = baseline !== null
          && validationResult.value.searchRadiusKm === baseline.searchRadiusKm;
        await updateLostReport(id, {
          title: validationResult.value.title,
          description: validationResult.value.description,
          animalType: validationResult.value.animalType,
          lostAt: unchangedDateTime ? baseline.lostAt : validationResult.value.lostAt,
          latitude: unchangedCoordinates ? baseline.latitude : validationResult.value.location.latitude,
          longitude: unchangedCoordinates ? baseline.longitude : validationResult.value.location.longitude,
          searchRadiusKm: unchangedRadius ? baseline.searchRadiusKm : validationResult.value.searchRadiusKm,
          approxAge: validationResult.value.approxAge ?? null,
          ageUnit: validationResult.value.ageUnit ?? null,
          ownerContactAllowed,
          photoAction,
        }, photoAction === "REPLACE" ? imageSelection.accepted?.file : undefined);
        navigate(`/pets/${id}`, { replace: true, state: { reportUpdated: true } });
        return;
      }
      await createLostReport({ ...validationResult.value, ownerContactAllowed }, creationPhoto ?? undefined);
      setCreationPhoto(null);
      resetPhotoEdit();
      setSubmissionStatus("success");
    } catch (error) {
      if (isEdit) {
        setSubmissionStatus(error instanceof LostReportUpdateError && error.kind === "uncertain" ? "uncertain" : "idle");
        setSubmissionError({
          key: error instanceof LostReportUpdateError
            ? reportSubmissionErrorKey(error.code, error.kind, "update", error.message)
            : "forms.errors.updateFailed",
          fieldErrors: error instanceof LostReportUpdateError ? error.fieldErrors : [],
        });
      } else if (error instanceof LostReportCreationError && error.kind === "uncertain") {
        setCreationPhoto(null);
        resetPhotoEdit();
        setSubmissionStatus("uncertain");
        setSubmissionError({
          key: reportSubmissionErrorKey(error.code, error.kind, "create", error.message),
          fieldErrors: error.fieldErrors,
        });
      } else {
        setSubmissionStatus("idle");
        setSubmissionError({
          key: error instanceof LostReportCreationError
            ? reportSubmissionErrorKey(error.code, error.kind, "create", error.message)
            : "forms.errors.createFailed",
          fieldErrors: error instanceof LostReportCreationError ? error.fieldErrors : [],
        });
      }
    } finally {
      requestInFlightRef.current = false;
    }
  };

  const startNewReport = () => {
    setSelectedLocation(null);
    setSearchRadiusKm(null);
    setAnimalType("DOG");
    setTitle("");
    setDescription("");
    setApproxAge("");
    setAgeUnit("");
    setLostDate("");
    setLostTime("");
    setOwnerContactAllowed(false);
    setCreationPhoto(null);
    setCreationPhotoPending(false);
    setValidatedFields({});
    resetPhotoEdit();
    setSubmissionError(null);
    setSubmissionStatus("idle");
  };

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${t(isEdit ? "forms.lost.editTitle" : "forms.lost.createEyebrow")} · RASTRO`;
    return () => { document.title = previousTitle; };
  }, [isEdit, t]);

  if (isEdit && (editLoadResult?.key !== editRequestKey || editLoadResult.authSession !== authSession)) {
    return <PageContainer className="max-w-3xl py-16"><p role="status">{t("forms.edit.loading")}</p></PageContainer>;
  }
  if (isEdit && editLoadResult.status !== "ready") {
    const reportUnavailable = editLoadResult.status === "notFound";
    return (
      <PageContainer className="max-w-3xl py-16">
        <section className={cn(card, "p-6")} role={reportUnavailable ? "status" : "alert"}>
          <h1 className="text-2xl font-extrabold">{t(reportUnavailable ? "forms.edit.unavailable" : "forms.edit.loadError")}</h1>
          <p className="mt-3 text-muted-foreground">
            {reportUnavailable
              ? t("forms.edit.notAvailable")
              : t("forms.edit.connectionError")}
          </p>
          <Link className="mt-5 inline-flex font-bold text-primary underline" to={`/pets/${id}`}>{t("forms.edit.returnToReport")}</Link>
        </section>
      </PageContainer>
    );
  }

  const animalTypeError = getVisibleError("animalType");
  const titleError = getVisibleError("title");
  const descriptionError = getVisibleError("description");
  const approxAgeError = getVisibleError("approxAge");
  const ageUnitError = getVisibleError("ageUnit");
  const lostDateError = getVisibleError("lostDate");
  const lostTimeError = getVisibleError("lostTime");
  const locationError = getVisibleError("location");
  const searchRadiusError = getVisibleError("searchRadiusKm");

  return (
    <PageContainer
      className="max-w-3xl pt-5 sm:pt-8 [--mobile-actions-offset:calc(5.5rem+env(safe-area-inset-bottom))]"
    >
      {isEdit ? (
        <header className="mb-7">
          <Link to={`/pets/${id}`} className="text-sm font-bold text-primary underline underline-offset-2">{t("forms.lost.cancelAndReturn")}</Link>
          <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.14em] text-primary">{t("forms.lost.editEyebrow")}</p>
          <h1 className="mt-2 text-4xl font-extrabold leading-tight">{t("forms.lost.editTitle")}</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">{t("forms.lost.editDescription")}</p>
          {editBaseline ? <p className="mt-2 text-xs text-muted-foreground">{t("forms.edit.lostDateConstraint", { date: formatDate(editBaseline.createdAt, locale, { dateStyle: "short", timeStyle: "short" }) })}</p> : null}
        </header>
      ) : (
      <>
      <header className="mb-7">
        <BackToReportTypesLink />
        <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.14em] text-primary">
          {t("forms.lost.createEyebrow")}
        </p>
      </header>

      <section className="mb-5">
        <h1 className="max-w-xl text-4xl font-extrabold leading-[1.05] sm:text-5xl">
          {t("forms.lost.createLead")} <span className="relative text-primary">{t("forms.lost.createHighlight")}<span className="absolute -bottom-1 left-0 right-1 h-1 rounded-full bg-secondary" /></span>.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          {t("forms.lost.createDescription")}
        </p>
      </section>

      </>
      )}

      <ReportHeroImage
        src="/images/lost-report-hero.png"
        alt={t("forms.lost.heroAlt")}
        status={t("forms.lost.heroStatus")}
        captionTitle={t("forms.lost.heroCaptionTitle")}
        captionDescription={t("forms.lost.heroCaptionDescription")}
      />

      {submissionStatus === "success" ? (
        <section className={cn(card, "mt-5 p-6 text-center sm:p-8")} role="status" aria-live="polite">
          <h2 className="text-2xl font-extrabold">{t("forms.lost.successTitle")}</h2>
          <p className="mt-2 text-muted-foreground">{t("forms.lost.successDescription")}</p>
          <button type="button" onClick={startNewReport} className="mt-5 rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground">
            {t("forms.lost.createAnother")}
          </button>
          <button type="button" onClick={() => navigate("/report")} className="ml-2 mt-5 rounded-full border border-border px-6 py-3 font-bold">
            {t("forms.lost.returnToReports")}
          </button>
        </section>
      ) : submissionStatus === "uncertain" ? (
        <section className={cn(card, "mt-5 p-6 text-center sm:p-8")} role="alert">
          <h2 className="text-2xl font-extrabold">{t(isEdit ? "forms.lost.updateUncertain" : "forms.lost.creationUncertain")}</h2>
          <p className="mt-2 text-muted-foreground">{submissionError ? <>{t(submissionError.key)}{submissionError.fieldErrors.length ? ` ${translateReportFieldErrors(submissionError.fieldErrors, t)}` : ""}</> : ""}</p>
          <button type="button" onClick={() => navigate(isEdit ? `/pets/${id}` : "/report")} className="mt-5 rounded-full border border-border px-6 py-3 font-bold">
            {isEdit ? t("forms.lost.returnToReport") : t("forms.lost.returnToReports")}
          </button>
        </section>
      ) : (
      <form onSubmit={handleSubmit} noValidate aria-busy={submissionStatus === "submitting"} className="flex flex-col">
      {submissionError ? <p className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm font-semibold text-destructive" role="alert">{t(submissionError.key)}{submissionError.fieldErrors.length ? ` ${translateReportFieldErrors(submissionError.fieldErrors, t)}` : ""}</p> : null}
      <fieldset disabled={submissionStatus === "submitting"} className="contents">
      <section className={isEdit ? cn(card, "mt-5 p-5 sm:p-7") : "contents"} aria-labelledby="photos-title">
        {isEdit ? (
          <>
            <CardHeading Icon={Camera} title={t("forms.lost.photoTitle")} subtitle={t("forms.lost.photoSubtitle")} optionalLabel={t("forms.common.optional")} />
            {existingPhotoUrl || imageSelection.accepted || imageSelection.candidate ? (
              <div className="relative mt-5 h-56 w-full overflow-hidden rounded-2xl bg-card">
                {existingPhotoUrl && photoAction !== "REPLACE" ? (
                  <LayeredPhoto
                    key={`${id}:${existingPhotoUrl}`}
                    resetKey={id ?? "lost-report"}
                    src={existingPhotoUrl}
                    alt={t("forms.lost.existingPhotoAlt")}
                    className={cn(photoAction === "REMOVE" && "opacity-35")}
                    backgroundClassName={photoAction === "REMOVE" ? "opacity-35" : undefined}
                  />
                ) : null}
                {photoAction === "REPLACE" && imageSelection.accepted ? (
                  <LayeredPhoto
                    key={imageSelection.accepted.id}
                    resetKey={id ?? "lost-report"}
                    src={imageSelection.accepted.objectUrl}
                    alt={t("forms.photo.selectedReplacement", { name: imageSelection.accepted.file.name })}
                  />
                ) : null}
                {imageSelection.candidate ? (
                  <img
                    src={imageSelection.candidate.objectUrl}
                    alt=""
                    aria-hidden="true"
                    onLoad={() => handleCandidateLoad(imageSelection.candidate!)}
                    onError={() => handleCandidateError(imageSelection.candidate!)}
                    className="opacity-0"
                  />
                ) : null}
                {photoAction === "REMOVE" ? (
                  <span className="absolute inset-x-3 bottom-3 rounded-xl bg-card/95 p-2 text-center text-sm font-bold">{t("forms.lost.removeOnSave")}</span>
                ) : null}
              </div>
            ) : (
              <p className="mt-5 rounded-2xl bg-accent p-5 text-sm text-muted-foreground">{t("forms.lost.noPhoto")}</p>
            )}
            <input
              ref={imageInputRef}
              id="lost-report-photo"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              aria-label={existingPhotoUrl ? t("forms.lost.chooseReplacement") : t("forms.lost.addPhoto")}
              aria-invalid={imageSelection.feedback ? true : undefined}
              onChange={handleImageSelection}
              className="peer sr-only"
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <label htmlFor="lost-report-photo" className="cursor-pointer rounded-full border border-border bg-card px-4 py-2 text-sm font-bold text-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
                {existingPhotoUrl ? t("forms.lost.chooseReplacement") : t("forms.lost.addPhoto")}
              </label>
              {imageSelection.candidate ? (
                <button type="button" onClick={cancelImageReplacement} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">{t("forms.photo.cancelReplacement")}</button>
              ) : null}
              {existingPhotoUrl && photoAction !== "REMOVE" ? (
                <button type="button" onClick={() => stageEditPhotoAction("REMOVE")} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">{t("forms.lost.removePhoto")}</button>
              ) : null}
              {existingPhotoUrl && photoAction === "REMOVE" ? (
                <button type="button" onClick={() => stageEditPhotoAction("KEEP")} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">{t("forms.lost.keepPhoto")}</button>
              ) : null}
              {photoAction === "REPLACE" ? (
                <button type="button" onClick={() => stageEditPhotoAction("KEEP")} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">
                  {existingPhotoUrl ? t("forms.lost.useOriginal") : t("forms.lost.removeSelected")}
                </button>
              ) : null}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t("forms.photo.help")}.</p>
            {imageSelection.feedback ? <p role="alert" className="mt-3 text-sm font-semibold text-destructive">{translateReportMessage(imageSelection.feedback, t)}</p> : null}
          </>
        ) : (
          <ReportPhotoField value={creationPhoto} onFileChange={setCreationPhoto} onPendingChange={setCreationPhotoPending} />
        )}
      </section>

      <section className={cn(card, "mt-4 p-5 sm:p-7")} aria-labelledby="details-title">
        <CardHeading Icon={PawPrint} title={t("forms.lost.detailsTitle")} subtitle={t("forms.lost.detailsSubtitle")} tint="yellow" />
        <fieldset
          className="mt-6"
          aria-invalid={animalTypeError ? true : undefined}
          aria-describedby={animalTypeError ? "animal-type-error" : undefined}
        >
          <legend className="mb-2 text-sm font-bold">{t("forms.common.animalType")}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {animalTypes.map(({ value, key, Icon }) => (
              <label key={value} className="group cursor-pointer">
                <input
                  className="peer sr-only"
                  type="radio"
                  name="animalType"
                  value={value}
                  checked={animalType === value}
                  required
                  aria-invalid={animalTypeError ? true : undefined}
                  aria-describedby={animalTypeError ? "animal-type-error" : undefined}
                  onChange={() => setAnimalType(value)}
                  onBlur={() => markValidated("animalType")}
                />
                <span className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-2 py-3 text-sm font-bold transition peer-checked:border-primary peer-checked:bg-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
                  <span className="flex size-10 items-center justify-center rounded-full bg-accent text-muted-foreground transition group-has-[:checked]:bg-primary group-has-[:checked]:text-primary-foreground">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  {t(key)}
                </span>
              </label>
            ))}
          </div>
          {animalTypeError ? (
            <p id="animal-type-error" className="mt-2 text-sm font-semibold text-destructive">
              {animalTypeError}
            </p>
          ) : null}
        </fieldset>

        <div className="mt-5">
          <Label htmlFor="report-title" className="text-sm font-bold">{t("forms.common.reportTitle")}</Label>
          <Input
            id="report-title"
            name="title"
            value={title}
            required
            aria-invalid={titleError ? true : undefined}
            aria-describedby={titleError ? "title-hint title-error" : "title-hint"}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={() => markValidated("title")}
            className="mt-2 h-13 rounded-full border-border px-5"
            placeholder={t("forms.lost.titlePlaceholder")}
          />
          <div id="title-hint" className="mt-2 flex justify-between px-1 text-xs text-muted-foreground">
            <span>{t("forms.lost.titleHint")}</span>
            <span>{title.trim().length}/150</span>
          </div>
          {titleError ? <p id="title-error" className="mt-2 text-sm font-semibold text-destructive">{titleError}</p> : null}
        </div>

        <div className="mt-5">
          <Label htmlFor="approx-age" className="text-sm font-bold">{t("forms.common.ageOptional")} <span className="font-normal text-muted-foreground">{t("forms.common.optional")}</span></Label>
          <p id="age-help" className="mt-1 text-xs text-muted-foreground">
            {t("forms.common.ageHelp")}
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div>
              <Input
                id="approx-age"
                name="approxAge"
                type="text"
                inputMode="numeric"
                value={approxAge}
                aria-invalid={approxAgeError ? true : undefined}
                aria-describedby={approxAgeError ? "age-help age-error" : "age-help"}
                onChange={(event) => setApproxAge(event.target.value)}
                onBlur={() => markValidated("approxAge", "ageUnit")}
                className="h-13 rounded-full border-border px-5"
                placeholder={t("forms.common.agePlaceholder")}
              />
              {approxAgeError ? <p id="age-error" className="mt-2 text-sm font-semibold text-destructive">{approxAgeError}</p> : null}
            </div>
            <div>
              <Label htmlFor="age-unit" className="sr-only">{t("forms.common.ageUnit")}</Label>
              <div className="relative">
                <select
                  id="age-unit"
                  name="ageUnit"
                  value={ageUnit}
                  aria-invalid={ageUnitError ? true : undefined}
                  aria-describedby={ageUnitError ? "age-help age-unit-error" : "age-help"}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value === "" || value === "MONTHS" || value === "YEARS") {
                      setAgeUnit(value);
                      if (approxAge.trim() !== "") markValidated("approxAge", "ageUnit");
                    }
                  }}
                  onBlur={() => markValidated("approxAge", "ageUnit")}
                  className="h-13 w-full appearance-none rounded-full border border-border bg-card px-5 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-ring/15 aria-[invalid=true]:border-destructive"
                >
                  <option value="">{t("forms.common.selectUnit")}</option>
                  <option value="MONTHS">{t("forms.common.months")}</option>
                  <option value="YEARS">{t("forms.common.years")}</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              </div>
              {ageUnitError ? <p id="age-unit-error" className="mt-2 text-sm font-semibold text-destructive">{ageUnitError}</p> : null}
            </div>
          </div>
        </div>

        <div className="mt-5">
          <Label htmlFor="description" className="text-sm font-bold">{t("forms.common.description")}</Label>
          <textarea
            id="description"
            name="description"
            value={description}
            required
            aria-invalid={descriptionError ? true : undefined}
            aria-describedby={descriptionError ? "description-hint description-error" : "description-hint"}
            onChange={(event) => setDescription(event.target.value)}
            onBlur={() => markValidated("description")}
            className="mt-2 min-h-32 w-full resize-y rounded-3xl border border-border bg-card px-5 py-4 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-ring/15 aria-[invalid=true]:border-destructive"
            placeholder={t("forms.lost.descriptionPlaceholder")}
          />
          <div id="description-hint" className="mt-2 flex justify-between px-1 text-xs text-muted-foreground">
            <span>{t("forms.lost.descriptionHint")}</span>
            <span>{description.length} characters</span>
          </div>
          {descriptionError ? <p id="description-error" className="mt-2 text-sm font-semibold text-destructive">{descriptionError}</p> : null}
        </div>

        <aside className="mt-5 flex gap-3 rounded-3xl bg-success/10 p-4" aria-label={t("forms.lost.communityTipLabel")}>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-success"><Sparkles className="size-4" aria-hidden="true" /></span>
          <p className="text-sm leading-relaxed text-muted-foreground"><strong className="block font-heading text-foreground">{t("forms.lost.communityTipTitle")}</strong>{t("forms.lost.communityTipText")}</p>
        </aside>
      </section>

      <section className={cn(card, "mt-4 p-5 sm:p-7")} aria-labelledby="when-title">
        <CardHeading Icon={MapPin} title={t("forms.lost.whenTitle")} subtitle={t("forms.lost.whenSubtitle")} tint="blue" />
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="lost-date" className="text-sm font-bold">{t("forms.lost.dateLost")}</Label>
            <div className="relative mt-2">
              <CalendarDays className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="lost-date"
                name="lostDate"
                type="date"
                value={lostDate}
                required
                aria-invalid={lostDateError ? true : undefined}
                aria-describedby={lostDateError ? "lost-date-help lost-date-error" : "lost-date-help"}
                onChange={(event) => setLostDate(event.target.value)}
                onBlur={() => markValidated("lostDate", "lostTime")}
                className="h-13 rounded-full border-border pl-11"
              />
            </div>
            {lostDateError ? <p id="lost-date-error" className="mt-2 text-sm font-semibold text-destructive">{lostDateError}</p> : null}
          </div>
          <div>
            <Label htmlFor="lost-time" className="text-sm font-bold">{t("forms.lost.approxTime")}</Label>
            <div className="relative mt-2">
              <Clock3 className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="lost-time"
                name="lostTime"
                type="time"
                value={lostTime}
                required
                aria-invalid={lostTimeError ? true : undefined}
                aria-describedby={lostTimeError ? "lost-date-help lost-time-error" : "lost-date-help"}
                onChange={(event) => setLostTime(event.target.value)}
                onBlur={() => markValidated("lostDate", "lostTime")}
                className="h-13 rounded-full border-border pl-11"
              />
            </div>
            {lostTimeError ? <p id="lost-time-error" className="mt-2 text-sm font-semibold text-destructive">{lostTimeError}</p> : null}
          </div>
        </div>
        <p id="lost-date-help" className="mt-2 text-xs text-muted-foreground">
          {t("forms.common.lostDateHelp")}
        </p>
        <fieldset
          className="mt-6"
          aria-invalid={locationError ? true : undefined}
          aria-describedby={locationError ? "location-help location-error" : "location-help"}
          onBlur={() => markValidated("location")}
        >
          <LocationMapPicker
            selectedLocation={selectedLocation}
            searchRadiusKm={searchRadiusKm}
            maxSearchRadiusKm={isEdit ? 50 : 20}
            onLocationChange={(location) => {
              currentLocation.cancelPendingRequest();
              setSelectedLocation(location);
              markValidated("location");
            }}
          />
          {!isEdit ? (
            <CurrentLocationButton
              isLoading={currentLocation.isLoading}
              error={currentLocation.error}
              onRequest={currentLocation.requestCurrentLocation}
            />
          ) : null}
          <p id="location-help" className="mt-2 text-xs text-muted-foreground">{t("forms.common.locationApproximate")}</p>
          {locationError ? <p id="location-error" className="mt-2 text-sm font-semibold text-destructive">{locationError}</p> : null}
        </fieldset>
        <SearchRadiusSelector
          selectedRadiusKm={searchRadiusKm}
          options={searchRadiusOptions}
          maximumRadiusKm={isEdit ? 50 : 20}
          error={searchRadiusError}
          onRadiusChange={setSearchRadiusKm}
          onBlur={() => markValidated("searchRadiusKm")}
        />
      </section>

      <ContactConsentField checked={ownerContactAllowed} onChange={setOwnerContactAllowed} />

      </fieldset>
      <div
        role="group"
        aria-label={t("forms.common.reportActions")}
        className="sticky bottom-[var(--mobile-actions-offset)] z-20 w-full pb-5 pt-8 before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:bg-gradient-to-t before:from-background before:via-background/95 before:to-transparent before:content-[''] lg:bottom-0"
      >
        <div className="mx-auto flex max-w-3xl gap-2">
          {isEdit ? (
            <button type="button" disabled={submissionStatus === "submitting"} onClick={() => navigate(`/pets/${id}`)} className="h-13 rounded-full border border-border bg-card px-5 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-70">{t("forms.common.cancel")}</button>
          ) : (
            <button type="button" disabled={submissionStatus === "submitting"} onClick={() => navigate("/report")} className="h-13 rounded-full border border-border bg-card px-5 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-70">{t("forms.common.cancel")}</button>
          )}
          <button type="submit" disabled={submissionStatus !== "idle" || Boolean(isEdit ? imageSelection.candidate : creationPhotoPending)} className="h-13 flex-1 rounded-full bg-primary text-base font-extrabold text-primary-foreground shadow-[var(--shadow-lift)] disabled:cursor-not-allowed disabled:opacity-70">
            {submissionStatus === "submitting"
              ? isEdit ? t("forms.common.saving") : t("forms.common.creating")
              : isEdit ? t("forms.common.save") : t("forms.common.create")}
          </button>
        </div>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          {isEdit ? t("forms.common.contactHidden") : t("forms.common.contactPrivate")}
        </p>
      </div>
      </form>
      )}
    </PageContainer>
  );
}

function CardHeading({ Icon, title, subtitle, optionalLabel, tint = "coral" }: { Icon: typeof Camera; title: string; subtitle: string; optionalLabel?: string; tint?: "coral" | "yellow" | "blue" }) {
  return (
    <div className="flex items-center gap-3">
      <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full", tint === "yellow" && "bg-secondary/25 text-secondary-foreground", tint === "blue" && "bg-info/10 text-info", tint === "coral" && "bg-primary/10 text-primary")}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div><h2 className="text-xl font-bold">{title} {optionalLabel ? <span className="text-sm font-normal text-muted-foreground">{optionalLabel}</span> : null}</h2><p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p></div>
    </div>
  );
}
