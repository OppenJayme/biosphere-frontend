import { describe, expect, it } from "vitest";
import { isInactiveAccountResponse, loginErrorCode } from "./login-error";

describe("loginErrorCode", () => {
  it("blames the credentials only when the backend rejects them", () => {
    expect(loginErrorCode(401)).toBe("invalid_credentials");
    expect(loginErrorCode(403)).toBe("invalid_credentials");
  });

  it("reports a deactivated account only when the 403 body says so", () => {
    expect(loginErrorCode(403, { statusCode: 403, reason: "INACTIVE_ACCOUNT" })).toBe("account_inactive");
    expect(loginErrorCode(403, { statusCode: 403, reason: "NO_ACCOUNT" })).toBe("invalid_credentials");
    expect(loginErrorCode(403, null)).toBe("invalid_credentials");
    expect(loginErrorCode(401, { reason: "INACTIVE_ACCOUNT" })).toBe("invalid_credentials");
  });

  it("recognises a deactivated-account refusal from any endpoint", () => {
    expect(isInactiveAccountResponse(403, { reason: "INACTIVE_ACCOUNT" })).toBe(true);
    expect(isInactiveAccountResponse(403, { reason: "ONBOARDING_INCOMPLETE" })).toBe(false);
    expect(isInactiveAccountResponse(403, "INACTIVE_ACCOUNT")).toBe(false);
    expect(isInactiveAccountResponse(500, { reason: "INACTIVE_ACCOUNT" })).toBe(false);
  });

  it("reports the sign-in rate limit", () => {
    expect(loginErrorCode(429)).toBe("too_many_attempts");
  });

  it("reports a failing or unreachable backend, such as a dead tunnel's 502", () => {
    expect(loginErrorCode(500)).toBe("server_unavailable");
    expect(loginErrorCode(502)).toBe("server_unavailable");
    expect(loginErrorCode(503)).toBe("server_unavailable");
    expect(loginErrorCode(404)).toBe("server_unavailable");
  });
});
