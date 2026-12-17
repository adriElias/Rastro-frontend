import { type FormEvent, useEffect, useRef, useState } from "react";
import { Bird, CalendarDays, Camera, Cat, ChevronDown, Clock3, Dog, MapPin, PawPrint, Rabbit } from "lucide-react";
import { useNavigate } from "react-router";
import { PageContainer } from "@/components/layout/page-parts";
import { ContactConsentField } from "@/components/reports/ContactConsentField";
import { BackToReportTypesLink } from "@/components/reports/BackToReportTypesLink";
import { CurrentLocationButton } from "@/components/reports/CurrentLocationButton";
import { LocationMapPicker } from "@/components/reports/LocationMapPicker";
import { ReportPhotoField } from "@/components/reports/ReportPhotoField";
import { ReportHeroImage } from "@/components/reports/ReportHeroImage";
import { SearchRadiusSelector } from "@/components/reports/SearchRadiusSelector";
import { LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM, type AgeUnit, type AnimalType } from "@/components/reports/lostReportValidation";
import { type FoundReportFormField, validateFoundReportForm } from "@/components/reports/foundReportValidation";
import type { Coordinates } from "@/components/reports/locationValidation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { card } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";
import { createFoundReport, FoundReportCreationError } from "@/services/foundReports";

const animalTypes = [
  { value: "DOG", label: "Dog", Icon: Dog },
  { value: "CAT", label: "Cat", Icon: Cat },
  { value: "BIRD", label: "Bird", Icon: Bird },
  { value: "OTHER", label: "Other", Icon: Rabbit },
] as const;

