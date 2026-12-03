import "server-only";
import { apiFetch } from "@/lib/api-client";
import { env } from "@/lib/env";
import { isInactiveAccountResponse, LoginError, loginErrorCode } from "./login-error";
import { currentUserProfileSchema, type CurrentUserProfile } from "./types";

export type LoginResponse = {
  access_token: string;
  refresh_token: string;
  user: {
    id: string;
    accountId: string;
    email: string;
    role: string;
  };
};

// Server-only: lets API_URL differ from the public one (e.g. an internal
// Docker Compose service name) without exposing it to the client.
const API_URL = process.env.API_URL ?? env.NEXT_PUBLIC_API_URL;

export async function login(email: string, password: string): Promise<LoginResponse> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    // Network failure: the backend (or the tunnel in front of it) is unreachable.
    throw new LoginError("server_unavailable");
  }

  if (!res.ok) {
    const body: unknown = await res.json().catch(() => null);
    throw new LoginError(loginErrorCode(res.status, body));
  }

  return res.json();
}

/**
 * POSTs with a session the global guard would refuse, such as an invite or recovery session.
 * Returns the status and parsed JSON body, or null when the backend cannot be reached.
 */
async function postWithSession(
  path: string,
  accessToken: string,
  body: unknown
): Promise<{ status: number; body: unknown } | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    return { status: res.status, body: await res.json().catch(() => null) };
  } catch {
    return null;
  }
}

/**
 * Sets the invited curator's first password, which also lets their account use protected APIs
 * and audits the completion (REQ-4.1-07, REQ-4.1-11). Returns the response status, or null when
 * the backend cannot be reached.
 */
export async function completeOnboarding(accessToken: string, password: string) {
  const result = await postWithSession("/auth/onboarding/complete", accessToken, { password });
  return result?.status ?? null;
}

/**
 * Sets a new password with the session a reset code opened (REQ-4.1-10, REQ-4.1-11). Returns the
 * response status (null when the backend cannot be reached) and whether the backend refused
 * because the account is deactivated.
 */
export async function resetPasswordWithSession(accessToken: string, newPassword: string) {
  const result = await postWithSession("/auth/password/reset", accessToken, { newPassword });
  return {
    status: result?.status ?? null,
    accountInactive: result ? isInactiveAccountResponse(result.status, result.body) : false,
  };
}

/** Asks the backend to email a reset code. The answer never says whether the account exists. */
export async function requestPasswordRecovery(email: string): Promise<void> {
  await fetch(`${API_URL}/auth/password/recovery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
    cache: "no-store",
  }).catch(() => undefined);
}

export async function changePassword(input: { currentPassword: string; newPassword: string }) {
  await apiFetch<unknown>("/auth/password/change", {
    method: "POST",
    body: JSON.stringify(input),
    cache: "no-store",
  });
}

export async function getCurrentAccount(): Promise<CurrentUserProfile> {
  const response = await apiFetch<unknown>("/auth/me", {
    method: "GET",
    cache: "no-store",
  });
  const result = currentUserProfileSchema.safeParse(response);

  if (!result.success) {
    throw new Error("The backend returned an invalid account profile response.");
  }

  return result.data;
}
