import type { AnimalType } from "@/components/reports/lostReportValidation";

export const DEFAULT_ANIMAL_IMAGES: Record<AnimalType, { src: string; label: string }> = {
  DOG: { src: "/images/pets/dog.jpeg", label: "dog" },
  CAT: { src: "/images/pets/cat.jpeg", label: "cat" },
  BIRD: { src: "/images/pets/bird.jpeg", label: "bird" },
  OTHER: { src: "/images/pets/other.jpeg", label: "non-specific animal" },
};
