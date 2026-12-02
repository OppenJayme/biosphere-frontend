import type { Metadata } from "next";
import Link from "next/link";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { PasswordField } from "@/components/auth/PasswordField";
import { Field } from "@/components/ui/Field";
import { IconInput } from "@/components/ui/IconInput";
import { Button } from "@/components/ui/Button";
import { MailIcon, LockIcon } from "@/components/icons";
import { signIn } from "@/features/auth/actions";
import { FormPendingOverlay } from "@/components/ui/LoadingOverlay";

export const metadata: Metadata = {
  title: "Curator Sign In",
};

const ERROR_MESSAGES: Record<string, string> = {
  missing_fields: "Enter your email and password.",
  invalid_credentials: "Incorrect email or password.",
  account_inactive: "Your account has been deactivated. Please contact the Department.",
  too_many_attempts: "Too many sign-in attempts. Wait a minute, then try again.",
  server_unavailable: "BioSphere can't be reached right now. Check your connection and try again in a moment.",
  session_timeout: "You were signed out after a period of inactivity. Sign in again to continue.",
};

const SUCCESS_MESSAGES: Record<string, string> = {
  password_reset: "Your password has been reset. Sign in with your new password.",
  password_changed: "Your password has been changed. Sign in with your new password.",
  invite_accepted: "Your account is active. Sign in with your new password.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; from?: string; success?: string }>;
}) {
  const { error, from, success } = await searchParams;
  // The login page skips the asterisks and empty-field highlight; it marks both fields red only
  // after a failed sign-in: a wrong email or password, or a deactivated account.
  const credentialsRejected = error === "invalid_credentials" || error === "account_inactive";
  const invalidProps = credentialsRejected
    ? { "aria-invalid": true as const, "aria-describedby": "login-error", className: "aria-invalid:border-red-600" }
    : {};

  return (
    <AuthLayout
      title="Curator Sign In"
      description="Enter your credentials to access the BioSphere Inventory System"
      footnote={
        <>
          <LockIcon className="h-3.5 w-3.5 shrink-0" />
          Authorized USC Biological Museum personnel only.
        </>
      }
    >
      <form action={signIn} className="space-y-5">
        <FormPendingOverlay label="Signing in…" />
        {from && <input type="hidden" name="from" value={from} />}

        {error && (
          <p id="login-error" role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {ERROR_MESSAGES[error] ?? "Something went wrong. Please try again."}
          </p>
        )}

        {success && SUCCESS_MESSAGES[success] && (
          <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            {SUCCESS_MESSAGES[success]}
          </p>
        )}

        <Field label="Email Address" htmlFor="email">
          <IconInput
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            icon={<MailIcon className="h-4 w-4" />}
            {...invalidProps}
          />
        </Field>

        <PasswordField
          id="password"
          name="password"
          autoComplete="current-password"
          required
          markRequired={false}
          {...invalidProps}
        />

        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-zinc-700">
            <input
              type="checkbox"
              name="remember"
              defaultChecked
              className="h-4 w-4 rounded border-black/20 accent-forest-700"
            />
            Remember Me
          </label>
          <Link href="/login/forgot-password" className="font-medium text-sky-600 hover:text-sky-700">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" radius="lg" className="w-full">
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
