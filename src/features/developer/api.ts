/** Server-only client for the restricted /developer endpoints (backend role: DEVELOPER). */

import "server-only";
import type { z } from "zod";
import { apiFetch } from "@/lib/api-client";
import { auditDateBounds } from "@/features/audit/query";
import { auditLogPageSchema } from "@/features/audit/types";
import type { DeveloperAuditQuery } from "./audit-query";
import type { CuratorHandoverInput, CuratorStatusInput } from "./form";
import {
  arAssetRemovedSchema,
  arAssetSchema,
  arExhibitListSchema,
  curatorAccountListSchema,
  curatorAccountSchema,
  curatorHandoverSchema,
} from "./types";

function parse<T extends z.ZodType>(schema: T, response: unknown, operation: string): z.output<T> {
  const result = schema.safeParse(response);
  if (!result.success) {
    throw new Error(`The backend returned an invalid ${operation} response.`);
  }
  return result.data;
}

const arAssetPath = (id: string) => `/developer/ar-assets/${encodeURIComponent(id)}`;

export async function listCuratorAccounts() {
  const response = await apiFetch<unknown>("/developer/curators", {
    method: "GET",
    cache: "no-store",
  });
  return parse(curatorAccountListSchema, response, "curator account list");
}

/** Emails a new password-setup link while the curator's invitation is still pending. */
export async function resendCuratorInvite(id: string) {
  const response = await apiFetch<unknown>(`/developer/curators/${encodeURIComponent(id)}/resend-invitation`, {
    method: "POST",
  });
  return parse(curatorAccountSchema, response, "invitation resend");
}

export async function updateCuratorStatus(id: string, input: CuratorStatusInput) {
  const response = await apiFetch<unknown>(`/developer/curators/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return parse(curatorAccountSchema, response, "curator status");
}

/** Deactivates the outgoing curator once their successor has their own signed-in account (REQ-4.1-09). */
export async function handOverCurator(input: CuratorHandoverInput) {
  const response = await apiFetch<unknown>("/developer/curators/handover", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return parse(curatorHandoverSchema, response, "curator handover");
}

export async function listArExhibits() {
  const response = await apiFetch<unknown>("/developer/ar-exhibits", {
    method: "GET",
    cache: "no-store",
  });
  return parse(arExhibitListSchema, response, "AR exhibit list");
}

export async function createArAsset(body: FormData) {
  const response = await apiFetch<unknown>("/developer/ar-assets", { method: "POST", body });
  return parse(arAssetSchema, response, "AR asset upload");
}

export async function replaceArAssetFile(id: string, body: FormData) {
  const response = await apiFetch<unknown>(arAssetPath(id), { method: "PATCH", body });
  return parse(arAssetSchema, response, "AR asset replacement");
}

/** Activation must carry the documented authorization, which the backend audits (REQ-4.2-05). */
export async function activateArAsset(id: string, authorizationReference: string) {
  const response = await apiFetch<unknown>(`${arAssetPath(id)}/activate`, {
    method: "PATCH",
    body: JSON.stringify({ authorizationReference }),
  });
  return parse(arAssetSchema, response, "AR asset activation");
}

export async function deactivateArAsset(id: string) {
  const response = await apiFetch<unknown>(`${arAssetPath(id)}/deactivate`, { method: "PATCH" });
  return parse(arAssetSchema, response, "AR asset deactivation");
}

export async function removeArAsset(id: string) {
  const response = await apiFetch<unknown>(arAssetPath(id), { method: "DELETE" });
  return parse(arAssetRemovedSchema, response, "AR asset removal");
}

/**
 * The Developer's read-only audit log: the backend returns only developer, account-invitation and
 * sign-in/access entries to this role (REQ-4.2-08).
 */
export async function listDeveloperAuditLogs(query: DeveloperAuditQuery) {
  const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit) });
  const { from, to } = auditDateBounds(query);
  if (query.search) params.set("search", query.search);
  if (query.result) params.set("result", query.result);
  if (query.module) params.set("module", query.module);
  if (from) params.set("from", from);
  if (to) params.set("to", to);

  const response = await apiFetch<unknown>(`/developer/audit-logs?${params}`, {
    method: "GET",
    cache: "no-store",
  });
  return parse(auditLogPageSchema, response, "audit log list");
}
