/** Authenticated Server Actions for invitation requests and their review. */

"use server";

import { revalidatePath } from "next/cache";
import { revalidateDeveloperPages } from "@/features/developer/revalidate";
import { z } from "zod";
import { ApiError } from "@/lib/api-client";
import { verifySession } from "@/lib/session";
import { fieldErrors } from "../user-accounts/form";
import {
  approveInvitationRequest,
  cancelInvitationRequest,
  createInvitationRequest,
  reconcileInvitationRequest,
  rejectInvitationRequest,
} from "./api";
import {
  emptyRequestValues,
  readInvitationRequestForm,
  readRejectForm,
  UNCONFIRMED_REQUEST,
  UNCONFIRMED_RESULT,
  type InvitationRequestState,
  type InvitationReviewState,
} from "./form";
import { ROLE_LABELS } from "./types";

const EXPIRED = "Your session has expired. Sign in again.";
const UNKNOWN_REQUEST = "Unknown invitation request.";


function errorBody(error: ApiError): { message?: unknown; outcome?: unknown } {
  return typeof error.body === "object" && error.body !== null ? (error.body as Record<string, unknown>) : {};
}

function backendMessage(error: ApiError) {
  const { message } = errorBody(error);
  return typeof message === "string" ? message : null;
}

type Failure = { message: string; uncertain?: true };

/**
 * Turns a failed call into what the person can rely on.
 * - A refusal (400/403/404/409/429) means nothing changed: show the backend's reason.
 * - NOT_SENT from the backend means it confirmed nothing was created: safe to retry.
 * - Anything else (UNCONFIRMED, another 5xx, a lost response, an unreadable reply) may
 *   have gone through, so it never says "try again" and asks for a reload first.
 */
function describeFailure(error: unknown, fallback: string, unconfirmed: string): Failure {
  if (error instanceof ApiError) {
    if (error.status === 401) return { message: EXPIRED };
    const outcome = errorBody(error).outcome;
    if (outcome === "NOT_SENT") {
      return { message: `${backendMessage(error) ?? fallback} Nothing was sent, so you can try again.` };
    }
    if ([400, 403, 404, 409, 429].includes(error.status) && outcome !== "UNCONFIRMED") {
      return { message: backendMessage(error) ?? fallback };
    }
  }
  return { message: unconfirmed, uncertain: true };
}

function refresh() {
  revalidatePath("/users");
  revalidateDeveloperPages();
}

/** Curators request curators; the Developer requests curators or developers. */
export async function requestInvitationAction(
  _previousState: InvitationRequestState,
  formData: FormData,
): Promise<InvitationRequestState> {
  void _previousState;
  const { values, result, role } = readInvitationRequestForm(formData);
  if (!(await verifySession())) return { values, message: EXPIRED };
  if (!result.success) return { values, errors: fieldErrors(result.error) };
  if (!role.success) return { values, message: "Choose the role for the new account." };

  let request: Awaited<ReturnType<typeof createInvitationRequest>>;
  try {
    request = await createInvitationRequest({ ...result.data, role: role.data });
  } catch (error) {
    // What was typed stays in the form either way.
    const failure = describeFailure(error, "The invitation request could not be saved.", UNCONFIRMED_REQUEST);
    if (failure.uncertain) refresh();
    return { values, ...failure };
  }

  refresh();
  const approver = request.approverRole === "DEVELOPER" ? "the Developer" : "a curator";
  return {
    values: emptyRequestValues(values.role),
    success:
      request.status === "PENDING"
        ? `Request sent for approval. ${request.email} gets the ${ROLE_LABELS[request.role].toLowerCase()} invitation only after ${approver} approves it.`
        : `No curator existed yet, so the one-time first-curator invitation was sent to ${request.email}.`,
  };
}

export async function approveInvitationAction(
  requestId: string,
  _previousState: InvitationReviewState,
  _formData: FormData,
): Promise<InvitationReviewState> {
  void _previousState;
  void _formData;
  if (!z.uuid().safeParse(requestId).success) return { message: UNKNOWN_REQUEST };
  if (!(await verifySession())) return { message: EXPIRED };

  let request: Awaited<ReturnType<typeof approveInvitationRequest>>;
  try {
    request = await approveInvitationRequest(requestId);
  } catch (error) {
    const failure = describeFailure(error, "The request could not be approved.", UNCONFIRMED_RESULT);
    refresh();
    return failure;
  }

  refresh();
  return { success: `Approved. A password-setup invitation was sent to ${request.email}.` };
}

export async function rejectInvitationAction(
  requestId: string,
  _previousState: InvitationReviewState,
  formData: FormData,
): Promise<InvitationReviewState> {
  void _previousState;
  if (!z.uuid().safeParse(requestId).success) return { message: UNKNOWN_REQUEST };
  if (!(await verifySession())) return { message: EXPIRED };
  const parsed = readRejectForm(formData);
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Enter a reason." };

  let request: Awaited<ReturnType<typeof rejectInvitationRequest>>;
  try {
    request = await rejectInvitationRequest(requestId, parsed.data.reason);
  } catch (error) {
    const failure = describeFailure(error, "The request could not be rejected.", UNCONFIRMED_RESULT);
    if (failure.uncertain) refresh();
    return failure;
  }

  refresh();
  return { success: `Rejected. No invitation was sent to ${request.email}.` };
}

export async function cancelInvitationAction(
  requestId: string,
  _previousState: InvitationReviewState,
  _formData: FormData,
): Promise<InvitationReviewState> {
  void _previousState;
  void _formData;
  if (!z.uuid().safeParse(requestId).success) return { message: UNKNOWN_REQUEST };
  if (!(await verifySession())) return { message: EXPIRED };

  try {
    await cancelInvitationRequest(requestId);
  } catch (error) {
    const failure = describeFailure(error, "The request could not be cancelled.", UNCONFIRMED_RESULT);
    if (failure.uncertain) refresh();
    return failure;
  }

  refresh();
  return { success: "Request cancelled. No invitation was sent." };
}

/** "Check status" for a request whose approval result was never confirmed. */
export async function reconcileInvitationAction(
  requestId: string,
  _previousState: InvitationReviewState,
  _formData: FormData,
): Promise<InvitationReviewState> {
  void _previousState;
  void _formData;
  if (!z.uuid().safeParse(requestId).success) return { message: UNKNOWN_REQUEST };
  if (!(await verifySession())) return { message: EXPIRED };

  let request: Awaited<ReturnType<typeof reconcileInvitationRequest>>;
  try {
    request = await reconcileInvitationRequest(requestId);
  } catch (error) {
    const failure = describeFailure(error, "The status check could not be completed.", UNCONFIRMED_RESULT);
    refresh();
    return failure;
  }

  refresh();
  if (request.status === "APPROVED") {
    return { success: `Confirmed: the invitation to ${request.email} was sent and the account is set up.` };
  }
  if (request.status === "PENDING") {
    return { success: `Confirmed: nothing was sent to ${request.email}. The request is waiting for approval again.` };
  }
  return { success: `Confirmed: nothing was sent to ${request.email}. You can send the first-curator invitation again.` };
}
