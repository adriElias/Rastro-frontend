import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/auth/field";
import { action } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { login, LoginApiError } from "@/services/auth/login";
import { useTranslation } from "react-i18next";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

function getLoginErrorKey(error: unknown) {
  if (!(error instanceof LoginApiError)) return "auth.login.errors.request";

  switch (error.code) {
    case "NETWORK_ERROR":
      return "auth.login.errors.network";
    case "INVALID_REQUEST":
      return "auth.login.errors.INVALID_REQUEST";
    case "AUTHENTICATION_FAILED":
      return "auth.login.errors.AUTHENTICATION_FAILED";
    case "REQUEST_FAILED":
      return "auth.login.errors.request";
  }
}

export function LoginForm() {
  const { setAccessToken } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [error, setError] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    setError(undefined);
    setStatus(undefined);
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");

    if (!EMAIL_PATTERN.test(email) || password.length === 0) {
      setError("auth.login.errors.invalid");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const response = await login({ email, password });
      if (!mountedRef.current) return;
      if (setAccessToken(response.accessToken)) {
        const returnTo = (location.state as { returnTo?: unknown } | null)?.returnTo;
        navigate(
          returnTo === "/" || returnTo === "/report/lost" || returnTo === "/report/found"
            || returnTo === "/my-reports" || returnTo === "/profile"
            ? returnTo
            : "/",
          { replace: true },
        );
      } else {
        setError("auth.login.errors.request");
      }
    } catch (requestError) {
      if (!mountedRef.current) return;
      setError(getLoginErrorKey(requestError));
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setIsSubmitting(false);
    }
  }

  function clearStatus() {
    if (status) setStatus(undefined);
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <p className="text-sm font-extrabold uppercase tracking-widest text-primary">
        {t("auth.login.eyebrow")}
      </p>
      <h1 className="mt-2 text-4xl font-extrabold">{t("auth.login.title")}</h1>
      <p className="mt-3 text-muted-foreground">
        {t("auth.login.description")}
      </p>

      <form
        onSubmit={handleSubmit}
        noValidate
        aria-busy={isSubmitting}
        className="mt-8 flex flex-col gap-5"
      >
        <Field
          label={t("auth.login.email")}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          onChange={clearStatus}
        />
        <Field
          label={t("auth.login.password")}
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
          onChange={clearStatus}
          hint={
            <Link to="/login" className="text-sm font-bold text-primary hover:underline">
              {t("auth.login.forgotPassword")}
            </Link>
          }
        />
        {error ? (
          <p
            role="alert"
            className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive"
          >
            {t(error)}
          </p>
        ) : null}
        {status ? (
          <p
            role="status"
            className="rounded-2xl bg-muted px-4 py-3 text-sm font-semibold text-foreground"
          >
            {status}
          </p>
        ) : null}
        <Button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className={cn(action({ size: "lg" }), "mt-2 w-full")}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-5 animate-spin" aria-hidden="true" />
              {t("auth.login.submitting")}
            </>
          ) : (
            t("auth.login.submit")
          )}
        </Button>
      </form>

      <p className="mt-8 text-center text-muted-foreground">
        {t("auth.login.newUser")}{" "}
        <Link to="/register" className="font-bold text-primary hover:underline">
          {t("auth.login.createAccount")}
        </Link>
      </p>
    </div>
  );
}
