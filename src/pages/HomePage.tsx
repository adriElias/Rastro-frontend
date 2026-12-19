import { FinalCta, HowItWorks, RecentlyFound, RecentlyLost, SuccessStories } from "@/components/landing/sections";
import { Hero } from "@/components/landing/hero";
import { MapPlaceholder } from "@/components/landing/map-placeholder";

export function HomePage() {
  return (
    <>
      <Hero />
      <RecentlyLost />
      <RecentlyFound />
      <MapPlaceholder />
      <HowItWorks />
      <SuccessStories />
      <FinalCta />
    </>
  );
}
