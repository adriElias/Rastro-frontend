import { type ChangeEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Camera, ImagePlus } from "lucide-react";
import { validateImageMetadata } from "@/components/reports/imageValidation";
import { LayeredPhoto } from "@/components/reports/LayeredPhoto";
import { useTranslation } from "react-i18next";
import { translateReportMessage } from "@/components/reports/reportTranslations";

type ImageResource = { id: number; file: File; objectUrl: string };

type ReportPhotoFieldProps = {
  value: File | null;
  onFileChange: (file: File | null) => void;
  onPendingChange?: (pending: boolean) => void;
};

export function ReportPhotoField({ value, onFileChange, onPendingChange }: ReportPhotoFieldProps) {
  const { t } = useTranslation("reports");
  const [accepted, setAccepted] = useState<ImageResource | null>(null);
  const [candidate, setCandidate] = useState<ImageResource | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextIdRef = useRef(0);
  const currentCandidateRef = useRef<number | null>(null);
  const ownedUrlsRef = useRef(new Map<number, string>());

  const handleSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    currentCandidateRef.current = null;
    setCandidate(null);
    onPendingChange?.(false);
    const validation = validateImageMetadata(file);
    if (validation.valid === false) {
      setFeedback(accepted ? `Your replacement was rejected: ${validation.message} Your previous photo was kept.` : validation.message);
      setCandidate(null);
      currentCandidateRef.current = null;
      onPendingChange?.(false);
      return;
    }
    let objectUrl: string;
    try {
      objectUrl = URL.createObjectURL(file);
    } catch {
      onPendingChange?.(false);
      setFeedback(accepted ? "Could not prepare the replacement photo preview. Your previous photo was kept." : "Could not prepare the photo preview.");
      return;
    }
    const resource = { id: ++nextIdRef.current, file, objectUrl };
    ownedUrlsRef.current.set(resource.id, objectUrl);
      currentCandidateRef.current = resource.id;
      setCandidate(resource);
      onPendingChange?.(true);
    setFeedback(null);
  };

  const acceptCandidate = (resource: ImageResource) => {
    if (currentCandidateRef.current !== resource.id) return;
    currentCandidateRef.current = null;
    setAccepted(resource);
    setCandidate(null);
    onPendingChange?.(false);
    setFeedback(null);
    onFileChange(resource.file);
  };

  const rejectCandidate = (resource: ImageResource) => {
    if (currentCandidateRef.current !== resource.id) return;
    currentCandidateRef.current = null;
    setCandidate(null);
    onPendingChange?.(false);
    setFeedback(accepted ? "The replacement preview could not be loaded. Your previous photo was kept." : "Could not load the photo preview.");
  };

  const cancelCandidate = () => {
    currentCandidateRef.current = null;
    setCandidate(null);
    onPendingChange?.(false);
    inputRef.current?.focus();
  };

  const removePhoto = () => {
    currentCandidateRef.current = null;
    setAccepted(null);
    setCandidate(null);
    onPendingChange?.(false);
    setFeedback(null);
    onFileChange(null);
    inputRef.current?.focus();
  };

  useLayoutEffect(() => {
    const active = new Set([accepted?.id, candidate?.id]);
    for (const [id, url] of ownedUrlsRef.current) {
      if (!active.has(id)) {
        ownedUrlsRef.current.delete(id);
        URL.revokeObjectURL(url);
      }
    }
  }, [accepted, candidate]);

  useEffect(() => () => {
    currentCandidateRef.current = null;
    for (const url of ownedUrlsRef.current.values()) URL.revokeObjectURL(url);
    ownedUrlsRef.current.clear();
  }, []);

  return (
    <section className="mt-5 rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] sm:p-7" aria-labelledby="found-photo-title">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Camera className="size-5" aria-hidden="true" /></span>
        <div><h2 id="found-photo-title" className="text-xl font-bold">{t("forms.photo.title")} <span className="text-sm font-normal text-muted-foreground">{t("forms.photo.optional")}</span></h2><p className="text-sm text-muted-foreground">{t("forms.photo.description")}</p></div>
      </div>
      <div className="mt-5 flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-primary/30 bg-accent/40 px-4 py-8 text-center">
        {!accepted && !candidate ? <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary"><ImagePlus className="size-6" aria-hidden="true" /></span> : null}
        <strong className="mt-3 font-heading text-lg">{t("forms.photo.upload")}</strong>
        <span id="found-image-help" className="mt-1 text-sm text-muted-foreground">{t("forms.photo.help")}</span>
        <input ref={inputRef} id="found-report-photo" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          aria-label={accepted ? t("forms.photo.replace") : t("forms.photo.choose")}
          aria-describedby={feedback ? "found-image-help found-image-error" : "found-image-help"}
          aria-invalid={feedback ? true : undefined} onChange={handleSelection} className="peer sr-only" />
        <label htmlFor="found-report-photo" className="mt-4 cursor-pointer rounded-full border border-border bg-card px-4 py-2 text-sm font-bold text-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
          {accepted ? t("forms.photo.replace") : t("forms.photo.choose")}
        </label>
          {accepted || candidate ? <div className="mt-4 w-full">
            <div className="relative h-56 w-full overflow-hidden rounded-2xl bg-card">
            {[candidate, accepted].filter((resource): resource is ImageResource => resource !== null).map((resource) => {
              const isCandidate = resource.id === candidate?.id;
              return <LayeredPhoto key={resource.id} resetKey={String(resource.id)} src={resource.objectUrl}
                alt={isCandidate ? "" : `Selected photo: ${resource.file.name}`}
                foregroundAriaHidden={isCandidate}
                backgroundEnabled={!isCandidate}
                onLoad={isCandidate ? () => acceptCandidate(resource) : undefined}
                onError={isCandidate ? () => rejectCandidate(resource) : undefined}
                className={isCandidate ? "opacity-0" : undefined} />;
            })}
            </div>
            {accepted ? <p className="mt-2 text-sm font-semibold" role="status">{t("forms.photo.accepted", { name: accepted.file.name })}</p> : null}
          {candidate ? <p role="status" className="mt-2 text-sm text-muted-foreground">{t("forms.photo.loading", { name: candidate.file.name })}</p> : null}
          {accepted && candidate ? <button type="button" onClick={cancelCandidate} className="mt-2 rounded-full px-2 py-1 text-sm font-bold text-primary underline">{t("forms.photo.cancelReplacement")}</button> : null}
          <button type="button" onClick={removePhoto} className="mt-2 rounded-full px-2 py-1 text-sm font-bold text-primary underline">{t("forms.photo.remove")}</button>
        </div> : null}
        {feedback ? <p id="found-image-error" role="alert" className="mt-3 text-sm font-semibold text-destructive">{translateReportMessage(feedback, t)}</p> : null}
      </div>
      <span className="sr-only" aria-live="polite">{value?.name ?? t("forms.photo.noSelection")}</span>
    </section>
  );
}
