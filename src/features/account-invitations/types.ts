/** Runtime contract for invitation requests and their cross-role approval. */

import { z } from "zod";

export const INVITATION_ROLES = ["CURATOR", "DEVELOPER"] as const;
export const INVITATION_REQUEST_STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;

const personSchema = z.object({
  id: z.uuid(),
  fullName: z.string().min(1),
  role: z.enum(INVITATION_ROLES),
});

/** Contract of the backend's GET /account-invitations items. */
export const invitationRequestSchema = z.object({
  id: z.uuid(),
  email: z.string().min(1),
  fullName: z.string().min(1),
  role: z.enum(INVITATION_ROLES),
  status: z.enum(INVITATION_REQUEST_STATUSES),
  /** The other role from the requester: a curator's request needs the Developer, and the reverse. */
  approverRole: z.enum(INVITATION_ROLES),
  requestedBy: personSchema,
  reviewedBy: personSchema.nullable(),
  reviewedAt: z.string().min(1).nullable(),
  /** Rejection reason, or why the first curator was sent without review. */
  reviewNote: z.string().nullable(),
  createdAccountId: z.uuid().nullable(),
  createdAt: z.string().min(1),
  canReview: z.boolean(),
  canCancel: z.boolean(),
});

export const invitationRequestListSchema = z.array(invitationRequestSchema);

export type InvitationRole = (typeof INVITATION_ROLES)[number];
export type InvitationRequestStatus = (typeof INVITATION_REQUEST_STATUSES)[number];
export type InvitationRequest = z.infer<typeof invitationRequestSchema>;

export const ROLE_LABELS: Record<InvitationRole, string> = { CURATOR: "Curator", DEVELOPER: "Developer" };
