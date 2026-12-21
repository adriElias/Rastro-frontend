import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Link } from "react-router";
import { Loader2 } from "lucide-react";
import { Field } from "@/components/auth/field";
import { Button } from "@/components/ui/button";
import { action } from "@/lib/ui";
import { cn } from "@/lib/utils";
import {
  validateProfileName,
  validateProfilePhoneNumber,
} from "@/components/auth/userProfileValidation";
import {
  register,
  RegisterApiError,
  type RegisterRequest,
} from "@/services/auth/register";
import { useTranslation } from "react-i18next";

const EMAIL_PATTERN = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9-]+\.[A-Za-z0-9-]+$/;
const FIELD_ORDER = [
  "name",
  "lastName",
  "email",
  "phoneNumber",
  "password",
  "confirmPassword",
] as const;

type FieldName = (typeof FIELD_ORDER)[number];
type FieldErrors = Partial<Record<FieldName, string>>;
type RegisterFormValues = Record<FieldName, string>;

function readValues(form: HTMLFormElement): RegisterFormValues {
  const formData = new FormData(form);
  return Object.fromEntries(
    FIELD_ORDER.map((field) => [field, String(formData.get(field) ?? "")]),
  ) as RegisterFormValues;
}

function validate(values: RegisterFormValues): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim();
  const lastName = values.lastName.trim();
  const email = values.email.trim();

  if (validateProfileName(name, "Name")) errors.name = "auth.register.validation.nameLength";
  if (validateProfileName(lastName, "Last name")) errors.lastName = "auth.register.validation.nameLength";
  if (email.length > 150) {
    errors.email = "auth.register.validation.emailLength";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "auth.register.validation.emailInvalid";
  }
  if (validateProfilePhoneNumber(values.phoneNumber)) errors.phoneNumber = "auth.register.validation.phoneLength";

  const password = values.password;
  if (password.length < 5) {
    errors.password = "auth.register.validation.passwordLength";
  } else if (!/[A-Za-z]/.test(password)) {
    errors.password = "auth.register.validation.passwordLetter";
  } else if (!/[0-9]/.test(password)) {
    errors.password = "auth.register.validation.passwordDigit";
  } else if (new TextEncoder().encode(password).length > 72) {
    errors.password = "auth.register.validation.passwordBytes";
  }

  if (values.confirmPassword.length === 0) {
    errors.confirmPassword = "auth.register.validation.confirmPassword";
  } else if (values.confirmPassword !== password) {
    errors.confirmPassword = "auth.register.validation.passwordMismatch";
  }

  return errors;
}

function submissionErrorMessage(error: unknown) {
  if (!(error instanceof RegisterApiError)) return "auth.register.errors.request";

  switch (error.code) {
    case "INVALID_REQUEST":
      return "auth.register.errors.invalid";
    case "EMAIL_ALREADY_REGISTERED":
      return "auth.register.errors.duplicate";
    case "NETWORK_ERROR":
      return "auth.register.errors.network";
    case "REQUEST_FAILED":
      return "auth.register.errors.request";
  }
}

