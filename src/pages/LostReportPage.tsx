import { useEffect, useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { card } from "@/lib/ui";
import { cn } from "@/lib/utils";
import {
  normalizeSearchRadiusKm,
  type Coordinates,
} from "@/components/reports/locationValidation";

const animalTypes = [
  { label: "Dog", Icon: Dog },
  { label: "Cat", Icon: Cat },
  { label: "Bird", Icon: Bird },
  { label: "Other", Icon: Rabbit },
];

const radiusOptions = [1, 5, 10, 20] as const;

export function LostReportPage() {
  const [selectedLocation, setSelectedLocation] = useState<Coordinates | null>(null);
  const [searchRadiusKm, setSearchRadiusKm] = useState<number | null>(null);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Report a lost pet · RASTRO";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <PageContainer
      className="max-w-3xl pb-[var(--mobile-actions-offset)] pt-5 sm:pt-8 md:pb-16 [--mobile-actions-offset:calc(5.5rem+env(safe-area-inset-bottom))]"
    >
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

      <section className={cn(card, "mt-5 p-5 sm:p-7")} aria-labelledby="photos-title">
        <CardHeading Icon={Camera} title="Add a photo" subtitle="A clear face shot helps neighbours recognise them." optional />
        <div className="mt-5 flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-primary/30 bg-accent/40 px-4 py-8 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ImagePlus className="size-6" aria-hidden="true" />
          </span>
          <strong className="mt-3 font-heading text-lg">Upload a photo</strong>
          <span className="mt-1 text-sm text-muted-foreground">Drag it here or tap to choose · JPG or PNG</span>
          <button type="button" disabled className="mt-4 rounded-full border border-border bg-card px-4 py-2 text-sm font-bold text-primary disabled:cursor-not-allowed disabled:opacity-70">
            Choose from gallery
          </button>
        </div>
      </section>

      <section className={cn(card, "mt-4 p-5 sm:p-7")} aria-labelledby="details-title">
        <CardHeading Icon={PawPrint} title="About your pet" subtitle="The more details, the faster they&apos;re spotted." tint="yellow" />
        <fieldset className="mt-6">
          <legend className="mb-2 text-sm font-bold">Animal type</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {animalTypes.map(({ label, Icon }, index) => (
              <label key={label} className="group cursor-pointer">
                <input className="peer sr-only" type="radio" name="animalType" value={label.toUpperCase()} defaultChecked={index === 0} />
                <span className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-2 py-3 text-sm font-bold transition peer-checked:border-primary peer-checked:bg-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
                  <span className="flex size-10 items-center justify-center rounded-full bg-accent text-muted-foreground transition group-has-[:checked]:bg-primary group-has-[:checked]:text-primary-foreground">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  {label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-5">
          <Label htmlFor="report-title" className="text-sm font-bold">Report title</Label>
          <Input id="report-title" name="title" maxLength={150} className="mt-2 h-13 rounded-full border-border px-5" placeholder="e.g. Luna, golden retriever with a red collar" />
          <div className="mt-2 flex justify-between px-1 text-xs text-muted-foreground"><span>Include name, breed or a key feature</span><span>0/150</span></div>
        </div>

        <div className="mt-5">
          <Label htmlFor="approx-age" className="text-sm font-bold">Approximate age <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <div className="relative mt-2">
            <select id="approx-age" name="approxAge" className="h-13 w-full appearance-none rounded-full border border-border bg-card px-5 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-ring/15">
              <option value="">Select an age</option>
              <option value="under-one">Puppy / kitten (under 1 year)</option>
              <option value="young">Young (1–3 years)</option>
              <option value="adult">Adult (4–8 years)</option>
              <option value="senior">Senior (9+ years)</option>
              <option value="unknown">Not sure</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-5">
          <Label htmlFor="description" className="text-sm font-bold">Description</Label>
          <textarea id="description" name="description" className="mt-2 min-h-32 w-full resize-y rounded-3xl border border-border bg-card px-5 py-4 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-ring/15" placeholder="Colour, markings, collar, personality... Is she shy with strangers? Does he come to a whistle?" />
          <div className="mt-2 flex justify-between px-1 text-xs text-muted-foreground"><span>Kind details help people approach safely</span><span>0 characters</span></div>
        </div>

        <aside className="mt-5 flex gap-3 rounded-3xl bg-success/10 p-4" aria-label="Community tip">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-success"><Sparkles className="size-4" aria-hidden="true" /></span>
          <p className="text-sm leading-relaxed text-muted-foreground"><strong className="block font-heading text-foreground">A little tip from the community</strong>Mention how your pet reacts to strangers. It helps neighbours know whether to approach or simply share a sighting.</p>
        </aside>
      </section>

      <section className={cn(card, "mt-4 p-5 sm:p-7")} aria-labelledby="when-title">
        <CardHeading Icon={MapPin} title="When and where" subtitle="Where you last saw them sets the alert area." tint="blue" />
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div><Label htmlFor="lost-date" className="text-sm font-bold">Date lost</Label><div className="relative mt-2"><CalendarDays className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /><Input id="lost-date" type="date" className="h-13 rounded-full border-border pl-11" /></div></div>
          <div><Label htmlFor="lost-time" className="text-sm font-bold">Approx. time <span className="font-normal text-muted-foreground">(optional)</span></Label><div className="relative mt-2"><Clock3 className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /><Input id="lost-time" type="time" className="h-13 rounded-full border-border pl-11" /></div></div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Can&apos;t be in the future</p>
        <div className="mt-3 flex flex-wrap gap-2" aria-label="Quick date">
          {['Today', 'Yesterday', '2 days ago'].map((label) => <button key={label} type="button" className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold">{label}</button>)}
        </div>
        <fieldset className="mt-6">
          <legend className="text-sm font-bold">Last seen place</legend>
          <div className="mt-3 flex flex-wrap gap-2" aria-label="Neighbourhood">
            {['Retiro', 'Chamberí', 'Lavapiés', 'Malasaña'].map((place) => <button key={place} type="button" className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-bold">{place}</button>)}
          </div>
          <div className="mt-3">
            <LocationMapPicker
              selectedLocation={selectedLocation}
              searchRadiusKm={searchRadiusKm}
              onLocationChange={setSelectedLocation}
            />
          </div>
          <button type="button" disabled className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-border bg-card text-sm font-extrabold text-info disabled:cursor-not-allowed disabled:opacity-80"><MapPin className="size-4" aria-hidden="true" />Use my current location</button>
          <p className="mt-2 text-xs text-muted-foreground">Only an approximate area is shown publicly</p>
        </fieldset>
        <fieldset
          className="mt-6"
          role="radiogroup"
          aria-label="Search radius"
          aria-describedby="radius-description"
        >
          <legend className="text-sm font-bold">Search radius</legend>
          <p id="radius-description" className="mt-1 text-xs text-muted-foreground">
            {searchRadiusKm === null
              ? "Choose a radius to alert nearby neighbours."
              : `Neighbours within ${searchRadiusKm} km get alerted`}
          </p>
          <div className="mt-2 grid grid-cols-4 gap-1 rounded-full border border-border bg-card p-1">
            {radiusOptions.map((radius) => (
              <label key={radius} className="cursor-pointer">
                <input
                  className="peer sr-only"
                  type="radio"
                  name="searchRadiusKm"
                  value={radius}
                  checked={searchRadiusKm === radius}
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
        </fieldset>
      </section>

      <div
        role="group"
        aria-label="Report actions"
        className="fixed inset-x-0 bottom-[var(--mobile-actions-offset)] z-20 bg-gradient-to-t from-background via-background/95 to-transparent px-4 pb-5 pt-8 sm:px-6 lg:bottom-0"
      >
        <div className="mx-auto flex max-w-3xl gap-2">
          <button type="button" disabled className="h-13 rounded-full border border-border bg-card px-5 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-70">Save draft</button>
          <button type="button" disabled className="h-13 flex-1 rounded-full bg-primary text-base font-extrabold text-primary-foreground shadow-[var(--shadow-lift)] disabled:cursor-not-allowed disabled:opacity-70">Continue</button>
        </div>
        <p className="mt-2 text-center text-xs text-muted-foreground">Your contact details stay private until you choose to share them</p>
      </div>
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
