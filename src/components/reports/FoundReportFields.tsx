import { Bird, CalendarDays, Cat, ChevronDown, Clock3, Dog, MapPin, PawPrint, Rabbit } from "lucide-react";
import { ContactConsentField } from "@/components/reports/ContactConsentField";
import { CurrentLocationButton } from "@/components/reports/CurrentLocationButton";
import { LocationMapPicker } from "@/components/reports/LocationMapPicker";
import { SearchRadiusSelector } from "@/components/reports/SearchRadiusSelector";
import type { FoundReportFormField } from "@/components/reports/foundReportValidation";
import type { AgeUnit, AnimalType } from "@/components/reports/lostReportValidation";
import type { Coordinates } from "@/components/reports/locationValidation";
import type { CurrentLocationError } from "@/hooks/useCurrentLocation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { card } from "@/lib/ui";
import { cn } from "@/lib/utils";

const animalTypes = [
  { value: "DOG", label: "Dog", Icon: Dog },
  { value: "CAT", label: "Cat", Icon: Cat },
  { value: "BIRD", label: "Bird", Icon: Bird },
  { value: "OTHER", label: "Other", Icon: Rabbit },
] as const;

type FoundReportFieldsProps = {
  animalType: AnimalType;
  onAnimalTypeChange: (value: AnimalType) => void;
  title: string;
  onTitleChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  approxAge: string;
  onApproxAgeChange: (value: string) => void;
  ageUnit: AgeUnit | "";
  onAgeUnitChange: (value: AgeUnit | "") => void;
  foundDate: string;
  onFoundDateChange: (value: string) => void;
  foundTime: string;
  onFoundTimeChange: (value: string) => void;
  location: Coordinates | null;
  searchRadiusKm: number | null;
  onSearchRadiusChange: (value: number | null) => void;
  isSafekeeping: boolean;
  onSafekeepingChange: (value: boolean) => void;
  ownerContactAllowed: boolean;
  onContactConsentChange: (value: boolean) => void;
  radiusOptions: readonly number[];
  maxSearchRadiusKm: number;
  errorFor: (field: FoundReportFormField) => string | undefined;
  markValidated: (...fields: FoundReportFormField[]) => void;
  onLocationSelected: (value: Coordinates) => void;
  currentLocation?: { isLoading: boolean; error: CurrentLocationError | null; onRequest: () => void };
  dateHelpText?: string;
};

