import { Camera, ImagePlus } from "lucide-react";
import { LayeredPhoto } from "@/components/reports/LayeredPhoto";
import type { ReportPhotoEditState } from "@/hooks/useReportPhotoEdit";
import { cn } from "@/lib/utils";

type PhotoEditor = Pick<ReportPhotoEditState,
  "imageSelection" | "photoAction" | "inputRef" | "handleImageSelection" | "handleCandidateLoad"
  | "handleCandidateError" | "cancelImageReplacement" | "stagePhotoAction">;

type FoundReportEditPhotoFieldProps = {
  reportId: string;
  photoUrl: string | null;
  photoEditor: PhotoEditor;
};

export function FoundReportEditPhotoField({ reportId, photoUrl, photoEditor }: FoundReportEditPhotoFieldProps) {
  const { imageSelection, photoAction, inputRef, handleImageSelection, handleCandidateLoad,
    handleCandidateError, cancelImageReplacement, stagePhotoAction } = photoEditor;

  return (
    <section className="mt-5 rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] sm:p-7" aria-labelledby="found-photo-title">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Camera className="size-5" aria-hidden="true" /></span>
        <div><h2 id="found-photo-title" className="text-xl font-bold">Add a photo <span className="text-sm font-normal text-muted-foreground">(optional)</span></h2><p className="text-sm text-muted-foreground">A clear photograph helps the family recognise the animal.</p></div>
      </div>
      <div className="mt-5 flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-primary/30 bg-accent/40 px-4 py-8 text-center">
        {!photoUrl && photoAction !== "REPLACE" && !imageSelection.accepted && !imageSelection.candidate
          ? <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary"><ImagePlus className="size-6" aria-hidden="true" /></span> : null}
        <strong className="mt-3 font-heading text-lg">{photoUrl ? "Current photograph" : "Upload a photo"}</strong>
        <span id="found-image-help" className="mt-1 text-sm text-muted-foreground">JPG, PNG or WebP · Max. 5 MiB</span>
        <input ref={inputRef} id="found-report-photo" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          aria-label={photoUrl || imageSelection.accepted ? "Choose replacement photo" : "Add photo"}
          aria-describedby={imageSelection.feedback ? "found-image-help found-image-error" : "found-image-help"}
          aria-invalid={imageSelection.feedback ? true : undefined} onChange={handleImageSelection} className="peer sr-only" />
        <label htmlFor="found-report-photo" className="mt-4 cursor-pointer rounded-full border border-border bg-card px-4 py-2 text-sm font-bold text-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
          {photoUrl || imageSelection.accepted ? "Choose replacement photo" : "Choose from gallery"}
        </label>
        {photoUrl || imageSelection.accepted || imageSelection.candidate ? <div className="mt-4 w-full">
          <div className="relative h-56 w-full overflow-hidden rounded-2xl bg-card">
            {photoUrl && photoAction !== "REPLACE" ? <LayeredPhoto key={`${reportId}:${photoUrl}`} resetKey={reportId} src={photoUrl} alt="Existing found report photograph"
              className={cn(photoAction === "REMOVE" && "opacity-35")}
              backgroundClassName={photoAction === "REMOVE" ? "opacity-35" : undefined} /> : null}
            {photoAction === "REPLACE" && imageSelection.accepted ? <LayeredPhoto key={imageSelection.accepted.id} resetKey={reportId} src={imageSelection.accepted.objectUrl}
              alt={`Selected replacement photo: ${imageSelection.accepted.file.name}`} /> : null}
            {imageSelection.candidate ? <img src={imageSelection.candidate.objectUrl} alt="" aria-hidden="true"
              onLoad={() => handleCandidateLoad(imageSelection.candidate!)} onError={() => handleCandidateError(imageSelection.candidate!)}
              className="opacity-0" /> : null}
            {photoAction === "REMOVE" ? <span className="absolute inset-x-3 bottom-3 rounded-xl bg-card/95 p-2 text-center text-sm font-bold">This photograph will be removed when you save.</span> : null}
          </div>
          {imageSelection.accepted ? <p className="mt-2 text-sm font-semibold" role="status">Accepted photo: {imageSelection.accepted.file.name}</p> : null}
          {imageSelection.candidate ? <p role="status" className="mt-2 text-sm text-muted-foreground">Loading photo preview: {imageSelection.candidate.file.name}</p> : null}
        </div> : null}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {imageSelection.candidate && imageSelection.accepted ? <button type="button" onClick={cancelImageReplacement} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">Cancel replacement</button> : null}
          {photoUrl && photoAction !== "REMOVE" ? <button type="button" onClick={() => stagePhotoAction("REMOVE")} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">Remove photo</button> : null}
          {photoUrl && photoAction === "REMOVE" ? <button type="button" onClick={() => stagePhotoAction("KEEP")} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">Keep existing photo</button> : null}
          {photoAction === "REPLACE" ? <button type="button" onClick={() => stagePhotoAction("KEEP")} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">{photoUrl ? "Use original photo" : "Remove selected photo"}</button> : null}
        </div>
        {imageSelection.feedback ? <p id="found-image-error" role="alert" className="mt-3 text-sm font-semibold text-destructive">{imageSelection.feedback}</p> : null}
      </div>
    </section>
  );
}
