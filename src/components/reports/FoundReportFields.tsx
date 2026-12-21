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
import { useTranslation } from "react-i18next";
import { translateReportMessage } from "@/components/reports/reportTranslations";

const animalTypes = [
  { value: "DOG", key: "animals.DOG", Icon: Dog },
  { value: "CAT", key: "animals.CAT", Icon: Cat },
  { value: "BIRD", key: "animals.BIRD", Icon: Bird },
  { value: "OTHER", key: "animals.OTHER", Icon: Rabbit },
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
  dateHelpText,
}: FoundReportFieldsProps) {
  const { t } = useTranslation("reports");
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
        <CardHeading id="found-details-title" Icon={PawPrint} title={t("forms.found.aboutTitle")} subtitle={t("forms.found.aboutSubtitle")} tint="yellow" />
        <fieldset className="mt-6" aria-invalid={animalTypeError ? true : undefined} aria-describedby={animalTypeError ? "found-animal-type-error" : undefined}>
          <legend className="mb-2 text-sm font-bold">{t("forms.common.animalType")}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {animalTypes.map(({ value, key, Icon }) => <label key={value} className="group cursor-pointer">
              <input className="peer sr-only" type="radio" name="animalType" value={value} checked={animalType === value} required
                aria-invalid={animalTypeError ? true : undefined} onChange={() => onAnimalTypeChange(value)} onBlur={() => markValidated("animalType")} />
              <span className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-2 py-3 text-sm font-bold transition peer-checked:border-primary peer-checked:bg-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
                 <span className="flex size-10 items-center justify-center rounded-full bg-accent text-muted-foreground group-has-[:checked]:bg-primary group-has-[:checked]:text-primary-foreground"><Icon className="size-5" aria-hidden="true" /></span>{t(key)}
              </span>
            </label>)}
          </div>
          {animalTypeError ? <p id="found-animal-type-error" className="mt-2 text-sm font-semibold text-destructive">{translateReportMessage(animalTypeError, t)}</p> : null}
        </fieldset>

        <div className="mt-5">
          <Label htmlFor="found-title" className="text-sm font-bold">{t("forms.common.reportTitle")}</Label>
          <Input id="found-title" name="title" aria-label={t("forms.common.reportTitle")} value={title} required maxLength={150}
            aria-describedby={titleError ? "found-title-hint found-title-error" : "found-title-hint"}
            aria-invalid={titleError ? true : undefined} onChange={(event) => onTitleChange(event.target.value)} onBlur={() => markValidated("title")}
            className="mt-2 h-13 rounded-full border-border px-5" placeholder={t("forms.found.titlePlaceholder")} />
          <div id="found-title-hint" className="mt-2 flex justify-between px-1 text-xs text-muted-foreground"><span>{t("forms.found.titleHint")}</span><span>{t("forms.common.characterCount", { count: title.trim().length })}</span></div>
          {titleError ? <p id="found-title-error" className="mt-2 text-sm font-semibold text-destructive">{translateReportMessage(titleError, t)}</p> : null}
        </div>

        <div className="mt-5">
          <Label htmlFor="found-age" className="text-sm font-bold">{t("forms.common.ageOptional")} <span className="font-normal text-muted-foreground">{t("forms.common.optional")}</span></Label>
          <p id="found-age-help" className="mt-1 text-xs text-muted-foreground">{t("forms.common.ageHelp")}</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div><Input id="found-age" name="approxAge" type="text" inputMode="numeric" value={approxAge}
              aria-describedby={approxAgeError ? "found-age-help found-age-error" : "found-age-help"}
              aria-invalid={approxAgeError ? true : undefined} onChange={(event) => onApproxAgeChange(event.target.value)}
              onBlur={() => markValidated("approxAge", "ageUnit")} className="h-13 rounded-full border-border px-5" placeholder={t("forms.found.agePlaceholder")} />
              {approxAgeError ? <p id="found-age-error" className="mt-2 text-sm font-semibold text-destructive">{translateReportMessage(approxAgeError, t)}</p> : null}</div>
            <div><Label htmlFor="found-age-unit" className="sr-only">{t("forms.common.ageUnit")}</Label><div className="relative">
              <select id="found-age-unit" name="ageUnit" value={ageUnit} aria-invalid={ageUnitError ? true : undefined}
                aria-describedby={ageUnitError ? "found-age-help found-age-unit-error" : "found-age-help"}
                onChange={(event) => {
                  if (event.target.value === "" || event.target.value === "MONTHS" || event.target.value === "YEARS") {
                    onAgeUnitChange(event.target.value);
                    if (approxAge.trim() !== "") markValidated("approxAge", "ageUnit");
                  }
                }}
                onBlur={() => markValidated("approxAge", "ageUnit")} className="h-13 w-full appearance-none rounded-full border border-border bg-card px-5 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-ring/15">
                <option value="">{t("forms.common.selectUnit")}</option><option value="MONTHS">{t("forms.common.months")}</option><option value="YEARS">{t("forms.common.years")}</option>
              </select><ChevronDown className="pointer-events-none absolute right-5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </div>{ageUnitError ? <p id="found-age-unit-error" className="mt-2 text-sm font-semibold text-destructive">{translateReportMessage(ageUnitError, t)}</p> : null}</div>
          </div>
        </div>

        <div className="mt-5">
          <Label htmlFor="found-description" className="text-sm font-bold">{t("forms.common.description")}</Label>
          <textarea id="found-description" name="description" aria-label={t("forms.common.description")} value={description} required
            aria-describedby={descriptionError ? "found-description-hint found-description-error" : "found-description-hint"}
            aria-invalid={descriptionError ? true : undefined} onChange={(event) => onDescriptionChange(event.target.value)} onBlur={() => markValidated("description")}
            className="mt-2 min-h-32 w-full resize-y rounded-3xl border border-border bg-card px-5 py-4 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-ring/15"
            placeholder={t("forms.found.descriptionPlaceholder")} />
          <div id="found-description-hint" className="mt-2 flex justify-between px-1 text-xs text-muted-foreground"><span>{t("forms.found.descriptionHint")}</span><span>{t("forms.common.characterCount", { count: description.length })}</span></div>
          {descriptionError ? <p id="found-description-error" className="mt-2 text-sm font-semibold text-destructive">{translateReportMessage(descriptionError, t)}</p> : null}
        </div>
        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl bg-accent p-4 text-sm leading-relaxed">
          <input type="checkbox" checked={isSafekeeping} onChange={(event) => onSafekeepingChange(event.target.checked)} className="mt-1 size-4 accent-primary" />
          <span><strong className="block font-bold">{t("forms.found.safekeeping")}</strong><span className="text-muted-foreground">{t("forms.found.safekeepingHelp")}</span></span>
        </label>
      </section>

      <section className={cn(card, "mt-4 p-5 sm:p-7")} aria-labelledby="found-when-title">
        <CardHeading id="found-when-title" Icon={MapPin} title={t("forms.found.whenTitle")} subtitle={t("forms.found.whenSubtitle")} tint="blue" />
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div><Label htmlFor="found-date" className="text-sm font-bold">{t("forms.found.dateFound")}</Label><div className="relative mt-2">
            <CalendarDays className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input id="found-date" name="foundDate" type="date" value={foundDate} required aria-invalid={foundDateError ? true : undefined}
              onChange={(event) => onFoundDateChange(event.target.value)} onBlur={() => markValidated("foundDate", "foundTime")} className="h-13 rounded-full border-border pl-11" />
          </div>{foundDateError ? <p className="mt-2 text-sm font-semibold text-destructive">{translateReportMessage(foundDateError, t)}</p> : null}</div>
          <div><Label htmlFor="found-time" className="text-sm font-bold">{t("forms.found.approxTime")}</Label><div className="relative mt-2">
            <Clock3 className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input id="found-time" name="foundTime" type="time" value={foundTime} required aria-invalid={foundTimeError ? true : undefined}
              onChange={(event) => onFoundTimeChange(event.target.value)} onBlur={() => markValidated("foundDate", "foundTime")} className="h-13 rounded-full border-border pl-11" />
          </div>{foundTimeError ? <p className="mt-2 text-sm font-semibold text-destructive">{translateReportMessage(foundTimeError, t)}</p> : null}</div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{dateHelpText ?? t("forms.common.foundDateHelp")}</p>
          <fieldset className="mt-6" aria-invalid={locationError ? true : undefined} aria-describedby={locationError ? "found-location-error" : undefined} onBlur={() => markValidated("location")}>
          <legend className="text-sm font-bold">{t("forms.found.foundLocation")}</legend>
          <div className="mt-3"><LocationMapPicker selectedLocation={location} searchRadiusKm={searchRadiusKm} maxSearchRadiusKm={maxSearchRadiusKm} reportType="found" onLocationChange={onLocationSelected} /></div>
          {currentLocation ? <CurrentLocationButton isLoading={currentLocation.isLoading} error={currentLocation.error} onRequest={currentLocation.onRequest} /> : null}
          <p className="mt-2 text-xs text-muted-foreground">{t("forms.common.locationApproximate")}</p>
          {locationError ? <p id="found-location-error" className="mt-2 text-sm font-semibold text-destructive">{translateReportMessage(locationError, t)}</p> : null}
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
