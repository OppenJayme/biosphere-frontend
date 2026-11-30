/** Server-only client for /account-invitations (curators and the Developer). */

import "server-only";
import type { z } from "zod";
import { apiFetch } from "@/lib/api-client";
import {
  invitationRequestPageSchema,
  invitationRequestSchema,
  type InvitationListQuery,
  type InvitationRequestPage,
  type InvitationRole,
  type InvitationView,
} from "./types";

function parse<T extends z.ZodType>(schema: T, response: unknown, operation: string): z.output<T> {
  const result = schema.safeParse(response);
  if (!result.success) throw new Error(`The backend returned an invalid ${operation} response.`);
  return result.data;
}

const requestPath = (id: string, step: string) => `/account-invitations/${encodeURIComponent(id)}/${step}`;

/** One page of a view. Filtering, counting and paging happen in the backend. */
export async function listInvitationRequests(query: { view: InvitationView; page: number; limit: number }) {
  const search = new URLSearchParams({ view: query.view, page: String(query.page), limit: String(query.limit) });
  const response = await apiFetch<unknown>(`/account-invitations?${search}`, { method: "GET", cache: "no-store" });
  return parse(invitationRequestPageSchema, response, "invitation request list");
}

/**
 * The approvals table for a page. Without a chosen view it opens on what needs this person,
 * or on every open request when nothing does.
 */
export async function loadInvitationTable(
  query: InvitationListQuery,
): Promise<{ view: InvitationView; page: InvitationRequestPage } | null> {
  try {
    if (query.view) return { view: query.view, page: await listInvitationRequests({ ...query, view: query.view }) };
    const mine = await listInvitationRequests({ ...query, view: "needs-action" });
    if (mine.total > 0 || mine.counts.open === 0) return { view: "needs-action", page: mine };
    return { view: "open", page: await listInvitationRequests({ ...query, view: "open" }) };
  } catch {
    return null;
  }
}

/** Stores the request; the other role must approve it before any email is sent. */
export async function createInvitationRequest(input: { email: string; fullName: string; role: InvitationRole }) {
  const response = await apiFetch<unknown>("/account-invitations", { method: "POST", body: JSON.stringify(input) });
  return parse(invitationRequestSchema, response, "invitation request");
}

/** Creates the account and emails the password-setup link. */
export async function approveInvitationRequest(id: string) {
  const response = await apiFetch<unknown>(requestPath(id, "approve"), { method: "POST" });
  return parse(invitationRequestSchema, response, "invitation approval");
}

export async function rejectInvitationRequest(id: string, reason: string) {
  const response = await apiFetch<unknown>(requestPath(id, "reject"), {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
  return parse(invitationRequestSchema, response, "invitation rejection");
}

export async function cancelInvitationRequest(id: string) {
  const response = await apiFetch<unknown>(requestPath(id, "cancel"), { method: "POST" });
  return parse(invitationRequestSchema, response, "invitation cancellation");
}

/** "Check status": settles a request whose approval outcome was not confirmed. */
export async function reconcileInvitationRequest(id: string) {
  const response = await apiFetch<unknown>(requestPath(id, "reconcile"), { method: "POST" });
  return parse(invitationRequestSchema, response, "invitation status check");
}
