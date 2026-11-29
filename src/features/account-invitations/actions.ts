/** Authenticated Server Actions for invitation requests and their review. */

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ApiError } from "@/lib/api-client";
import { verifySession } from "@/lib/session";
import { fieldErrors } from "../user-accounts/form";
import {
  approveInvitationRequest,
  cancelInvitationRequest,
  createInvitationRequest,
  rejectInvitationRequest,
} from "./api";
import {
  emptyRequestValues,
  readInvitationRequestForm,
  readRejectForm,
  type InvitationRequestState,
  type InvitationReviewState,
} from "./form";
import { ROLE_LABELS } from "./types";

const EXPIRED = "Your session has expired. Sign in again.";
const UNKNOWN_REQUEST = "Unknown invitation request.";

function backendMessage(error: ApiError) {
  const body = error.body;
  return typeof body === "object" && body !== null && "message" in body && typeof body.message === "string"
    ? body.message
    : null;
}

/** 403/404/409 carry a message that says what to do (not your request, already reviewed, exists). */
function invitationError(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (error.status === 401) return EXPIRED;
    if ([400, 403, 404, 409, 429].includes(error.status)) return backendMessage(error) ?? fallback;
    if (error.status === 503) {
      return "The invitation email could not be sent, so the request is still waiting. Try again later.";
    }
    if (error.status >= 500) return backendMessage(error) ?? fallback;
  }
  return "The request could not be saved. Check your connection and try again.";
}

function refresh() {
  revalidatePath("/users");
  revalidatePath("/developer");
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
    return { values, message: invitationError(error, "The invitation request could not be saved.") };
  }

  refresh();
  const approver = request.approverRole === "DEVELOPER" ? "the Developer" : "a curator";
  return {
    values: emptyRequestValues(values.role),
    success:
      request.status === "PENDING"
        ? `Request sent for approval. ${request.email} gets the ${ROLE_LABELS[request.role].toLowerCase()} invitation only after ${approver} approves it.`
        : `No curator could approve yet, so the first curator invitation was sent to ${request.email}.`,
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
    return { message: invitationError(error, "The request could not be approved.") };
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
    return { message: invitationError(error, "The request could not be rejected.") };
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
    return { message: invitationError(error, "The request could not be cancelled.") };
  }

  refresh();
  return { success: "Request cancelled. No invitation was sent." };
}
