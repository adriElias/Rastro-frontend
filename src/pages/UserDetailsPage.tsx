import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Loader2, RotateCw } from "lucide-react";
import { Link, useParams } from "react-router";
import {
  normalizeProfilePhoneNumber,
  validateProfileName,
  validateProfilePhoneNumber,
} from "@/components/auth/userProfileValidation";
import {
  UserEditForm,
  type AdminProfileFieldErrors,
  type AdminProfileValues,
} from "@/components/admin/UserEditForm";
import {
  AccountStatusConfirmationDialog,
  type AccountStatusOperation,
} from "@/components/admin/AccountStatusConfirmationDialog";
import { PageContainer, PageHeader } from "@/components/layout/page-parts";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/auth/useAuth";
import {
  blockAdminUser,
  getAdminUser,
  updateAdminUser,
  AdminApiError,
  reactivateAdminUser,
  type AdminUserDetails,
} from "@/services/adminUsers";
import { card } from "@/lib/ui";
import { cn } from "@/lib/utils";

type LoadedUser = { key: string; user: AdminUserDetails };
type LoadFailure = { key: string; error: AdminApiError };

function formatRegistrationDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function UserDetailsPage() {
  const { id = "" } = useParams();
  const auth = useAuth();
  const [loadAttempt, setLoadAttempt] = useState(0);
  const requestKey = `${id}:${loadAttempt}`;
  const [loaded, setLoaded] = useState<LoadedUser | null>(null);
  const [loadFailure, setLoadFailure] = useState<LoadFailure | null>(null);
  const [values, setValues] = useState<AdminProfileValues>({ name: "", lastName: "", phoneNumber: null });
  const [errors, setErrors] = useState<AdminProfileFieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const [successMessage, setSuccessMessage] = useState<string>();
  const [statusOperation, setStatusOperation] = useState<AccountStatusOperation | null>(null);
  const [isStatusPending, setIsStatusPending] = useState(false);
  const [statusError, setStatusError] = useState<string>();
  const [statusSuccess, setStatusSuccess] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void getAdminUser(id, controller.signal)
      .then((user) => {
        if (!active || controller.signal.aborted) return;
        setLoaded({ key: requestKey, user });
        setLoadFailure(null);
        setValues({ name: user.name, lastName: user.lastName, phoneNumber: user.phoneNumber });
        setErrors({});
        setSaveError(undefined);
        setSuccessMessage(undefined);
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) return;
        setLoadFailure({
          key: requestKey,
          error: error instanceof AdminApiError ? error : new AdminApiError("Unable to load user details."),
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [id, requestKey]);

  const currentUser = loaded?.key === requestKey ? loaded.user : null;
  const currentFailure = loadFailure?.key === requestKey ? loadFailure.error : null;
  const isLoading = currentUser === null && currentFailure === null;

  function updateField(field: keyof AdminProfileValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setSaveError(undefined);
    setSuccessMessage(undefined);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentUser || isSaving) return;

    const nextErrors: AdminProfileFieldErrors = {};
    const nameError = validateProfileName(values.name, "Name");
    const lastNameError = validateProfileName(values.lastName, "Last name");
    const phoneNumberError = validateProfilePhoneNumber(values.phoneNumber ?? "");
    if (nameError) nextErrors.name = nameError;
    if (lastNameError) nextErrors.lastName = lastNameError;
    if (phoneNumberError) nextErrors.phoneNumber = phoneNumberError;
    setErrors(nextErrors);
    setSaveError(undefined);
    setSuccessMessage(undefined);
    if (Object.keys(nextErrors).length > 0) return;

    const controller = new AbortController();
    setIsSaving(true);
    try {
      const updated = await updateAdminUser(id, {
        name: values.name.trim(),
        lastName: values.lastName.trim(),
        phoneNumber: normalizeProfilePhoneNumber(values.phoneNumber ?? ""),
      }, controller.signal);
      setLoaded({ key: requestKey, user: updated });
      setValues({ name: updated.name, lastName: updated.lastName, phoneNumber: updated.phoneNumber });
      setSuccessMessage("Profile updated successfully.");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Unable to save user details. Please try again.");
    } finally {
      if (!controller.signal.aborted) setIsSaving(false);
    }
  }

  const cancelStatusChange = useCallback(() => {
    if (isStatusPending) return;
    setStatusOperation(null);
    setStatusError(undefined);
  }, [isStatusPending]);

  async function confirmStatusChange() {
    if (!currentUser || !statusOperation || isStatusPending) return;
    setIsStatusPending(true);
    setStatusError(undefined);
    setStatusSuccess(undefined);
    try {
      const result = statusOperation === "block"
        ? await blockAdminUser(currentUser.id)
        : await reactivateAdminUser(currentUser.id);
      setLoaded({ key: requestKey, user: { ...currentUser, accountStatus: result.accountStatus } });
      setStatusOperation(null);
      setStatusSuccess(result.changed
        ? (result.accountStatus === "BLOCKED" ? "Account deactivated." : "Account reactivated.")
        : (result.accountStatus === "BLOCKED" ? "Account is already deactivated." : "Account is already active."));
    } catch (error) {
      if (error instanceof AdminApiError && error.code === "SELF_BLOCKING") {
        setStatusError("You cannot deactivate your own account.");
      } else if (error instanceof AdminApiError && error.code === "LAST_ACTIVE_ADMIN") {
        setStatusError("The last active administrator cannot be deactivated.");
      } else {
        setStatusError(error instanceof Error ? error.message : "Unable to update account status. Please try again.");
      }
    } finally {
      setIsStatusPending(false);
    }
  }

  if (isLoading) {
    return (
      <PageContainer className="py-10 sm:py-12">
        <p role="status" className={cn(card, "flex items-center gap-3 p-5 text-muted-foreground")}>
          <Loader2 className="size-5 animate-spin" aria-hidden="true" /> Loading user details…
        </p>
      </PageContainer>
    );
  }

  if (currentFailure || !currentUser) {
    const missing = currentFailure?.status === 404;
    return (
      <PageContainer className="py-10 sm:py-12">
        <section className={cn(card, "p-5 sm:p-7")} role={missing ? "status" : "alert"}>
          <h1 className="text-2xl font-extrabold">{missing ? "User not found" : "User details could not be loaded"}</h1>
          <p className="mt-2 text-muted-foreground">
            {missing ? "This account may no longer be available." : currentFailure?.message ?? "Please try again."}
          </p>
          {!missing ? (
            <Button className="mt-5" type="button" variant="outline" onClick={() => setLoadAttempt((value) => value + 1)}>
              <RotateCw aria-hidden="true" /> Try again
            </Button>
          ) : null}
          <Link className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-primary underline" to="/admin/users">
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to users
          </Link>
        </section>
      </PageContainer>
    );
  }

  const isSelfAdministrator = currentUser.role === "ADMIN" && auth.subject === currentUser.id;

  return (
    <PageContainer className="py-2 sm:py-4">
      <Link to="/admin/users" className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-primary underline underline-offset-2">
        <ArrowLeft className="size-4" aria-hidden="true" /> Back to users
      </Link>
      <PageHeader
        eyebrow="User details"
        title={`${currentUser.name} ${currentUser.lastName}`}
        description="Review account information and edit permitted personal details."
      />

      <section className={cn(card, "mt-5 p-5 sm:p-7")} aria-labelledby="account-information-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="account-information-title" className="text-xl font-bold">Account information</h2>
          {currentUser.accountStatus === "BLOCKED" ? (
            <Button type="button" onClick={() => { setStatusError(undefined); setStatusOperation("reactivate"); }}>
              Reactivate account
            </Button>
          ) : !isSelfAdministrator ? (
            <Button type="button" variant="destructive" onClick={() => { setStatusError(undefined); setStatusOperation("block"); }}>
              Deactivate account
            </Button>
          ) : null}
        </div>
        <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">Email</dt>
            <dd className="mt-1 break-words font-semibold">{currentUser.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">Phone number</dt>
            <dd className="mt-1 font-semibold">{currentUser.phoneNumber ?? "Not provided"}</dd>
          </div>
          <div>
            <dt className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">Role</dt>
            <dd className="mt-1 font-semibold">{currentUser.role}</dd>
          </div>
          <div>
            <dt className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">Account status</dt>
            <dd className="mt-1 font-semibold">{currentUser.accountStatus}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">Registration date</dt>
            <dd className="mt-1 font-semibold">{formatRegistrationDate(currentUser.registrationDate)}</dd>
          </div>
        </dl>
      </section>

      {statusSuccess ? (
        <p role="status" className="mt-4 rounded-2xl bg-secondary/50 px-4 py-3 text-sm font-semibold text-secondary-foreground">
          {statusSuccess}
        </p>
      ) : null}

      <UserEditForm
        values={values}
        errors={errors}
        isSaving={isSaving}
        requestError={saveError}
        successMessage={successMessage}
        onChange={updateField}
        onSubmit={handleSubmit}
      />
      <AccountStatusConfirmationDialog
        user={currentUser}
        operation={statusOperation}
        pending={isStatusPending}
        error={statusError}
        onCancel={cancelStatusChange}
        onConfirm={confirmStatusChange}
      />
    </PageContainer>
  );
}
