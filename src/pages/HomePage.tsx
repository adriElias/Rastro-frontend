import { FinalCta, HowItWorks, RecentlyLost, SuccessStories } from "@/components/landing/sections";
import { Hero } from "@/components/landing/hero";
import { MapPlaceholder } from "@/components/landing/map-placeholder";

export function HomePage() {
  return (
    <>
      <Hero />
      <RecentlyLost />
      <MapPlaceholder />
      <HowItWorks />
      <SuccessStories />
      <FinalCta />
    </>
  );
}
