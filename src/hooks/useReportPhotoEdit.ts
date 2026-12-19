import { type ChangeEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { validateImageMetadata } from "@/components/reports/imageValidation";
import type { ReportPhotoAction } from "@/components/reports/reportPhotoAction";

export type EditImageResource = { id: number; file: File; objectUrl: string };
export type EditImageSelection = {
  accepted: EditImageResource | null;
  candidate: EditImageResource | null;
  feedback: string | null;
};

const emptySelection = (): EditImageSelection => ({ accepted: null, candidate: null, feedback: null });

export function useReportPhotoEdit() {
  const [imageSelection, setImageSelection] = useState<EditImageSelection>(emptySelection);
  const [photoAction, setPhotoAction] = useState<ReportPhotoAction>("KEEP");
  const inputRef = useRef<HTMLInputElement>(null);
  const nextIdRef = useRef(0);
  const currentCandidateIdRef = useRef<number | null>(null);
  const ownedObjectUrlsRef = useRef(new Map<number, string>());

  const handleImageSelection = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    currentCandidateIdRef.current = null;
    const validation = validateImageMetadata(file);
    if (validation.valid === false) {
      setImageSelection((current) => ({ ...current, candidate: null,
        feedback: current.accepted
          ? `Your replacement was rejected: ${validation.message} Your previous photo was kept.`
          : validation.message }));
      return;
    }
    let objectUrl: string;
    try { objectUrl = URL.createObjectURL(file); }
    catch {
      setImageSelection((current) => ({ ...current, candidate: null,
        feedback: current.accepted
          ? "Could not prepare the replacement photo preview. Your previous photo was kept."
          : "Could not prepare the photo preview." }));
      return;
    }
    const candidate = { id: ++nextIdRef.current, file, objectUrl };
    ownedObjectUrlsRef.current.set(candidate.id, objectUrl);
    currentCandidateIdRef.current = candidate.id;
    setImageSelection((current) => ({ ...current, candidate, feedback: null }));
  }, []);

  const handleCandidateLoad = useCallback((candidate: EditImageResource) => {
    if (currentCandidateIdRef.current !== candidate.id) return;
    currentCandidateIdRef.current = null;
    setImageSelection((current) => current.candidate?.id === candidate.id
      ? { accepted: candidate, candidate: null, feedback: null } : current);
    setPhotoAction("REPLACE");
  }, []);

  const handleCandidateError = useCallback((candidate: EditImageResource) => {
    if (currentCandidateIdRef.current !== candidate.id) return;
    currentCandidateIdRef.current = null;
    setImageSelection((current) => current.candidate?.id === candidate.id
      ? { ...current, candidate: null, feedback: current.accepted
        ? "The replacement preview could not be loaded. Your previous photo was kept."
        : "Could not load the photo preview." } : current);
  }, []);

  const cancelImageReplacement = useCallback(() => {
    currentCandidateIdRef.current = null;
    setImageSelection((current) => ({ ...current, candidate: null, feedback: null }));
    inputRef.current?.focus();
  }, []);

  const stagePhotoAction = useCallback((action: ReportPhotoAction) => {
    currentCandidateIdRef.current = null;
    setImageSelection(emptySelection());
    setPhotoAction(action);
    inputRef.current?.focus();
  }, []);

  const reset = useCallback(() => {
    currentCandidateIdRef.current = null;
    setImageSelection(emptySelection());
    setPhotoAction("KEEP");
  }, []);

  useLayoutEffect(() => {
    const active = new Map<number, string>();
    if (imageSelection.accepted) active.set(imageSelection.accepted.id, imageSelection.accepted.objectUrl);
    if (imageSelection.candidate) active.set(imageSelection.candidate.id, imageSelection.candidate.objectUrl);
    for (const [id, url] of ownedObjectUrlsRef.current) {
      if (active.get(id) !== url) {
        ownedObjectUrlsRef.current.delete(id);
        URL.revokeObjectURL(url);
      }
    }
  }, [imageSelection]);

  useEffect(() => () => {
    currentCandidateIdRef.current = null;
    for (const url of ownedObjectUrlsRef.current.values()) URL.revokeObjectURL(url);
    ownedObjectUrlsRef.current.clear();
  }, []);

  return { imageSelection, photoAction, setPhotoAction, inputRef, handleImageSelection,
    handleCandidateLoad, handleCandidateError, cancelImageReplacement, stagePhotoAction, reset };
}

export type ReportPhotoEditState = ReturnType<typeof useReportPhotoEdit>;
