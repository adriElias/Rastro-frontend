import { Expand, MapPinned } from "lucide-react";
import { Link } from "react-router";
import { Reveal } from "@/components/motion/reveal";
import { action } from "@/lib/ui";
import { CommunityMap } from "@/components/community-map/CommunityMap";

export function MapPlaceholder() {
  return (
    <section className="bg-muted/60 py-20">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.4fr] lg:px-8">
        <Reveal>
          <p className="text-sm font-extrabold uppercase tracking-widest text-primary">
            COMMUNITY MAP
          </p>
          <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">
            See what's happening on your street
          </h2>
          <p className="mt-3 text-pretty text-lg text-muted-foreground">
            Discover lost and found animals near your current location.
          </p>
          <ul className="mt-8 flex flex-col gap-3 text-sm font-semibold">
            <li className="flex items-center gap-3">
              <span className="size-3 rounded-full bg-primary" aria-hidden="true" />
              Lost reports
            </li>
            <li className="flex items-center gap-3">
              <span className="size-3 rounded-full bg-info" aria-hidden="true" />
              Found reports
            </li>
          </ul>
          <Link to="/map" className={`${action({ size: "lg" })} mt-8`}>
            <MapPinned aria-hidden="true" />
            Open full map
          </Link>
        </Reveal>

        <Reveal delay={120}>
          <div className="relative h-[420px] overflow-hidden rounded-[2rem] border-4 border-card bg-accent shadow-[var(--shadow-lift)] sm:h-[480px]">
            <CommunityMap compact />
            <Link to="/map" aria-label="Expand map"
              className="absolute right-3 top-3 z-[1000] flex size-11 items-center justify-center rounded-2xl border border-border bg-card/95 text-foreground shadow-[var(--shadow-soft)] outline-none focus-visible:ring-4 focus-visible:ring-ring/30 hover:text-primary">
              <Expand aria-hidden="true" className="size-5" />
              <span className="sr-only">Expand map</span>
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
