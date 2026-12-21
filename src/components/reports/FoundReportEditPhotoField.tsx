import { Camera, ImagePlus } from "lucide-react";
import { LayeredPhoto } from "@/components/reports/LayeredPhoto";
import type { ReportPhotoEditState } from "@/hooks/useReportPhotoEdit";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import { translateReportMessage } from "@/components/reports/reportTranslations";

type PhotoEditor = Pick<ReportPhotoEditState,
  "imageSelection" | "photoAction" | "inputRef" | "handleImageSelection" | "handleCandidateLoad"
  | "handleCandidateError" | "cancelImageReplacement" | "stagePhotoAction">;

type FoundReportEditPhotoFieldProps = {
  reportId: string;
  photoUrl: string | null;
  photoEditor: PhotoEditor;
};

export function FoundReportEditPhotoField({ reportId, photoUrl, photoEditor }: FoundReportEditPhotoFieldProps) {
  const { t } = useTranslation("reports");
  const { imageSelection, photoAction, inputRef, handleImageSelection, handleCandidateLoad,
    handleCandidateError, cancelImageReplacement, stagePhotoAction } = photoEditor;

  return (
    <section className="mt-5 rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] sm:p-7" aria-labelledby="found-photo-title">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Camera className="size-5" aria-hidden="true" /></span>
        <div><h2 id="found-photo-title" className="text-xl font-bold">{t("forms.photo.title")} <span className="text-sm font-normal text-muted-foreground">{t("forms.photo.optional")}</span></h2><p className="text-sm text-muted-foreground">{t("forms.photo.description")}</p></div>
      </div>
      <div className="mt-5 flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-primary/30 bg-accent/40 px-4 py-8 text-center">
        {!photoUrl && photoAction !== "REPLACE" && !imageSelection.accepted && !imageSelection.candidate
          ? <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary"><ImagePlus className="size-6" aria-hidden="true" /></span> : null}
        <strong className="mt-3 font-heading text-lg">{photoUrl ? t("forms.photo.current") : t("forms.photo.upload")}</strong>
        <span id="found-image-help" className="mt-1 text-sm text-muted-foreground">{t("forms.photo.help")}</span>
        <input ref={inputRef} id="found-report-photo" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          aria-label={photoUrl || imageSelection.accepted ? t("forms.photo.chooseReplacement") : t("forms.photo.addPhoto")}
          aria-describedby={imageSelection.feedback ? "found-image-help found-image-error" : "found-image-help"}
          aria-invalid={imageSelection.feedback ? true : undefined} onChange={handleImageSelection} className="peer sr-only" />
        <label htmlFor="found-report-photo" className="mt-4 cursor-pointer rounded-full border border-border bg-card px-4 py-2 text-sm font-bold text-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
          {photoUrl || imageSelection.accepted ? t("forms.photo.chooseReplacement") : t("forms.photo.choose")}
        </label>
        {photoUrl || imageSelection.accepted || imageSelection.candidate ? <div className="mt-4 w-full">
          <div className="relative h-56 w-full overflow-hidden rounded-2xl bg-card">
             {photoUrl && photoAction !== "REPLACE" ? <LayeredPhoto key={`${reportId}:${photoUrl}`} resetKey={reportId} src={photoUrl} alt={t("forms.photo.existingFoundAlt")}
              className={cn(photoAction === "REMOVE" && "opacity-35")}
              backgroundClassName={photoAction === "REMOVE" ? "opacity-35" : undefined} /> : null}
            {photoAction === "REPLACE" && imageSelection.accepted ? <LayeredPhoto key={imageSelection.accepted.id} resetKey={reportId} src={imageSelection.accepted.objectUrl}
               alt={t("forms.photo.selectedReplacement", { name: imageSelection.accepted.file.name })} /> : null}
            {imageSelection.candidate ? <img src={imageSelection.candidate.objectUrl} alt="" aria-hidden="true"
              onLoad={() => handleCandidateLoad(imageSelection.candidate!)} onError={() => handleCandidateError(imageSelection.candidate!)}
              className="opacity-0" /> : null}
            {photoAction === "REMOVE" ? <span className="absolute inset-x-3 bottom-3 rounded-xl bg-card/95 p-2 text-center text-sm font-bold">{t("forms.photo.removedOnSave")}</span> : null}
          </div>
           {imageSelection.accepted ? <p className="mt-2 text-sm font-semibold" role="status">{t("forms.photo.accepted", { name: imageSelection.accepted.file.name })}</p> : null}
           {imageSelection.candidate ? <p role="status" className="mt-2 text-sm text-muted-foreground">{t("forms.photo.loading", { name: imageSelection.candidate.file.name })}</p> : null}
        </div> : null}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {imageSelection.candidate && imageSelection.accepted ? <button type="button" onClick={cancelImageReplacement} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">{t("forms.photo.cancelReplacement")}</button> : null}
          {photoUrl && photoAction !== "REMOVE" ? <button type="button" onClick={() => stagePhotoAction("REMOVE")} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">{t("forms.photo.remove")}</button> : null}
          {photoUrl && photoAction === "REMOVE" ? <button type="button" onClick={() => stagePhotoAction("KEEP")} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">{t("forms.photo.keepExisting")}</button> : null}
          {photoAction === "REPLACE" ? <button type="button" onClick={() => stagePhotoAction("KEEP")} className="rounded-full px-3 py-2 text-sm font-bold text-primary underline underline-offset-2">{photoUrl ? t("forms.photo.useOriginal") : t("forms.photo.removeSelected")}</button> : null}
        </div>
        {imageSelection.feedback ? <p id="found-image-error" role="alert" className="mt-3 text-sm font-semibold text-destructive">{translateReportMessage(imageSelection.feedback, t)}</p> : null}
      </div>
    </section>
  );
}