export function FoundReportFields({
  animalType,
  onAnimalTypeChange,
  title,
  onTitleChange,
  description,
  onDescriptionChange,
  approxAge,
  onApproxAgeChange,
  ageUnit,
  onAgeUnitChange,
  foundDate,
  onFoundDateChange,
  foundTime,
  onFoundTimeChange,
  location,
  searchRadiusKm,
  onSearchRadiusChange,
  isSafekeeping,
  onSafekeepingChange,
  ownerContactAllowed,
  onContactConsentChange,
  radiusOptions,
  maxSearchRadiusKm,
  errorFor,
  markValidated,
  onLocationSelected,
  currentLocation,
  dateHelpText = "Time may be approximate. Both date and time are required and cannot be in the future.",
}: FoundReportFieldsProps) {
  const animalTypeError = errorFor("animalType");
  const titleError = errorFor("title");
  const descriptionError = errorFor("description");
  const approxAgeError = errorFor("approxAge");
  const ageUnitError = errorFor("ageUnit");
  const foundDateError = errorFor("foundDate");
  const foundTimeError = errorFor("foundTime");
  const locationError = errorFor("location");
  const searchRadiusError = errorFor("searchRadiusKm");

  return (
    <>
      <section className={cn(card, "mt-4 p-5 sm:p-7")} aria-labelledby="found-details-title">
        <CardHeading id="found-details-title" Icon={PawPrint} title="About the animal" subtitle="Details can help the family recognise them." tint="yellow" />
        <fieldset className="mt-6" aria-invalid={animalTypeError ? true : undefined}>
          <legend className="mb-2 text-sm font-bold">Animal type</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {animalTypes.map(({ value, label, Icon }) => <label key={value} className="group cursor-pointer">
              <input className="peer sr-only" type="radio" name="animalType" value={value} checked={animalType === value} required
                aria-invalid={animalTypeError ? true : undefined} onChange={() => onAnimalTypeChange(value)} onBlur={() => markValidated("animalType")} />
              <span className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-2 py-3 text-sm font-bold transition peer-checked:border-primary peer-checked:bg-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
                <span className="flex size-10 items-center justify-center rounded-full bg-accent text-muted-foreground group-has-[:checked]:bg-primary group-has-[:checked]:text-primary-foreground"><Icon className="size-5" aria-hidden="true" /></span>{label}
              </span>
            </label>)}
          </div>
          {animalTypeError ? <p className="mt-2 text-sm font-semibold text-destructive">{animalTypeError}</p> : null}
        </fieldset>

        <div className="mt-5">
          <Label htmlFor="found-title" className="text-sm font-bold">Report title</Label>
          <Input id="found-title" name="title" aria-label="Report title" value={title} required maxLength={150}
            aria-invalid={titleError ? true : undefined} onChange={(event) => onTitleChange(event.target.value)} onBlur={() => markValidated("title")}
            className="mt-2 h-13 rounded-full border-border px-5" placeholder="e.g. Small dog found near the park" />
          <div className="mt-2 flex justify-between px-1 text-xs text-muted-foreground"><span>Include a key feature or location</span><span>{title.trim().length}/150</span></div>
          {titleError ? <p className="mt-2 text-sm font-semibold text-destructive">{titleError}</p> : null}
        </div>

        <div className="mt-5">
          <Label htmlFor="found-age" className="text-sm font-bold">Approximate age <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <p id="found-age-help" className="mt-1 text-xs text-muted-foreground">Leave blank if unknown. Enter a whole number.</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div><Input id="found-age" name="approxAge" type="text" inputMode="numeric" value={approxAge}
              aria-invalid={approxAgeError ? true : undefined} onChange={(event) => onApproxAgeChange(event.target.value)}
              onBlur={() => markValidated("approxAge", "ageUnit")} className="h-13 rounded-full border-border px-5" placeholder="Age" />
              {approxAgeError ? <p className="mt-2 text-sm font-semibold text-destructive">{approxAgeError}</p> : null}</div>
            <div><Label htmlFor="found-age-unit" className="sr-only">Age unit</Label><div className="relative">
              <select id="found-age-unit" name="ageUnit" value={ageUnit} aria-invalid={ageUnitError ? true : undefined}
                onChange={(event) => {
                  if (event.target.value === "" || event.target.value === "MONTHS" || event.target.value === "YEARS") {
                    onAgeUnitChange(event.target.value);
                    if (approxAge.trim() !== "") markValidated("approxAge", "ageUnit");
                  }
                }}
                onBlur={() => markValidated("approxAge", "ageUnit")} className="h-13 w-full appearance-none rounded-full border border-border bg-card px-5 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-ring/15">
                <option value="">Select a unit</option><option value="MONTHS">Months</option><option value="YEARS">Years</option>
              </select><ChevronDown className="pointer-events-none absolute right-5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </div>{ageUnitError ? <p className="mt-2 text-sm font-semibold text-destructive">{ageUnitError}</p> : null}</div>
          </div>
        </div>

        <div className="mt-5">
          <Label htmlFor="found-description" className="text-sm font-bold">Description</Label>
          <textarea id="found-description" name="description" aria-label="Description" value={description} required
            aria-invalid={descriptionError ? true : undefined} onChange={(event) => onDescriptionChange(event.target.value)} onBlur={() => markValidated("description")}
            className="mt-2 min-h-32 w-full resize-y rounded-3xl border border-border bg-card px-5 py-4 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-ring/15"
            placeholder="Colour, markings, collar, behaviour..." />
          <div className="mt-2 flex justify-between px-1 text-xs text-muted-foreground"><span>Include details that distinguish the animal</span><span>{description.length} characters</span></div>
          {descriptionError ? <p className="mt-2 text-sm font-semibold text-destructive">{descriptionError}</p> : null}
        </div>
        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl bg-accent p-4 text-sm leading-relaxed">
          <input type="checkbox" checked={isSafekeeping} onChange={(event) => onSafekeepingChange(event.target.checked)} className="mt-1 size-4 accent-primary" />
          <span><strong className="block font-bold">I am currently taking care of this animal.</strong><span className="text-muted-foreground">Leave unchecked if you are reporting a sighting and the animal is not in your care.</span></span>
        </label>
      </section>

      <section className={cn(card, "mt-4 p-5 sm:p-7")} aria-labelledby="found-when-title">
        <CardHeading id="found-when-title" Icon={MapPin} title="When and where" subtitle="An approximate location sets the alert area." tint="blue" />
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div><Label htmlFor="found-date" className="text-sm font-bold">Date found</Label><div className="relative mt-2">
            <CalendarDays className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input id="found-date" name="foundDate" type="date" value={foundDate} required aria-invalid={foundDateError ? true : undefined}
              onChange={(event) => onFoundDateChange(event.target.value)} onBlur={() => markValidated("foundDate", "foundTime")} className="h-13 rounded-full border-border pl-11" />
          </div>{foundDateError ? <p className="mt-2 text-sm font-semibold text-destructive">{foundDateError}</p> : null}</div>
          <div><Label htmlFor="found-time" className="text-sm font-bold">Approx. time</Label><div className="relative mt-2">
            <Clock3 className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input id="found-time" name="foundTime" type="time" value={foundTime} required aria-invalid={foundTimeError ? true : undefined}
              onChange={(event) => onFoundTimeChange(event.target.value)} onBlur={() => markValidated("foundDate", "foundTime")} className="h-13 rounded-full border-border pl-11" />
          </div>{foundTimeError ? <p className="mt-2 text-sm font-semibold text-destructive">{foundTimeError}</p> : null}</div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{dateHelpText}</p>
        <fieldset className="mt-6" aria-invalid={locationError ? true : undefined} onBlur={() => markValidated("location")}>
          <legend className="text-sm font-bold">Found location</legend>
          <div className="mt-3"><LocationMapPicker selectedLocation={location} searchRadiusKm={searchRadiusKm} maxSearchRadiusKm={maxSearchRadiusKm} onLocationChange={onLocationSelected} /></div>
          {currentLocation ? <CurrentLocationButton isLoading={currentLocation.isLoading} error={currentLocation.error} onRequest={currentLocation.onRequest} /> : null}
          <p className="mt-2 text-xs text-muted-foreground">Only an approximate area is shown publicly.</p>
          {locationError ? <p className="mt-2 text-sm font-semibold text-destructive">{locationError}</p> : null}
        </fieldset>
        <SearchRadiusSelector selectedRadiusKm={searchRadiusKm} options={radiusOptions} maximumRadiusKm={maxSearchRadiusKm}
          error={searchRadiusError} onRadiusChange={onSearchRadiusChange} onBlur={() => markValidated("searchRadiusKm")} />
      </section>
      <ContactConsentField checked={ownerContactAllowed} onChange={onContactConsentChange} />
    </>
  );
}

function CardHeading({ id, Icon, title, subtitle, tint }: {
  id: string;
  Icon: typeof PawPrint | typeof MapPin;
  title: string;
  subtitle: string;
  tint: "yellow" | "blue";
}) {
  return <div className="flex items-center gap-3"><span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full", tint === "yellow" ? "bg-secondary/25 text-secondary-foreground" : "bg-info/10 text-info")}><Icon className="size-5" aria-hidden="true" /></span><div><h2 id={id} className="text-xl font-bold">{title}</h2><p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p></div></div>;
}
