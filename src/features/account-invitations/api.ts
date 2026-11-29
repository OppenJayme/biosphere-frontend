/** Server-only client for /account-invitations (curators and the Developer). */

import "server-only";
import type { z } from "zod";
import { apiFetch } from "@/lib/api-client";
import { invitationRequestListSchema, invitationRequestSchema, type InvitationRole } from "./types";

function parse<T extends z.ZodType>(schema: T, response: unknown, operation: string): z.output<T> {
  const result = schema.safeParse(response);
  if (!result.success) throw new Error(`The backend returned an invalid ${operation} response.`);
  return result.data;
}

const requestPath = (id: string, step: string) => `/account-invitations/${encodeURIComponent(id)}/${step}`;

export async function listInvitationRequests() {
  const response = await apiFetch<unknown>("/account-invitations", { method: "GET", cache: "no-store" });
  return parse(invitationRequestListSchema, response, "invitation request list");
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
