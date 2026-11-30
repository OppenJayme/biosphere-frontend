import { describe, expect, it } from "vitest";
import { readInvitationRequestForm, readRejectForm } from "./form";
import { invitationRequestSchema } from "./types";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("readInvitationRequestForm", () => {
  it("normalizes the email and keeps the chosen role", () => {
    const parsed = readInvitationRequestForm(
      form({ fullName: " Ana Reyes ", email: " Ana@USC.edu.ph ", role: "DEVELOPER" }),
    );
    expect(parsed.result.success && parsed.result.data).toEqual({ fullName: "Ana Reyes", email: "ana@usc.edu.ph" });
    expect(parsed.role.success && parsed.role.data).toBe("DEVELOPER");
  });

  it("refuses a role the backend does not know", () => {
    const parsed = readInvitationRequestForm(form({ fullName: "Ana", email: "ana@usc.edu.ph", role: "ADMIN" }));
    expect(parsed.role.success).toBe(false);
    // The form keeps a valid value so the select can be refilled.
    expect(parsed.values.role).toBe("CURATOR");
  });
});

describe("readRejectForm", () => {
  it("requires a reason", () => {
    expect(readRejectForm(form({ reason: "   " })).success).toBe(false);
    expect(readRejectForm(form({ reason: " Not on the hiring list " })).data).toEqual({
      reason: "Not on the hiring list",
    });
  });
});

describe("invitationRequestSchema", () => {
  it("accepts the backend's request shape", () => {
    const result = invitationRequestSchema.safeParse({
      id: "11111111-1111-4111-8111-111111111111",
      email: "ana@usc.edu.ph",
      fullName: "Ana Reyes",
      role: "CURATOR",
      status: "PENDING",
      approverRole: "DEVELOPER",
      requestedBy: { id: "22222222-2222-4222-8222-222222222222", fullName: "Maria Santos", role: "CURATOR" },
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
      createdAccountId: null,
      createdAt: "2026-11-29T00:00:00.000Z",
      canReview: false,
      canCancel: true,
      bootstrap: false,
      needsCheck: false,
      canReconcile: false,
    });
    expect(result.success).toBe(true);
  });
});
