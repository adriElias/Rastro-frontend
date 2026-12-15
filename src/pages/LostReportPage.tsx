import { type ChangeEvent, type FormEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import axios from "axios";
import {
  Bird,
  CalendarDays,
  Camera,
  Cat,
  ChevronDown,
  Clock3,
  Dog,
  ImagePlus,
  MapPin,
  PawPrint,
  Rabbit,
  Sparkles,
} from "lucide-react";
import { PageContainer } from "@/components/layout/page-parts";
import { LocationMapPicker } from "@/components/reports/LocationMapPicker";
import { validateImageMetadata } from "@/components/reports/imageValidation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { card } from "@/lib/ui";
import { cn } from "@/lib/utils";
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
import {
  normalizeSearchRadiusKm,
  type Coordinates,
} from "@/components/reports/locationValidation";
import {
  createLostReport,
  getLostReportForEdit,
  LostReportCreationError,
  type LostReportPhotoAction,
  LostReportUpdateError,
  updateLostReport,
} from "@/services/lostReports";

const animalTypes = [
  { value: "DOG", label: "Dog", Icon: Dog },
  { value: "CAT", label: "Cat", Icon: Cat },
  { value: "BIRD", label: "Bird", Icon: Bird },
  { value: "OTHER", label: "Other", Icon: Rabbit },
] as const;

const quickDateOptions = [
  { label: "Today", dayOffset: 0 },
  { label: "Yesterday", dayOffset: -1 },
  { label: "2 days ago", dayOffset: -2 },
] as const;

type ImageResource = {
  id: number;
  file: File;
  objectUrl: string;
};

type ImageSelectionState = {
  accepted: ImageResource | null;
  candidate: ImageResource | null;
  feedback: string | null;
};

export function LostReportPage({ mode = "create" }: { mode?: "create" | "edit" }) {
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
  const [photoAction, setPhotoAction] = useState<LostReportPhotoAction>("KEEP");
  const [validatedFields, setValidatedFields] = useState<Partial<Record<LostReportFormField, true>>>({});
  const [imageSelection, setImageSelection] = useState<ImageSelectionState>({
    accepted: null,
    candidate: null,
    feedback: null,
  });
  const imageInputRef = useRef<HTMLInputElement>(null);
  const nextImageSelectionIdRef = useRef(0);
  const currentCandidateIdRef = useRef<number | null>(null);
  const ownedObjectUrlsRef = useRef(new Map<number, string>());
  const requestInFlightRef = useRef(false);
  const [submissionStatus, setSubmissionStatus] = useState<"idle" | "submitting" | "success" | "uncertain">("idle");
  const [submissionError, setSubmissionError] = useState<string | null>(null);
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
    validatedFields[field] ? validationErrors[field] : undefined;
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
        setPhotoAction("KEEP");
        setImageSelection({ accepted: null, candidate: null, feedback: null });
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
  }, [authSession, editRequestKey, id, isEdit]);
  const markValidated = (...fields: LostReportFormField[]) => {
    setValidatedFields((current) => {
      const next = { ...current };
      for (const field of fields) next[field] = true;
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (requestInFlightRef.current || submissionStatus !== "idle") return;
    markValidated("animalType", "title", "description", "approxAge", "ageUnit", "lostDate", "lostTime", "location", "searchRadiusKm");
    if (imageSelection.candidate) {
      setSubmissionError("Wait for the selected photo preview to finish before submitting.");
      return;
    }
    if (isEdit && photoAction === "REPLACE" && !imageSelection.accepted) {
      setSubmissionError("Choose a valid replacement photograph before saving.");
      return;
    }
    if (!validationResult.valid) {
      setSubmissionError("Review the highlighted fields before submitting your report.");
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
      await createLostReport({ ...validationResult.value, ownerContactAllowed }, imageSelection.accepted?.file);
      setImageSelection({ accepted: null, candidate: null, feedback: null });
      setSubmissionStatus("success");
    } catch (error) {
      if (isEdit) {
        setSubmissionStatus(error instanceof LostReportUpdateError && error.kind === "uncertain" ? "uncertain" : "idle");
        const message = error instanceof LostReportUpdateError
          ? error.fieldErrors.length > 0
            ? `${error.message} ${error.fieldErrors.map(({ field, message: detail }) => `${field}: ${detail}`).join("; ")}`
            : error.message
          : "The report could not be updated. Check your connection and try again.";
        setSubmissionError(message);
      } else if (error instanceof LostReportCreationError && error.kind === "uncertain") {
        setImageSelection({ accepted: null, candidate: null, feedback: null });
        setSubmissionStatus("uncertain");
        setSubmissionError(error.message);
      } else {
        setSubmissionStatus("idle");
        const message = error instanceof Error ? error.message : "The report could not be created. Please try again.";
        const fieldErrors = error instanceof LostReportCreationError
          ? error.fieldErrors.map(({ field, message: detail }) => `${field}: ${detail}`).join("; ")
          : "";
        setSubmissionError(fieldErrors ? `${message} ${fieldErrors}` : message);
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
    setValidatedFields({});
    setImageSelection({ accepted: null, candidate: null, feedback: null });
    setSubmissionError(null);
    setSubmissionStatus("idle");
  };

  const handleImageSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (file) currentCandidateIdRef.current = null;
    input.value = "";

    if (!file) return;

    const selectionId = ++nextImageSelectionIdRef.current;
    const result = validateImageMetadata(file);
    if (result.valid === false) {
      setImageSelection((current) => ({
        ...current,
        candidate: null,
        feedback: current.accepted
          ? `Your replacement was rejected: ${result.message} Your previous photo was kept.`
          : result.message,
      }));
      return;
    }

    let objectUrl: string;
    try {
      objectUrl = URL.createObjectURL(file);
    } catch {
      setImageSelection((current) => ({
        ...current,
        candidate: null,
        feedback: current.accepted
          ? "Could not prepare the replacement photo preview. Your previous photo was kept."
          : "Could not prepare the photo preview.",
      }));
      return;
    }

    const candidate: ImageResource = { id: selectionId, file, objectUrl };
    ownedObjectUrlsRef.current.set(selectionId, objectUrl);
    currentCandidateIdRef.current = selectionId;
    setImageSelection((current) => ({ ...current, candidate, feedback: null }));
  };

  const handleCandidateLoad = (candidate: ImageResource) => {
    if (currentCandidateIdRef.current !== candidate.id) return;

    currentCandidateIdRef.current = null;
    setImageSelection((current) => {
      if (current.candidate?.id !== candidate.id) return current;
      return { accepted: candidate, candidate: null, feedback: null };
    });
    if (isEdit) setPhotoAction("REPLACE");
  };

  const handleCandidateError = (candidate: ImageResource) => {
    if (currentCandidateIdRef.current !== candidate.id) return;

    currentCandidateIdRef.current = null;
    setImageSelection((current) => {
      if (current.candidate?.id !== candidate.id) return current;
      return {
        ...current,
        candidate: null,
        feedback: current.accepted
          ? "The replacement preview could not be loaded. Your previous photo was kept."
          : "Could not load the photo preview.",
      };
    });
  };

  const cancelImageReplacement = () => {
    currentCandidateIdRef.current = null;
    setImageSelection((current) => ({ ...current, candidate: null, feedback: null }));
    imageInputRef.current?.focus();
  };

  const removeImages = () => {
    currentCandidateIdRef.current = null;
    setImageSelection({ accepted: null, candidate: null, feedback: null });
    imageInputRef.current?.focus();
  };

  const stageEditPhotoAction = (action: LostReportPhotoAction) => {
    currentCandidateIdRef.current = null;
    setImageSelection({ accepted: null, candidate: null, feedback: null });
    setPhotoAction(action);
    imageInputRef.current?.focus();
  };

  useLayoutEffect(() => {
    const activeResources = new Map<number, string>();
    if (imageSelection.accepted) {
      activeResources.set(imageSelection.accepted.id, imageSelection.accepted.objectUrl);
    }
    if (imageSelection.candidate) {
      activeResources.set(imageSelection.candidate.id, imageSelection.candidate.objectUrl);
    }

    for (const [id, objectUrl] of ownedObjectUrlsRef.current) {
      if (activeResources.get(id) !== objectUrl) {
        ownedObjectUrlsRef.current.delete(id);
        URL.revokeObjectURL(objectUrl);
      }
    }
  }, [imageSelection]);

  useEffect(() => () => {
    currentCandidateIdRef.current = null;
    for (const [id, objectUrl] of ownedObjectUrlsRef.current) {
      ownedObjectUrlsRef.current.delete(id);
      URL.revokeObjectURL(objectUrl);
    }
  }, []);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = isEdit ? "Edit lost animal report · RASTRO" : "Report a lost pet · RASTRO";
    return () => { document.title = previousTitle; };
  }, [isEdit]);

  if (isEdit && (editLoadResult?.key !== editRequestKey || editLoadResult.authSession !== authSession)) {
    return <PageContainer className="max-w-3xl py-16"><p role="status">Loading report for editing…</p></PageContainer>;
  }
  if (isEdit && editLoadResult.status !== "ready") {
    const reportUnavailable = editLoadResult.status === "notFound";
    return (
      <PageContainer className="max-w-3xl py-16">
        <section className={cn(card, "p-6")} role={reportUnavailable ? "status" : "alert"}>
          <h1 className="text-2xl font-extrabold">{reportUnavailable ? "Report unavailable" : "Report could not be loaded"}</h1>
          <p className="mt-3 text-muted-foreground">
            {reportUnavailable
              ? "This report does not exist, is no longer active, or is not yours to edit."
              : "Check your connection and try again."}
          </p>
          <Link className="mt-5 inline-flex font-bold text-primary underline" to={`/pets/${id}`}>Return to report</Link>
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
      className="max-w-3xl pb-[var(--mobile-actions-offset)] pt-5 sm:pt-8 md:pb-16 [--mobile-actions-offset:calc(5.5rem+env(safe-area-inset-bottom))]"
    >
      {isEdit ? (
        <header className="mb-7">
          <Link to={`/pets/${id}`} className="text-sm font-bold text-primary underline underline-offset-2">Cancel and return to report</Link>
          <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.14em] text-primary">Manage your report</p>
          <h1 className="mt-2 text-4xl font-extrabold leading-tight">Edit lost animal report</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">Update the report details. The existing photograph will stay unchanged.</p>
        </header>
      ) : (
      <>
      <header className="mb-7">
        <div className="flex items-baseline justify-between gap-4">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary">
            Report a lost pet
          </p>
          <span className="text-xs font-semibold text-muted-foreground">Step 1 of 4</span>
        </div>
        <div
          className="mt-3 grid grid-cols-4 gap-1.5"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={4}
          aria-valuenow={1}
          aria-label="Step 1 of 4: Pet information"
        >
          <span className="h-1.5 rounded-full bg-primary" />
          <span className="h-1.5 rounded-full bg-primary/10" />
          <span className="h-1.5 rounded-full bg-primary/10" />
          <span className="h-1.5 rounded-full bg-primary/10" />
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1.5 text-[11px] font-bold text-muted-foreground">
          <span className="text-foreground">Your pet</span>
          <span>Last seen</span>
          <span>Tags</span>
          <span>Review</span>
        </div>
      </header>

      <section className="mb-5">
        <h1 className="max-w-xl text-4xl font-extrabold leading-[1.05] sm:text-5xl">
          Let&apos;s bring them <span className="relative text-primary">back home<span className="absolute -bottom-1 left-0 right-1 h-1 rounded-full bg-secondary" /></span>.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          Take a deep breath, you&apos;re not alone. Tell us a little about your pet and thousands of neighbours will start looking.
        </p>
      </section>

      <figure className="relative overflow-hidden rounded-3xl border border-border bg-accent shadow-[var(--shadow-soft)]">
        <img
          src="/images/lost-report-hero.png"
          alt="Illustration of a person on their phone thinking of their golden retriever, with a path leading home"
          className="block aspect-[16/8.4] w-full object-cover"
        />
        <div className="absolute right-3 top-3 flex items-center gap-2 rounded-full border border-white/70 bg-white/60 px-3 py-2 text-xs font-bold shadow-sm backdrop-blur-md">
          <span className="size-2 rounded-full bg-success shadow-[0_0_0_3px_rgb(76_170_106/20%)]" />
          <span>Last update · just now</span>
        </div>
        <figcaption className="absolute bottom-3 left-3 flex items-center gap-2 rounded-2xl bg-card px-3 py-2 shadow-lg">
          <span className="flex size-8 items-center justify-center rounded-full bg-success/15 text-success">
            <PawPrint className="size-4" aria-hidden="true" />
          </span>
          <span>
            <strong className="block text-sm font-extrabold">87% found</strong>
            <span className="text-xs text-muted-foreground">within the first week</span>
          </span>
        </figcaption>
      </figure>
      </>
      )}

      {submissionStatus === "success" ? (
        <section className={cn(card, "mt-5 p-6 text-center sm:p-8")} role="status" aria-live="polite">
          <h2 className="text-2xl font-extrabold">Your report was created</h2>
          <p className="mt-2 text-muted-foreground">Your lost pet report is now available to the community.</p>
          <button type="button" onClick={startNewReport} className="mt-5 rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground">
            Create another report
          </button>
          <button type="button" onClick={() => navigate("/report")} className="ml-2 mt-5 rounded-full border border-border px-6 py-3 font-bold">
            Return to reports
          </button>
        </section>
      ) : submissionStatus === "uncertain" ? (
        <section className={cn(card, "mt-5 p-6 text-center sm:p-8")} role="alert">
          <h2 className="text-2xl font-extrabold">{isEdit ? "Update could not be confirmed" : "Creation could not be confirmed"}</h2>
          <p className="mt-2 text-muted-foreground">{submissionError}</p>
          <button type="button" onClick={() => navigate(isEdit ? `/pets/${id}` : "/report")} className="mt-5 rounded-full border border-border px-6 py-3 font-bold">
            {isEdit ? "Return to report" : "Return to reports"}
          </button>
        </section>
      ) : (
      <form onSubmit={handleSubmit} noValidate aria-busy={submissionStatus === "submitting"} className="contents [--mobile-actions-offset:calc(5.5rem+env(safe-area-inset-bottom))]">
      {submissionError ? <p className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm font-semibold text-destructive" role="alert">{submissionError}</p> : null}
      <fieldset disabled={submissionStatus === "submitting"} className="contents">
      <section className={cn(card, "mt-5 p-5 sm:p-7")} aria-labelledby="photos-title">
        {isEdit ? (
          <>
            <CardHeading Icon={Camera} title="Report photograph" subtitle="Keep, replace or remove the current photograph." optional />
            {existingPhotoUrl || imageSelection.accepted || imageSelection.candidate ? (
              <div className="relative mt-5 h-56 w-full overflow-hidden rounded-2xl bg-card">
                {existingPhotoUrl && photoAction !== "REPLACE" ? (
                  <img
                    src={existingPhotoUrl}
                    alt="Existing lost report photograph"
                    className={cn("absolute inset-0 h-full w-full object-contain", photoAction === "REMOVE" && "opacity-35")}
                  />
                ) : null}
                {photoAction === "REPLACE" && imageSelection.accepted ? (
                  <img
                    src={imageSelection.accepted.objectUrl}
                    alt={`Selected replacement photo: ${imageSelection.accepted.file.name}`}
                    className="absolute inset-0 h-full w-full object-contain"
                  />
                ) : null}
                {imageSelection.candidate ? (
                  <img
                    src={imageSelection.candidate.objectUrl}
                    alt=""
                    aria-hidden="true"
                    onLoad={() => handleCandidateLoad(imageSelection.candidate!)}
                    onError={() => handleCandidateError(imageSelection.candidate!)}
                    className="absolute inset-0 h-full w-full object-contain opacity-0"
                  />
                ) : null}
                {photoAction === "REMOVE" ? (
                  <span className="absolute inset-x-3 bottom-3 rounded-xl bg-card/95 p-2 text-center text-sm font-bold">This photograph will be removed when you save.</span>
                ) : null}
              </div>
            ) : (
              <p className="mt-5 rounded-2xl bg-accent p-5 text-sm text-muted-foreground">No photograph is currently attached to this report.</p>
            )}
            <input
              ref={imageInputRef}
              id="lost-report-photo"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              aria-label={existingPhotoUrl ? "Choose replacement photo" : "Add photo"}
              aria-invalid={imageSelection.feedback ? true : undefined}
              onChange={handleImageSelection}
              className="peer sr-only"
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <label htmlFor="lost-report-photo" className="cursor-pointer rounded-full border border-border bg-card px-4 py-2 text-sm font-bold text-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
                {existingPhotoUrl ? "Choose replacement photo" : "Add photo"}
              </label>
              {imageSelection.candidate ? (
                <button type="button" onClick={cancelImageReplacement} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">Cancel photo preview</button>
              ) : null}
              {existingPhotoUrl && photoAction !== "REMOVE" ? (
                <button type="button" onClick={() => stageEditPhotoAction("REMOVE")} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">Remove photo</button>
              ) : null}
              {existingPhotoUrl && photoAction === "REMOVE" ? (
                <button type="button" onClick={() => stageEditPhotoAction("KEEP")} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">Keep existing photo</button>
              ) : null}
              {photoAction === "REPLACE" ? (
                <button type="button" onClick={() => stageEditPhotoAction("KEEP")} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">
                  {existingPhotoUrl ? "Use original photo" : "Remove selected photo"}
                </button>
              ) : null}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">JPEG, PNG or WebP · Max. 5 MiB.</p>
            {imageSelection.feedback ? <p role="alert" className="mt-3 text-sm font-semibold text-destructive">{imageSelection.feedback}</p> : null}
          </>
        ) : (
        <>
        <CardHeading Icon={Camera} title="Add a photo" subtitle="A clear face shot helps neighbours recognise them." optional />
        <div className="mt-5 flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-primary/30 bg-accent/40 px-4 py-8 text-center">
          {!imageSelection.accepted && !imageSelection.candidate ? (
            <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ImagePlus className="size-6" aria-hidden="true" />
            </span>
          ) : null}
          <strong className="mt-3 font-heading text-lg">Upload a photo</strong>
          <span id="image-selection-help" className="mt-1 text-sm text-muted-foreground">
            JPG, PNG or WebP · Max. 5 MiB
          </span>
          <input
            ref={imageInputRef}
            id="lost-report-photo"
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            aria-label={imageSelection.accepted ? "Replace photo" : "Choose from gallery"}
            aria-invalid={imageSelection.feedback ? true : undefined}
            aria-describedby={imageSelection.feedback
              ? "image-selection-help image-selection-error"
              : "image-selection-help"}
            onChange={handleImageSelection}
            className="peer sr-only"
          />
          <label
            htmlFor="lost-report-photo"
            className="mt-4 cursor-pointer rounded-full border border-border bg-card px-4 py-2 text-sm font-bold text-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary"
          >
            {imageSelection.accepted ? "Replace photo" : "Choose from gallery"}
          </label>
          {imageSelection.accepted || imageSelection.candidate ? (
            <div className="mt-4 w-full">
              <div className="relative h-56 w-full overflow-hidden rounded-2xl bg-card">
                {[imageSelection.accepted, imageSelection.candidate]
                  .filter((resource): resource is ImageResource => resource !== null)
                  .map((resource) => {
                    const isCandidate = resource.id === imageSelection.candidate?.id;
                    return (
                      <img
                        key={resource.id}
                        src={resource.objectUrl}
                        alt={isCandidate ? "" : `Selected photo: ${resource.file.name}`}
                        aria-hidden={isCandidate || undefined}
                        onLoad={isCandidate ? () => handleCandidateLoad(resource) : undefined}
                        onError={isCandidate ? () => handleCandidateError(resource) : undefined}
                        className={cn(
                          "absolute inset-0 h-full w-full object-contain",
                          isCandidate && "pointer-events-none opacity-0",
                        )}
                      />
                    );
                  })}
              </div>
              {imageSelection.accepted ? (
                <p className="mt-2 text-sm font-semibold" role="status">
                  Accepted photo: {imageSelection.accepted.file.name}
                </p>
              ) : null}
              {imageSelection.candidate ? (
                <p className="mt-2 text-sm text-muted-foreground" role="status">
                  Loading photo preview: {imageSelection.candidate.file.name}
                </p>
              ) : null}
              {imageSelection.accepted && imageSelection.candidate ? (
                <button
                  type="button"
                  onClick={cancelImageReplacement}
                  className="mt-2 rounded-full px-2 py-1 text-sm font-bold text-primary underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  Cancel replacement
                </button>
              ) : null}
              <button
                type="button"
                onClick={removeImages}
                className="mt-2 rounded-full px-2 py-1 text-sm font-bold text-primary underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                Remove photo
              </button>
            </div>
          ) : null}
          {imageSelection.feedback ? (
            <p id="image-selection-error" role="alert" className="mt-3 text-sm font-semibold text-destructive">
              {imageSelection.feedback}
            </p>
          ) : null}
        </div>
        </>
        )}
      </section>

      <section className={cn(card, "mt-4 p-5 sm:p-7")} aria-labelledby="details-title">
        <CardHeading Icon={PawPrint} title="About your pet" subtitle="The more details, the faster they&apos;re spotted." tint="yellow" />
        <fieldset
          className="mt-6"
          aria-invalid={animalTypeError ? true : undefined}
          aria-describedby={animalTypeError ? "animal-type-error" : undefined}
        >
          <legend className="mb-2 text-sm font-bold">Animal type</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {animalTypes.map(({ value, label, Icon }) => (
              <label key={label} className="group cursor-pointer">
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
                  {label}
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
          <Label htmlFor="report-title" className="text-sm font-bold">Report title</Label>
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
            placeholder="e.g. Luna, golden retriever with a red collar"
          />
          <div id="title-hint" className="mt-2 flex justify-between px-1 text-xs text-muted-foreground">
            <span>Include name, breed or a key feature</span>
            <span>{title.trim().length}/150</span>
          </div>
          {titleError ? <p id="title-error" className="mt-2 text-sm font-semibold text-destructive">{titleError}</p> : null}
        </div>

        <div className="mt-5">
          <Label htmlFor="approx-age" className="text-sm font-bold">Approximate age <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <p id="age-help" className="mt-1 text-xs text-muted-foreground">
            Leave blank if unknown. Enter a whole number.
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
                placeholder="Age"
              />
              {approxAgeError ? <p id="age-error" className="mt-2 text-sm font-semibold text-destructive">{approxAgeError}</p> : null}
            </div>
            <div>
              <Label htmlFor="age-unit" className="sr-only">Age unit</Label>
              <div className="relative">
                <select
                  id="age-unit"
                  name="ageUnit"
                  value={ageUnit}
                  aria-invalid={ageUnitError ? true : undefined}
                  aria-describedby={ageUnitError ? "age-help age-unit-error" : "age-help"}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value === "" || value === "MONTHS" || value === "YEARS") setAgeUnit(value);
                  }}
                  onBlur={() => markValidated("approxAge", "ageUnit")}
                  className="h-13 w-full appearance-none rounded-full border border-border bg-card px-5 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-ring/15 aria-[invalid=true]:border-destructive"
                >
                  <option value="">Select a unit</option>
                  <option value="MONTHS">Months</option>
                  <option value="YEARS">Years</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              </div>
              {ageUnitError ? <p id="age-unit-error" className="mt-2 text-sm font-semibold text-destructive">{ageUnitError}</p> : null}
            </div>
          </div>
        </div>

        <div className="mt-5">
          <Label htmlFor="description" className="text-sm font-bold">Description</Label>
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
            placeholder="Colour, markings, collar, personality... Is she shy with strangers? Does he come to a whistle?"
          />
          <div id="description-hint" className="mt-2 flex justify-between px-1 text-xs text-muted-foreground">
            <span>Kind details help people approach safely</span>
            <span>{description.length} characters</span>
          </div>
          {descriptionError ? <p id="description-error" className="mt-2 text-sm font-semibold text-destructive">{descriptionError}</p> : null}
        </div>

        <aside className="mt-5 flex gap-3 rounded-3xl bg-success/10 p-4" aria-label="Community tip">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-success"><Sparkles className="size-4" aria-hidden="true" /></span>
          <p className="text-sm leading-relaxed text-muted-foreground"><strong className="block font-heading text-foreground">A little tip from the community</strong>Mention how your pet reacts to strangers. It helps neighbours know whether to approach or simply share a sighting.</p>
        </aside>
      </section>

      <section className={cn(card, "mt-4 p-5 sm:p-7")} aria-labelledby="when-title">
        <CardHeading Icon={MapPin} title="When and where" subtitle="Where you last saw them sets the alert area." tint="blue" />
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="lost-date" className="text-sm font-bold">Date lost</Label>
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
            <Label htmlFor="lost-time" className="text-sm font-bold">Approx. time</Label>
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
          Time may be approximate. Both date and time are required and cannot be in the future.
        </p>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Quick date">
          {quickDateOptions.map(({ label, dayOffset }) => {
            const quickDate = formatLocalCalendarDate(new Date(), dayOffset);
            const isSelected = lostDate === quickDate;

            return (
              <button
                key={label}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setLostDate(formatLocalCalendarDate(new Date(), dayOffset));
                  markValidated("lostDate", "lostTime");
                }}
                className={cn(
                  "rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold",
                  isSelected && "border-primary bg-accent text-primary",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        <fieldset
          className="mt-6"
          aria-invalid={locationError ? true : undefined}
          aria-describedby={locationError ? "location-help location-error" : "location-help"}
          onBlur={() => markValidated("location")}
        >
          <legend className="text-sm font-bold">Last seen place</legend>
          <div className="mt-3 flex flex-wrap gap-2" aria-label="Neighbourhood">
            {['Retiro', 'Chamberí', 'Lavapiés', 'Malasaña'].map((place) => <button key={place} type="button" className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold">{place}</button>)}
          </div>
          <div className="mt-3">
            <LocationMapPicker
          selectedLocation={selectedLocation}
          searchRadiusKm={searchRadiusKm}
          maxSearchRadiusKm={isEdit ? 50 : 20}
              onLocationChange={(location) => {
                setSelectedLocation(location);
                markValidated("location");
              }}
            />
          </div>
          <button type="button" disabled className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-border bg-card text-sm font-extrabold text-info disabled:cursor-not-allowed disabled:opacity-80"><MapPin className="size-4" aria-hidden="true" />Use my current location</button>
          <p id="location-help" className="mt-2 text-xs text-muted-foreground">Only an approximate area is shown publicly</p>
          {locationError ? <p id="location-error" className="mt-2 text-sm font-semibold text-destructive">{locationError}</p> : null}
        </fieldset>
        <fieldset
          className="mt-6"
          role="radiogroup"
          aria-label="Search radius"
          aria-invalid={searchRadiusError ? true : undefined}
          aria-describedby={searchRadiusError ? "radius-description radius-error" : "radius-description"}
        >
          <legend className="text-sm font-bold">Search radius</legend>
          <p id="radius-description" className="mt-1 text-xs text-muted-foreground">
            {searchRadiusKm === null
              ? "Choose a radius to alert nearby neighbours."
              : `Neighbours within ${searchRadiusKm} km get alerted`}
          </p>
          <div className="mt-2 grid grid-cols-4 gap-1 rounded-full border border-border bg-card p-1">
            {searchRadiusOptions.map((radius) => (
              <label key={radius} className="cursor-pointer">
                <input
                  className="peer sr-only"
                  type="radio"
                  name="searchRadiusKm"
                  value={radius}
                  checked={searchRadiusKm === radius}
                  required
                  aria-invalid={searchRadiusError ? true : undefined}
                  aria-describedby={searchRadiusError ? "radius-description radius-error" : "radius-description"}
                  onBlur={() => markValidated("searchRadiusKm")}
                  onChange={() => {
                    const normalizedRadius = normalizeSearchRadiusKm(radius);
                    if (normalizedRadius !== null) setSearchRadiusKm(normalizedRadius);
                  }}
                />
                <span
                  className={cn(
                    "flex h-10 items-center justify-center rounded-full text-xs font-extrabold transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-ring/30",
                    searchRadiusKm === radius
                      ? "bg-primary text-primary-foreground shadow-[var(--shadow-lift)]"
                      : "text-foreground hover:bg-muted",
                  )}
                >
                  {radius} km
                </span>
              </label>
            ))}
          </div>
          {searchRadiusError ? <p id="radius-error" className="mt-2 text-sm font-semibold text-destructive">{searchRadiusError}</p> : null}
        </fieldset>
      </section>

      <section className={cn(card, "mt-4 p-5 sm:p-7")} aria-labelledby="contact-permission-title">
        <h2 id="contact-permission-title" className="text-xl font-bold">Contact permission</h2>
        <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
          <input
            type="checkbox"
            checked={ownerContactAllowed}
            onChange={(event) => setOwnerContactAllowed(event.target.checked)}
            className="mt-1 size-4 accent-primary"
          />
          <span>
            I agree to show my phone number to signed-in visitors who choose to contact me about this report.
            <span className="mt-1 block text-muted-foreground">Your number stays hidden unless you select this option.</span>
          </span>
        </label>
      </section>

      </fieldset>
      <div
        role="group"
        aria-label="Report actions"
        className="fixed inset-x-0 bottom-[var(--mobile-actions-offset)] z-20 bg-gradient-to-t from-background via-background/95 to-transparent px-4 pb-5 pt-8 sm:px-6 lg:bottom-0"
      >
        <div className="mx-auto flex max-w-3xl gap-2">
          {isEdit ? (
            <button type="button" disabled={submissionStatus === "submitting"} onClick={() => navigate(`/pets/${id}`)} className="h-13 rounded-full border border-border bg-card px-5 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-70">Cancel</button>
          ) : (
            <button type="button" disabled className="h-13 rounded-full border border-border bg-card px-5 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-70">Save draft</button>
          )}
          <button type="submit" disabled={submissionStatus !== "idle" || Boolean(imageSelection.candidate)} className="h-13 flex-1 rounded-full bg-primary text-base font-extrabold text-primary-foreground shadow-[var(--shadow-lift)] disabled:cursor-not-allowed disabled:opacity-70">
            {submissionStatus === "submitting"
              ? isEdit ? "Saving changes…" : "Creating report…"
              : isEdit ? "Save changes" : "Continue"}
          </button>
        </div>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          {isEdit ? "Your contact details stay hidden unless you allow signed-in visitors to view your phone number." : "Your contact details stay private until you choose to share them"}
        </p>
      </div>
      </form>
      )}
    </PageContainer>
  );
}

function CardHeading({ Icon, title, subtitle, optional, tint = "coral" }: { Icon: typeof Camera; title: string; subtitle: string; optional?: boolean; tint?: "coral" | "yellow" | "blue" }) {
  return (
    <div className="flex items-center gap-3">
      <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full", tint === "yellow" && "bg-secondary/25 text-secondary-foreground", tint === "blue" && "bg-info/10 text-info", tint === "coral" && "bg-primary/10 text-primary")}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div><h2 className="text-xl font-bold">{title} {optional ? <span className="text-sm font-normal text-muted-foreground">(optional)</span> : null}</h2><p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p></div>
    </div>
  );
}
