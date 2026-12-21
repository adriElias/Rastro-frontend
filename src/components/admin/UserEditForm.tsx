import { type FormEvent } from "react";
import { Loader2, Save } from "lucide-react";
import { Field } from "@/components/auth/field";
import { Button } from "@/components/ui/button";
import type { UserProfileField } from "@/components/auth/userProfileValidation";
import { card, action } from "@/lib/ui";
import { cn } from "@/lib/utils";

export type AdminProfileValues = {
  name: string;
  lastName: string;
  phoneNumber: string | null;
};

export type AdminProfileFieldErrors = Partial<Record<UserProfileField, string>>;

type UserEditFormProps = {
  values: AdminProfileValues;
  errors: AdminProfileFieldErrors;
  isSaving: boolean;
  requestError?: string;
  successMessage?: string;
  onChange: (field: keyof AdminProfileValues, value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export function UserEditForm({
  values,
  errors,
  isSaving,
  requestError,
  successMessage,
  onChange,
  onSubmit,
}: UserEditFormProps) {
  return (
    <form
      aria-label="Edit personal information"
      onSubmit={onSubmit}
      noValidate
      aria-busy={isSaving}
      className={cn(card, "mt-5 p-5 sm:p-7")}
    >
      <h2 className="text-xl font-bold">Personal information</h2>
      <p className="mt-1 text-sm text-muted-foreground">Only name, last name and phone number can be changed.</p>
      <fieldset disabled={isSaving} className="mt-5 grid gap-5 sm:grid-cols-2">
        <Field
          label="Name"
          name="name"
          autoComplete="given-name"
          value={values.name}
          error={errors.name}
          maxLength={10}
          required
          onChange={(event) => onChange("name", event.currentTarget.value)}
        />
        <Field
          label="Last name"
          name="lastName"
          autoComplete="family-name"
          value={values.lastName}
          error={errors.lastName}
          maxLength={10}
          required
          onChange={(event) => onChange("lastName", event.currentTarget.value)}
        />
        <Field
          className="sm:col-span-2"
          label="Phone number (optional)"
          name="phoneNumber"
          type="tel"
          autoComplete="tel"
          value={values.phoneNumber ?? ""}
          error={errors.phoneNumber}
          maxLength={20}
          onChange={(event) => onChange("phoneNumber", event.currentTarget.value)}
        />
      </fieldset>

      {requestError ? (
        <p role="alert" className="mt-5 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm font-semibold text-destructive">
          {requestError}
        </p>
      ) : null}
      {successMessage ? (
        <p role="status" className="mt-5 rounded-2xl bg-secondary/50 px-4 py-3 text-sm font-semibold text-secondary-foreground">
          {successMessage}
        </p>
      ) : null}

      <div className="mt-6 flex justify-end">
        <Button type="submit" size="lg" disabled={isSaving} className={action({ size: "md" })}>
          {isSaving ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
          {isSaving ? "Saving changes…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