export function FoundReportPage() {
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
  const [submissionError, setSubmissionError] = useState<string | null>(null);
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
    document.title = "Report a found pet · RASTRO";
    return () => { document.title = previousTitle; };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (requestInFlightRef.current || submissionStatus !== "idle") return;
    markValidated("animalType", "title", "description", "approxAge", "ageUnit", "foundDate", "foundTime", "location", "searchRadiusKm");
    if (photoPending) {
      setSubmissionError("Wait for the selected photo preview to finish before submitting.");
      return;
    }
    if (!validation.valid) {
      setSubmissionError("Review the highlighted fields before submitting your report.");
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
        setSubmissionError(error.message);
      } else {
        setSubmissionStatus("idle");
        const message = error instanceof Error ? error.message : "The found report could not be created. Please try again.";
        const fieldErrors = error instanceof FoundReportCreationError
          ? error.fieldErrors.map(({ field, message: detail }) => `${field}: ${detail}`).join("; ")
          : "";
        setSubmissionError(fieldErrors ? `${message} ${fieldErrors}` : message);
      }
    } finally {
      requestInFlightRef.current = false;
    }
  };

  return (
    <PageContainer className="max-w-3xl pb-[var(--mobile-actions-offset)] pt-5 sm:pt-8 md:pb-16 [--mobile-actions-offset:calc(5.5rem+env(safe-area-inset-bottom))]">
      <header className="mb-7">
        <BackToReportTypesLink />
        <div className="mt-5 flex items-baseline justify-between gap-4">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary">Help an animal get home</p>
          <span className="text-xs font-semibold text-muted-foreground">Found report</span>
        </div>
        <h1 className="mt-2 text-4xl font-extrabold leading-tight sm:text-5xl">Report a <span className="relative text-primary">Found Pet<span className="absolute -bottom-1 left-0 right-1 h-1 rounded-full bg-secondary" /></span></h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
          Share what you know so the animal&apos;s family can recognise them and get in touch.
        </p>
      </header>

      {submissionStatus === "idle" || submissionStatus === "submitting" ? (
        <ReportHeroImage
          src="/images/found-report-hero.jpeg"
          alt="A neighbour caring for a found dog in a welcoming neighbourhood"
          status="Found nearby"
          captionTitle="A helping hand"
          captionDescription="starts with a safe sighting"
        />
      ) : null}

      {submissionStatus === "success" ? (
        <section className={cn(card, "p-6 text-center sm:p-8")} role="status" aria-live="polite">
          <h2 className="text-2xl font-extrabold">Your report was created</h2>
          <p className="mt-2 text-muted-foreground">Your found animal report is now available to the community.</p>
          <button type="button" onClick={() => navigate("/report")} className="mt-5 rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground">Return to reports</button>
        </section>
      ) : submissionStatus === "uncertain" ? (
        <section className={cn(card, "p-6 text-center sm:p-8")} role="alert">
          <h2 className="text-2xl font-extrabold">Creation could not be confirmed</h2>
          <p className="mt-2 text-muted-foreground">{submissionError}</p>
          <button type="button" onClick={() => navigate("/report")} className="mt-5 rounded-full border border-border px-6 py-3 font-bold">Return to reports</button>
        </section>
      ) : (
        <form onSubmit={handleSubmit} noValidate aria-busy={submissionStatus === "submitting"} className="contents [--mobile-actions-offset:calc(5.5rem+env(safe-area-inset-bottom))]">
          {submissionError ? <p className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm font-semibold text-destructive" role="alert">{submissionError}</p> : null}
          <fieldset disabled={submissionStatus === "submitting"} className="contents">
            <ReportPhotoField value={photo} onFileChange={setPhoto} onPendingChange={setPhotoPending} />

            <section className={cn(card, "mt-4 p-5 sm:p-7")} aria-labelledby="found-details-title">
              <CardHeading id="found-details-title" Icon={PawPrint} title="About the animal" subtitle="Details can help the family recognise them." tint="yellow" />
              <fieldset className="mt-6" aria-invalid={visibleError("animalType") ? true : undefined}>
                <legend className="mb-2 text-sm font-bold">Animal type</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {animalTypes.map(({ value, label, Icon }) => <label key={value} className="group cursor-pointer">
                    <input className="peer sr-only" type="radio" name="animalType" value={value} checked={animalType === value} onChange={() => setAnimalType(value)} onBlur={() => markValidated("animalType")} />
                    <span className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-2 py-3 text-sm font-bold transition peer-checked:border-primary peer-checked:bg-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
                      <span className="flex size-10 items-center justify-center rounded-full bg-accent text-muted-foreground group-has-[:checked]:bg-primary group-has-[:checked]:text-primary-foreground"><Icon className="size-5" aria-hidden="true" /></span>{label}
                    </span>
                  </label>)}
                </div>
                {visibleError("animalType") ? <p className="mt-2 text-sm font-semibold text-destructive">{visibleError("animalType")}</p> : null}
              </fieldset>
              <div className="mt-5">
                <Label htmlFor="found-title" className="text-sm font-bold">Report title</Label>
                <Input id="found-title" name="title" aria-label="Report title" value={title} required maxLength={150} aria-invalid={visibleError("title") ? true : undefined} onChange={(event) => setTitle(event.target.value)} onBlur={() => markValidated("title")} className="mt-2 h-13 rounded-full border-border px-5" placeholder="e.g. Small dog found near the park" />
                <div className="mt-2 flex justify-between px-1 text-xs text-muted-foreground"><span>Include a key feature or location</span><span>{title.trim().length}/150</span></div>
                {visibleError("title") ? <p className="mt-2 text-sm font-semibold text-destructive">{visibleError("title")}</p> : null}
              </div>
              <div className="mt-5">
                <Label htmlFor="found-age" className="text-sm font-bold">Approximate age <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <p id="found-age-help" className="mt-1 text-xs text-muted-foreground">Leave blank if unknown. Enter a whole number.</p>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <div><Input id="found-age" name="approxAge" type="text" inputMode="numeric" value={approxAge} aria-invalid={visibleError("approxAge") ? true : undefined} onChange={(event) => setApproxAge(event.target.value)} onBlur={() => markValidated("approxAge", "ageUnit")} className="h-13 rounded-full border-border px-5" placeholder="Age" />{visibleError("approxAge") ? <p className="mt-2 text-sm font-semibold text-destructive">{visibleError("approxAge")}</p> : null}</div>
                  <div><Label htmlFor="found-age-unit" className="sr-only">Age unit</Label><div className="relative"><select id="found-age-unit" name="ageUnit" value={ageUnit} aria-invalid={visibleError("ageUnit") ? true : undefined} onChange={(event) => { if (event.target.value === "" || event.target.value === "MONTHS" || event.target.value === "YEARS") setAgeUnit(event.target.value); }} onBlur={() => markValidated("approxAge", "ageUnit")} className="h-13 w-full appearance-none rounded-full border border-border bg-card px-5 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-ring/15"><option value="">Select a unit</option><option value="MONTHS">Months</option><option value="YEARS">Years</option></select><ChevronDown className="pointer-events-none absolute right-5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /></div>{visibleError("ageUnit") ? <p className="mt-2 text-sm font-semibold text-destructive">{visibleError("ageUnit")}</p> : null}</div>
                </div>
              </div>
              <div className="mt-5">
                <Label htmlFor="found-description" className="text-sm font-bold">Description</Label>
                <textarea id="found-description" name="description" aria-label="Description" value={description} required onChange={(event) => setDescription(event.target.value)} onBlur={() => markValidated("description")} className="mt-2 min-h-32 w-full resize-y rounded-3xl border border-border bg-card px-5 py-4 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-ring/15" placeholder="Colour, markings, collar, behaviour..." />
                <div className="mt-2 flex justify-between px-1 text-xs text-muted-foreground"><span>Include details that distinguish the animal</span><span>{description.length} characters</span></div>
                {visibleError("description") ? <p className="mt-2 text-sm font-semibold text-destructive">{visibleError("description")}</p> : null}
              </div>
              <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl bg-accent p-4 text-sm leading-relaxed">
                <input type="checkbox" checked={isSafekeeping} onChange={(event) => setIsSafekeeping(event.target.checked)} className="mt-1 size-4 accent-primary" />
                <span><strong className="block font-bold">I am currently taking care of this animal.</strong><span className="text-muted-foreground">Leave unchecked if you are reporting a sighting and the animal is not in your care.</span></span>
              </label>
            </section>

            <section className={cn(card, "mt-4 p-5 sm:p-7")} aria-labelledby="found-when-title">
              <CardHeading id="found-when-title" Icon={MapPin} title="When and where" subtitle="An approximate location sets the alert area." tint="blue" />
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div><Label htmlFor="found-date" className="text-sm font-bold">Date found</Label><div className="relative mt-2"><CalendarDays className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /><Input id="found-date" name="foundDate" type="date" value={foundDate} required aria-invalid={visibleError("foundDate") ? true : undefined} onChange={(event) => setFoundDate(event.target.value)} onBlur={() => markValidated("foundDate", "foundTime")} className="h-13 rounded-full border-border pl-11" /></div>{visibleError("foundDate") ? <p className="mt-2 text-sm font-semibold text-destructive">{visibleError("foundDate")}</p> : null}</div>
                <div><Label htmlFor="found-time" className="text-sm font-bold">Approx. time</Label><div className="relative mt-2"><Clock3 className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /><Input id="found-time" name="foundTime" type="time" value={foundTime} required aria-invalid={visibleError("foundTime") ? true : undefined} onChange={(event) => setFoundTime(event.target.value)} onBlur={() => markValidated("foundDate", "foundTime")} className="h-13 rounded-full border-border pl-11" /></div>{visibleError("foundTime") ? <p className="mt-2 text-sm font-semibold text-destructive">{visibleError("foundTime")}</p> : null}</div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Time may be approximate. Both date and time are required and cannot be in the future.</p>
              <fieldset className="mt-6" aria-invalid={visibleError("location") ? true : undefined} onBlur={() => markValidated("location")}>
                <legend className="text-sm font-bold">Found location</legend>
                <div className="mt-3"><LocationMapPicker selectedLocation={location} searchRadiusKm={searchRadiusKm} maxSearchRadiusKm={20} onLocationChange={(next) => { currentLocation.cancelPendingRequest(); setLocation(next); markValidated("location"); }} /></div>
                <CurrentLocationButton isLoading={currentLocation.isLoading} error={currentLocation.error} onRequest={currentLocation.requestCurrentLocation} />
                <p className="mt-2 text-xs text-muted-foreground">Only an approximate area is shown publicly.</p>
                {visibleError("location") ? <p className="mt-2 text-sm font-semibold text-destructive">{visibleError("location")}</p> : null}
              </fieldset>
              <SearchRadiusSelector
                selectedRadiusKm={searchRadiusKm}
                options={LOST_REPORT_SEARCH_RADIUS_OPTIONS_KM}
                error={visibleError("searchRadiusKm")}
                onRadiusChange={setSearchRadiusKm}
                onBlur={() => markValidated("searchRadiusKm")}
              />
            </section>

            <ContactConsentField checked={ownerContactAllowed} onChange={setOwnerContactAllowed} />
          </fieldset>
          <div role="group" aria-label="Report actions" className="fixed inset-x-0 bottom-[var(--mobile-actions-offset)] z-20 bg-gradient-to-t from-background via-background/95 to-transparent px-4 pb-5 pt-8 sm:px-6 lg:bottom-0">
            <div className="mx-auto flex max-w-3xl gap-2">
              <button type="button" disabled={submissionStatus === "submitting"} onClick={() => navigate("/report")} className="h-13 rounded-full border border-border bg-card px-5 text-sm font-extrabold disabled:opacity-70">Cancel</button>
              <button type="submit" disabled={submissionStatus !== "idle" || photoPending} className="h-13 flex-1 rounded-full bg-primary text-base font-extrabold text-primary-foreground shadow-[var(--shadow-lift)] disabled:cursor-not-allowed disabled:opacity-70">{submissionStatus === "submitting" ? "Creating report…" : "Create report"}</button>
            </div>
            <p className="mt-2 text-center text-xs text-muted-foreground">Your contact details stay private unless you choose to share them.</p>
          </div>
        </form>
      )}
    </PageContainer>
  );
}

function CardHeading({ id, Icon, title, subtitle, tint }: {
  id: string;
  Icon: typeof Camera | typeof PawPrint | typeof MapPin;
  title: string;
  subtitle: string;
  tint: "yellow" | "blue";
}) {
  return <div className="flex items-center gap-3"><span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full", tint === "yellow" ? "bg-secondary/25 text-secondary-foreground" : "bg-info/10 text-info")}><Icon className="size-5" aria-hidden="true" /></span><div><h2 id={id} className="text-xl font-bold">{title}</h2><p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p></div></div>;
}
