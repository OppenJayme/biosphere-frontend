/**
 * Invitation approval (panel recommendation, 2026-11-29), shown on the curator Users page and
 * the Developer interface. A curator's request waits for the Developer, and a Developer's for a
 * curator; only after approval is the account created and the email sent. The backend decides
 * who may review or cancel (canReview / canCancel); these controls only follow its answer.
 */

"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { Panel } from "@/components/dashboard/Panel";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { ModalButton } from "@/components/ui/ModalButton";
import { notify, reportActionDone, useResultToast } from "@/components/ui/toast";
import {
  approveInvitationAction,
  cancelInvitationAction,
  rejectInvitationAction,
} from "@/features/account-invitations/actions";
import { REVIEW_NOTE_MAX_LENGTH, type InvitationReviewState } from "@/features/account-invitations/form";
import { ROLE_LABELS, type InvitationRequest } from "@/features/account-invitations/types";

const RECENT_DECISIONS = 5;

const approveClasses =
  "rounded-lg border border-forest-700 bg-forest-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-700 disabled:cursor-not-allowed disabled:opacity-60";
const rejectClasses =
  "rounded-lg border border-red-700 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 disabled:cursor-not-allowed disabled:opacity-60";
const quietClasses =
  "rounded-lg border border-zinc-400 px-3 py-1.5 text-xs font-semibold text-zinc-900 hover:bg-sage-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-700 disabled:cursor-not-allowed disabled:opacity-60";

// ISO date only: deterministic on server and client, so it cannot cause a hydration mismatch.
function isoDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toISOString().slice(0, 10);
}

function approverLabel(request: InvitationRequest) {
  return request.approverRole === "DEVELOPER" ? "the Developer" : "a curator";
}

