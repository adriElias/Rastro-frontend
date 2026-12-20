import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Loader2, RotateCw, Save } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import type { AuthContextValue } from "@/auth/AuthContext";
import { Field } from "@/components/auth/field";
import {
  normalizeProfilePhoneNumber,
  validateProfileName,
  validateProfilePhoneNumber,
  type UserProfileField,
} from "@/components/auth/userProfileValidation";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/layout/page-parts";
import { card } from "@/lib/ui";
import { cn } from "@/lib/utils";
import {
  getUserProfile,
  updateUserProfile,
  UserProfileApiError,
  type UserProfile,
} from "@/services/userProfile";

type ProfileValues = Pick<UserProfile, "name" | "lastName" | "email" | "phoneNumber">;
type ProfileErrors = Partial<Record<UserProfileField, string>>;

const EMPTY_PROFILE: ProfileValues = {
  name: "",
  lastName: "",
  email: "",
  phoneNumber: null,
};

export function ProfilePage() {
  const authSession = useAuth();
  const authSessionRef = useRef(authSession);
  useLayoutEffect(() => {
    authSessionRef.current = authSession;
  }, [authSession]);
  const pendingRequestsRef = useRef(new Set<AbortController>());
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadedSession, setLoadedSession] = useState<AuthContextValue | null>(null);
  const [values, setValues] = useState<ProfileValues>(EMPTY_PROFILE);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [requestError, setRequestError] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const requestSession = authSession;
    const controller = new AbortController();
    const pendingRequests = pendingRequestsRef.current;
    let active = true;
    pendingRequests.add(controller);

    if (!requestSession.hasAccessToken) {
      return () => {
        active = false;
        controller.abort();
        pendingRequests.delete(controller);
      };
    }

    void getUserProfile(controller.signal)
      .then((profile) => {
        if (!active || authSessionRef.current !== requestSession) return;
        setValues({ ...profile, phoneNumber: profile.phoneNumber ?? "" });
        setLoadedSession(requestSession);
        setLoadState("ready");
        setErrors({});
        setRequestError(undefined);
        setSuccess(false);
        setIsSaving(false);
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted || authSessionRef.current !== requestSession) return;
        setLoadedSession(requestSession);
        setLoadState("error");
        setIsSaving(false);
        setRequestError(error instanceof Error ? error.message : "Unable to load your profile.");
      })
      .finally(() => {
        pendingRequests.delete(controller);
      });

    return () => {
      active = false;
      for (const pendingController of pendingRequests) pendingController.abort();
      pendingRequests.clear();
    };
  }, [authSession, loadAttempt]);

  function updateField(field: "name" | "lastName" | "phoneNumber", value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setRequestError(undefined);
    setSuccess(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || loadState !== "ready" || loadedSession !== authSession) return;

    const nextErrors: ProfileErrors = {};
    const nameError = validateProfileName(values.name, "Name");
    const lastNameError = validateProfileName(values.lastName, "Last name");
    const phoneNumberError = validateProfilePhoneNumber(values.phoneNumber ?? "");
    if (nameError) nextErrors.name = nameError;
    if (lastNameError) nextErrors.lastName = lastNameError;
    if (phoneNumberError) nextErrors.phoneNumber = phoneNumberError;
    setErrors(nextErrors);
    setRequestError(undefined);
    setSuccess(false);
    if (Object.keys(nextErrors).length > 0) return;

    const requestSession = authSession;
    const controller = new AbortController();
    pendingRequestsRef.current.add(controller);
    setIsSaving(true);
    try {
      const updatedProfile = await updateUserProfile({
        name: values.name,
        lastName: values.lastName,
        phoneNumber: normalizeProfilePhoneNumber(values.phoneNumber ?? ""),
      }, controller.signal);
      if (controller.signal.aborted || authSessionRef.current !== requestSession) return;
      setValues({ ...updatedProfile, phoneNumber: updatedProfile.phoneNumber ?? "" });
      setLoadedSession(requestSession);
      setSuccess(true);
    } catch (error) {
      if (controller.signal.aborted || authSessionRef.current !== requestSession) return;
      if (error instanceof UserProfileApiError && error.fieldErrors.length > 0) {
        const serverErrors: ProfileErrors = {};
        for (const fieldError of error.fieldErrors) {
          if (fieldError.field === "name" || fieldError.field === "lastName" || fieldError.field === "phoneNumber") {
            serverErrors[fieldError.field] = fieldError.message;
          }
        }
        setErrors(serverErrors);
      }
      setRequestError(error instanceof Error ? error.message : "Unable to save your profile.");
    } finally {
      pendingRequestsRef.current.delete(controller);
      if (!controller.signal.aborted && authSessionRef.current === requestSession) setIsSaving(false);
    }
  }

  const isCurrentSessionLoaded = loadedSession === authSession;
  const visibleLoadState = !authSession.hasAccessToken
    ? "error"
    : isCurrentSessionLoaded ? loadState : "loading";
  const visibleRequestError = authSession.hasAccessToken
    ? requestError
    : "Please log in to view your profile.";

  return (
    <PageContainer className="max-w-3xl py-8 sm:py-12">
      <PageHeader
        eyebrow="Your account"
        title="My profile"
        description="Keep your personal information up to date."
      />

      {visibleLoadState === "loading" ? (
        <p role="status" className={cn(card, "mt-8 flex items-center gap-3 p-6 text-muted-foreground")}>
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          Loading your profile…
        </p>
      ) : null}

      {visibleLoadState === "error" ? (
        <section className={cn(card, "mt-8 p-6")}>
          <p role="alert" className="text-sm font-semibold text-destructive">{visibleRequestError}</p>
          {authSession.hasAccessToken ? (
            <Button
              type="button"
              variant="outline"
              className="mt-5"
              onClick={() => {
                setLoadedSession(null);
                setRequestError(undefined);
                setLoadAttempt((attempt) => attempt + 1);
              }}
            >
              <RotateCw aria-hidden="true" />Try again
            </Button>
          ) : null}
        </section>
      ) : null}

      {visibleLoadState === "ready" ? (
        <form onSubmit={handleSubmit} noValidate aria-busy={isSaving} className={cn(card, "mt-8 p-5 sm:p-8")}>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Name"
              name="name"
              autoComplete="given-name"
              value={values.name}
              error={errors.name}
              required
              onChange={(event) => updateField("name", event.currentTarget.value)}
            />
            <Field
              label="Last name"
              name="lastName"
              autoComplete="family-name"
              value={values.lastName}
              error={errors.lastName}
              required
              onChange={(event) => updateField("lastName", event.currentTarget.value)}
            />
            <Field
              className="sm:col-span-2"
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              value={values.email}
              readOnly
              hint={<span className="text-xs font-medium text-muted-foreground">Read only</span>}
            />
            <Field
              className="sm:col-span-2"
              label="Phone number (optional)"
              name="phoneNumber"
              type="tel"
              autoComplete="tel"
              value={values.phoneNumber ?? ""}
              error={errors.phoneNumber}
              onChange={(event) => updateField("phoneNumber", event.currentTarget.value)}
            />
          </div>

          {requestError ? (
            <p role="alert" className="mt-5 rounded-2xl bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive">
              {requestError}
            </p>
          ) : null}
          {success ? (
            <p role="status" className="mt-5 rounded-2xl bg-secondary/50 px-4 py-3 text-sm font-semibold text-secondary-foreground">
              Profile updated successfully.
            </p>
          ) : null}

          <div className="mt-7 flex justify-end">
            <Button type="submit" size="lg" disabled={isSaving}>
              {isSaving ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
              {isSaving ? "Saving changes…" : "Save changes"}
            </Button>
          </div>
        </form>
      ) : null}
    </PageContainer>
  );
}
