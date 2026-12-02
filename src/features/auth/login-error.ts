/**
 * Why a sign-in failed, as the ?error= code the login page shows. Only a 401/403 blames the
 * credentials; an unreachable or failing backend says so, instead of looking like a wrong password.
 * A 403 whose body says INACTIVE_ACCOUNT came after a correct password for a deactivated account,
 * so it gets its own message instead of "Incorrect email or password".
 */

export type LoginErrorCode = "invalid_credentials" | "account_inactive" | "too_many_attempts" | "server_unavailable";

export class LoginError extends Error {
  constructor(public readonly code: LoginErrorCode) {
    super(`Sign-in failed: ${code}`);
    this.name = "LoginError";
  }
}

/** The error code for a failed /auth/login response status and its parsed JSON body, if any. */
export function loginErrorCode(status: number, body?: unknown): LoginErrorCode {
  if (isInactiveAccountResponse(status, body)) return "account_inactive";
  if (status === 401 || status === 403) return "invalid_credentials";
  if (status === 429) return "too_many_attempts";
  return "server_unavailable";
}

/**
 * True when the backend refused a request because the BioSphere account is deactivated: a 403
 * whose body carries reason INACTIVE_ACCOUNT. Every authenticated endpoint answers this way, so
 * sign-in, password reset and an already-open workspace all recognise it the same way.
 */
export function isInactiveAccountResponse(status: number, body: unknown): boolean {
  return (
    status === 403 &&
    typeof body === "object" &&
    body !== null &&
    (body as { reason?: unknown }).reason === "INACTIVE_ACCOUNT"
  );
}