function StatusBadge({ request }: { request: InvitationRequest }) {
  const styles: Record<InvitationRequest["status"], [string, string]> = {
    PENDING: ["Awaiting approval", "bg-amber-50 text-amber-800 ring-amber-200"],
    APPROVED: ["Approved, sent", "bg-emerald-50 text-emerald-700 ring-emerald-200"],
    REJECTED: ["Rejected", "bg-red-50 text-red-700 ring-red-200"],
    CANCELLED: ["Cancelled", "bg-zinc-100 text-zinc-600 ring-zinc-200"],
  };
  const [label, tone] = styles[request.status];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${tone}`}>{label}</span>;
}

function RequestSummary({ request }: { request: InvitationRequest }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-sm font-medium text-zinc-900" title={request.fullName}>
        {request.fullName}{" "}
        <span className="font-normal text-zinc-600">· {ROLE_LABELS[request.role]}</span>
      </p>
      <p className="truncate text-xs text-zinc-600" title={request.email}>
        {request.email}
      </p>
      <p className="mt-0.5 text-xs text-zinc-500">
        Requested by {request.requestedBy.fullName} ({ROLE_LABELS[request.requestedBy.role]}) on{" "}
        {isoDate(request.createdAt)}
      </p>
    </div>
  );
}

function ApproveControl({ request }: { request: InvitationRequest }) {
  const [state, action, pending] = useActionState<InvitationReviewState, FormData>(
    approveInvitationAction.bind(null, request.id),
    {},
  );
  useResultToast(state);
  return (
    <form action={action}>
      <ConfirmButton
        label="Approve"
        question={`Approve the invitation for ${request.fullName}?`}
        detail={`A ${ROLE_LABELS[request.role].toLowerCase()} account is created and a password-setup link is emailed to ${request.email}. Your approval is recorded in the audit log.`}
        confirmLabel="Yes, approve and send"
        pending={pending}
        pendingLabel="Sending invitation…"
        className={approveClasses}
      />
    </form>
  );
}

function RejectForm({ request }: { request: InvitationRequest }) {
  const [state, action, pending] = useActionState<InvitationReviewState, FormData>(
    rejectInvitationAction.bind(null, request.id),
    {},
  );
  const reasonId = useId();
  const initial = useRef(state);
  useEffect(() => {
    if (state === initial.current || !state.success) return;
    notify("success", state.success);
    reportActionDone();
  }, [state]);

  return (
    <form action={action} className="space-y-2">
      <label htmlFor={reasonId} className="block text-xs font-medium text-zinc-700">
        Reason (required, shown to {request.requestedBy.fullName})
      </label>
      <textarea
        id={reasonId}
        name="reason"
        // Not `required`: the confirm dialog makes the page inert, which would hide the
        // browser's validation bubble. The Server Action returns the message instead.
        aria-required="true"
        rows={3}
        maxLength={REVIEW_NOTE_MAX_LENGTH}
        placeholder="e.g. Not on the approved hiring list"
        className="mt-1 w-full resize-y rounded-lg border border-black/15 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-forest-700 focus:outline-none focus:ring-1 focus:ring-forest-700"
      />
      <ConfirmButton
        label="Reject request"
        question={`Reject the invitation for ${request.fullName}?`}
        detail="No account is created and no email is sent. The reason is recorded in the audit log."
        confirmLabel="Yes, reject"
        tone="danger"
        pending={pending}
        pendingLabel="Rejecting…"
        className={rejectClasses}
      />
      {state.message && (
        <p role="alert" className="text-xs font-medium text-red-700">
          {state.message}
        </p>
      )}
    </form>
  );
}

function CancelControl({ request }: { request: InvitationRequest }) {
  const [state, action, pending] = useActionState<InvitationReviewState, FormData>(
    cancelInvitationAction.bind(null, request.id),
    {},
  );
  useResultToast(state);
  return (
    <form action={action}>
      <ConfirmButton
        label="Cancel request"
        question="Cancel this invitation request?"
        detail="It is withdrawn and no email is sent. You can make a new request later."
        confirmLabel="Yes, cancel it"
        pending={pending}
        pendingLabel="Cancelling…"
        className={quietClasses}
      />
    </form>
  );
}

function RequestRow({ request }: { request: InvitationRequest }) {
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <RequestSummary request={request} />
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {request.canReview && (
          <>
            <ApproveControl request={request} />
            <ModalButton
              key={request.id}
              label="Reject"
              title={`Reject the request for ${request.fullName}`}
              description="Say why, so the person who asked knows what to do next."
              className={rejectClasses}
            >
              <RejectForm request={request} />
            </ModalButton>
          </>
        )}
        {request.canCancel && (
          <>
            <span className="text-xs text-zinc-600">Waiting for {approverLabel(request)}</span>
            <CancelControl request={request} />
          </>
        )}
        {!request.canReview && !request.canCancel && request.status === "PENDING" && (
          <span className="text-xs text-zinc-600">Waiting for {approverLabel(request)}</span>
        )}
      </div>
    </li>
  );
}

export function InvitationRequestsPanel({ requests }: { requests: InvitationRequest[] | null }) {
  const pending = (requests ?? []).filter((request) => request.status === "PENDING");
  const toReview = pending.filter((request) => request.canReview);
  const others = pending.filter((request) => !request.canReview);
  const decided = (requests ?? []).filter((request) => request.status !== "PENDING").slice(0, RECENT_DECISIONS);

  return (
    <Panel
      title="Invitation approvals"
      info="Every invitation needs a second person: a curator's request is approved by the Developer, and the Developer's by a curator. The email is sent only after approval, and every step is recorded in the audit log."
    >
      {requests === null ? (
        <p role="alert" className="text-sm text-red-700">
          Invitation requests could not be loaded. Reload the page or try again later.
        </p>
      ) : (
        <div className="space-y-5">
          <section aria-label="Waiting for your approval">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Waiting for your approval ({toReview.length})
            </h3>
            {toReview.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-600">Nothing needs your approval right now.</p>
            ) : (
              <ul className="divide-y divide-black/5">
                {toReview.map((request) => (
                  <RequestRow key={request.id} request={request} />
                ))}
              </ul>
            )}
          </section>

          {others.length > 0 && (
            <section aria-label="Other pending requests">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Waiting for someone else ({others.length})
              </h3>
              <ul className="divide-y divide-black/5">
                {others.map((request) => (
                  <RequestRow key={request.id} request={request} />
                ))}
              </ul>
            </section>
          )}

          {decided.length > 0 && (
            <section aria-label="Recent decisions">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Recent decisions</h3>
              <ul className="divide-y divide-black/5">
                {decided.map((request) => (
                  <li key={request.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between">
                    <RequestSummary request={request} />
                    <div className="shrink-0 text-left sm:max-w-64 sm:text-right">
                      <StatusBadge request={request} />
                      <p className="mt-1 text-xs text-zinc-600">
                        {request.reviewedBy
                          ? `${request.reviewedBy.fullName}, ${isoDate(request.reviewedAt)}`
                          : request.status === "CANCELLED"
                            ? "Withdrawn by the requester"
                            : null}
                      </p>
                      {request.reviewNote && <p className="mt-1 text-xs text-zinc-700">{request.reviewNote}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </Panel>
  );
}
