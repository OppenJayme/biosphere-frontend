/**
 * Form parsing for invitation requests and their review. The backend stays authoritative
 * for who may request which role, who may review, duplicates and audit logging.
 */

import { z } from "zod";
import { readInviteCuratorForm, type InviteCuratorField } from "../user-accounts/form";
import { INVITATION_ROLES, type InvitationRole } from "./types";

export const REVIEW_NOTE_MAX_LENGTH = 500;

export type InvitationRequestValues = { email: string; fullName: string; role: InvitationRole };
export type InvitationRequestState = {
  values: InvitationRequestValues;
  errors?: Partial<Record<InviteCuratorField, string>>;
  message?: string;
  success?: string;
};
export type InvitationReviewState = { message?: string; success?: string };

export function emptyRequestValues(role: InvitationRole): InvitationRequestValues {
  return { email: "", fullName: "", role };
}

const roleSchema = z.enum(INVITATION_ROLES, "Choose the role for the new account.");

export function readInvitationRequestForm(formData: FormData) {
  const { values, result } = readInviteCuratorForm(formData);
  const rawRole = formData.get("role");
  const role = roleSchema.safeParse(typeof rawRole === "string" ? rawRole : "");
  const parsedValues: InvitationRequestValues = { ...values, role: role.success ? role.data : "CURATOR" };
  return { values: parsedValues, result, role };
}

const rejectSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, "Say why this request is rejected. The requester sees it.")
    .max(REVIEW_NOTE_MAX_LENGTH, `The reason must be ${REVIEW_NOTE_MAX_LENGTH} characters or fewer.`),
});

export function readRejectForm(formData: FormData) {
  const reason = formData.get("reason");
  return rejectSchema.safeParse({ reason: typeof reason === "string" ? reason : "" });
}
