/** Runtime contract for invitation requests and their cross-role approval. */

import { z } from "zod";

export const INVITATION_ROLES = ["CURATOR", "DEVELOPER"] as const;
export const INVITATION_REQUEST_STATUSES = ["PENDING", "PROVISIONING", "APPROVED", "REJECTED", "CANCELLED"] as const;

/** Server-side filters of GET /account-invitations; counts come back for each. */
export const INVITATION_VIEWS = ["needs-action", "open", "decided", "all"] as const;
export const INVITATION_PAGE_SIZES = [10, 25, 50] as const;

const personSchema = z.object({
  id: z.uuid(),
  fullName: z.string().min(1),
  role: z.enum(INVITATION_ROLES),
});

/** One request as GET /account-invitations returns it. */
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
  /** The single first-curator invitation sent before any curator existed. */
  bootstrap: z.boolean(),
  /** Being sent too long ago to still be running: its outcome is unconfirmed. */
  needsCheck: z.boolean(),
  /** This person may run "Check status" now. */
  canReconcile: z.boolean(),
});

export const invitationRequestPageSchema = z.object({
  items: z.array(invitationRequestSchema),
  /** Requests matching the chosen view, not just this page. */
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  counts: z.object({
    needsAction: z.number().int().nonnegative(),
    open: z.number().int().nonnegative(),
    decided: z.number().int().nonnegative(),
    all: z.number().int().nonnegative(),
  }),
  /** Developer only: the next curator invitation would skip review (one-time first curator). */
  bootstrapAvailable: z.boolean(),
});

export type InvitationRole = (typeof INVITATION_ROLES)[number];
export type InvitationRequestStatus = (typeof INVITATION_REQUEST_STATUSES)[number];
export type InvitationView = (typeof INVITATION_VIEWS)[number];
export type InvitationRequest = z.infer<typeof invitationRequestSchema>;
export type InvitationRequestPage = z.infer<typeof invitationRequestPageSchema>;

export const ROLE_LABELS: Record<InvitationRole, string> = { CURATOR: "Curator", DEVELOPER: "Developer" };

/** URL parameters the Users and Developer pages use for the approvals table. */
export const INVITATION_QUERY_KEYS = { view: "invites", page: "invitesPage", limit: "invitesLimit" } as const;

export type InvitationListQuery = { view?: InvitationView; page: number; limit: number };

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

/** Reads the table's view, page and page size from a page's search params; bad values fall back. */
export function parseInvitationListQuery(params: Record<string, string | string[] | undefined>): InvitationListQuery {
  const view = first(params[INVITATION_QUERY_KEYS.view]);
  const page = Number(first(params[INVITATION_QUERY_KEYS.page]));
  const limit = Number(first(params[INVITATION_QUERY_KEYS.limit]));
  return {
    view: (INVITATION_VIEWS as readonly string[]).includes(view ?? "") ? (view as InvitationView) : undefined,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    limit: (INVITATION_PAGE_SIZES as readonly number[]).includes(limit) ? limit : INVITATION_PAGE_SIZES[0],
  };
}

/** A page's search params minus the approvals table's own, so the table's links keep the rest. */
export function otherPageParams(params: Record<string, string | string[] | undefined>): Record<string, string> {
  const own = new Set<string>(Object.values(INVITATION_QUERY_KEYS));
  const kept: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    const single = first(value);
    if (!own.has(key) && single !== undefined) kept[key] = single;
  }
  return kept;
}
