import { PawPrint } from "lucide-react";

type ReportHeroImageProps = {
  src: string;
  alt: string;
  status: string;
  captionTitle: string;
  captionDescription: string;
};

export function ReportHeroImage({ src, alt, status, captionTitle, captionDescription }: ReportHeroImageProps) {
  return (
    <figure className="relative mb-5 overflow-hidden rounded-3xl border border-border bg-accent shadow-[var(--shadow-soft)]">
      <img src={src} alt={alt} className="block aspect-[16/8.4] w-full object-cover" />
      <div className="absolute right-3 top-3 flex items-center gap-2 rounded-full border border-white/70 bg-white/60 px-3 py-2 text-xs font-bold shadow-sm backdrop-blur-md">
        <span className="size-2 rounded-full bg-success shadow-[0_0_0_3px_rgb(76_170_106/20%)]" />
        <span>{status}</span>
      </div>
      <figcaption className="absolute bottom-3 left-3 flex items-center gap-2 rounded-2xl bg-card px-3 py-2 shadow-lg">
        <span className="flex size-8 items-center justify-center rounded-full bg-success/15 text-success">
          <PawPrint className="size-4" aria-hidden="true" />
        </span>
        <span>
          <strong className="block text-sm font-extrabold">{captionTitle}</strong>
          <span className="text-xs text-muted-foreground">{captionDescription}</span>
        </span>
      </figcaption>
    </figure>
  );
}