export function RegisterForm() {
  const { t } = useTranslation();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [requestError, setRequestError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const submittingRef = useRef(false);
  const mountedRef = useRef(true);
  const successRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const pendingFocusRef = useRef<FieldName | undefined>(undefined);
  const duplicateEmailRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (registrationComplete) successRef.current?.focus();
  }, [registrationComplete]);

  useEffect(() => {
    const field = pendingFocusRef.current;
    if (!field) return;

    pendingFocusRef.current = undefined;
    const input = formRef.current?.elements.namedItem(field);
    if (input instanceof HTMLElement) input.focus();
  }, [errors]);

  function handleFieldChange(
    field: FieldName,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const form = event.currentTarget.form;
    if (!form) return;

    const nextError = validate(readValues(form))[field];
    setErrors((current) => {
      if (!current[field] || current[field] === nextError) return current;

      const next = { ...current };
      if (nextError) next[field] = nextError;
      else delete next[field];
      return next;
    });

    if (
      field === "email" &&
      duplicateEmailRef.current !== undefined &&
      event.currentTarget.value !== duplicateEmailRef.current
    ) {
      duplicateEmailRef.current = undefined;
      setRequestError(undefined);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    const form = event.currentTarget;
    const values = readValues(form);
    const nextErrors = validate(values);

    duplicateEmailRef.current = undefined;
    const firstInvalidField = FIELD_ORDER.find((field) => nextErrors[field]);
    pendingFocusRef.current = firstInvalidField;
    setErrors(nextErrors);
    setRequestError(undefined);
    if (firstInvalidField) return;

    const request: RegisterRequest = {
      name: values.name.trim(),
      lastName: values.lastName.trim(),
      email: values.email,
      password: values.password,
    };
    if (values.phoneNumber.trim()) {
      request.phoneNumber = values.phoneNumber;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      await register(request);
      if (!mountedRef.current) return;
      setRegistrationComplete(true);
    } catch (error) {
      if (!mountedRef.current) return;
      const message = submissionErrorMessage(error);
      if (
        error instanceof RegisterApiError &&
        error.code === "EMAIL_ALREADY_REGISTERED"
      ) {
        const emailInput = form.elements.namedItem("email");
        if (!(emailInput instanceof HTMLInputElement)) return;
        if (emailInput.value !== request.email) return;

        duplicateEmailRef.current = request.email;
        pendingFocusRef.current = "email";
        setRequestError("auth.register.errors.emailAlert");
        setErrors((current) => ({
          ...current,
          email: "auth.register.errors.duplicate",
        }));
      } else {
        setRequestError(message);
      }
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setIsSubmitting(false);
    }
  }

  if (registrationComplete) {
    return (
      <div
        ref={successRef}
        role="status"
        tabIndex={-1}
        className="animate-in fade-in slide-in-from-bottom-4 rounded-3xl border border-border bg-card p-8 shadow-[var(--shadow-soft)] duration-500"
      >
        <h1 className="font-heading text-4xl font-extrabold">
          {t("auth.register.success")}
        </h1>
        <p className="mt-3 text-muted-foreground">{t("auth.register.successDescription")}</p>
        <Link to="/login" className={cn(action({ size: "lg" }), "mt-6")}>
          {t("auth.register.login")}
        </Link>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <p className="text-sm font-extrabold uppercase tracking-widest text-primary">
        {t("auth.register.eyebrow")}
      </p>
      <h1 className="mt-2 text-4xl font-extrabold">{t("auth.register.title")}</h1>
      <p className="mt-3 text-muted-foreground">
        {t("auth.register.description")}
      </p>

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        aria-busy={isSubmitting}
        className="mt-8 grid gap-5 sm:grid-cols-2"
      >
        <Field
          label={t("auth.register.name")}
          name="name"
          autoComplete="given-name"
          placeholder="Lucia"
          required
          error={errors.name ? t(errors.name, { field: t("auth.register.name") }) : undefined}
          onChange={(event) => handleFieldChange("name", event)}
        />
        <Field
          label={t("auth.register.lastName")}
          name="lastName"
          autoComplete="family-name"
          placeholder="Fernandez"
          required
          error={errors.lastName ? t(errors.lastName, { field: t("auth.register.lastName") }) : undefined}
          onChange={(event) => handleFieldChange("lastName", event)}
        />
        <Field
          className="sm:col-span-2"
          label={t("auth.register.email")}
          name="email"
          type="text"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          error={errors.email ? t(errors.email) : undefined}
          onChange={(event) => handleFieldChange("email", event)}
        />
        <Field
          className="sm:col-span-2"
          label={t("auth.register.phone")}
          name="phoneNumber"
          type="tel"
          autoComplete="tel"
          placeholder="+34 612 345 678"
          error={errors.phoneNumber ? t(errors.phoneNumber) : undefined}
          onChange={(event) => handleFieldChange("phoneNumber", event)}
        />
        <Field
          className="sm:col-span-2"
          label={t("auth.register.password")}
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder={t("auth.register.passwordHint")}
          required
          error={errors.password ? t(errors.password) : undefined}
          onChange={(event) => handleFieldChange("password", event)}
        />
        <Field
          className="sm:col-span-2"
          label={t("auth.register.confirmPassword")}
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          placeholder={t("auth.register.repeatPassword")}
          required
          error={errors.confirmPassword ? t(errors.confirmPassword) : undefined}
          onChange={(event) => handleFieldChange("confirmPassword", event)}
        />
        {requestError ? (
          <p
            role="alert"
            className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive sm:col-span-2"
          >
            {t(requestError)}
          </p>
        ) : null}
        <Button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className={cn(action({ size: "lg" }), "mt-2 w-full sm:col-span-2")}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-5 animate-spin" aria-hidden="true" />
              {t("auth.register.submitting")}
            </>
          ) : (
            t("auth.register.submit")
          )}
        </Button>
      </form>

      <p className="mt-8 text-center text-muted-foreground">
        {t("auth.register.existingUser")}{" "}
        <Link to="/login" className="font-bold text-primary hover:underline">
          {t("auth.register.login")}
        </Link>
      </p>
    </div>
  );
}
