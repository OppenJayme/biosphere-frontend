/**
 * Invitation approval (panel recommendation, 2026-11-29), shown on the curator Users page and
 * the Developer interface. A curator's request waits for the Developer, and a Developer's for a
 * curator; only after approval is the account created and the email sent. The backend decides
 * who may review or cancel (canReview / canCancel); these controls only follow its answer.
 *
 * Laid out like the Users and Specimens tables: a white card, filter chips with counts, a table
 * with avatars and small status pills, and the same compact row buttons.
 */

"use client";

import { useActionState, useEffect, useId, useMemo, useRef, useState } from "react";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { FilterChips } from "@/components/ui/FilterChips";
import { InfoTip } from "@/components/ui/InfoTip";
import { ModalButton } from "@/components/ui/ModalButton";
import { notify, reportActionDone, useResultToast } from "@/components/ui/toast";
import {
  approveInvitationAction,
  cancelInvitationAction,
  rejectInvitationAction,
} from "@/features/account-invitations/actions";
import { REVIEW_NOTE_MAX_LENGTH, type InvitationReviewState } from "@/features/account-invitations/form";
import { ROLE_LABELS, type InvitationRequest } from "@/features/account-invitations/types";
import { avatarColor, initialsOf } from "@/features/user-accounts/view";

// Same compact row buttons as the specimen lifecycle and lot panels.
const BUTTON_PRIMARY =
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-forest-700 bg-forest-700 px-3 py-2 text-xs font-semibold text-white hover:bg-forest-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700 disabled:cursor-not-allowed disabled:opacity-60";
const BUTTON_DANGER =
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-60";
const BUTTON_QUIET =
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-black/15 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-sage-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700 disabled:cursor-not-allowed disabled:opacity-60";

// Same pill as the Users and Specimens tables.
const PILL = "rounded-full px-2.5 py-1 text-[0.6875rem] font-medium whitespace-nowrap";
const STATUS: Record<InvitationRequest["status"], [label: string, tone: string]> = {
  PENDING: ["Awaiting approval", "bg-amber-100 text-amber-700"],
  APPROVED: ["Approved", "bg-forest-100 text-forest-700"],
  REJECTED: ["Rejected", "bg-red-100 text-red-600"],
  CANCELLED: ["Cancelled", "bg-zinc-100 text-zinc-700"],
};

type Filter = "mine" | "pending" | "decided" | "all";

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function shortDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : DATE.format(date);
}

function approverLabel(request: InvitationRequest) {
  return request.approverRole === "DEVELOPER" ? "the Developer" : "a curator";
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
        className={BUTTON_PRIMARY}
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
    <form action={action} className="space-y-3">
      <div>
        <label htmlFor={reasonId} className="text-xs font-medium text-zinc-700">
          Reason <span className="font-normal text-zinc-500">(required, shown to {request.requestedBy.fullName})</span>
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
      </div>
      {state.message && (
        <p role="alert" className="text-xs text-red-700">
          {state.message}
        </p>
      )}
      <div className="flex justify-end">
        <ConfirmButton
          label="Reject request"
          question={`Reject the invitation for ${request.fullName}?`}
          detail="No account is created and no email is sent. The reason is recorded in the audit log."
          confirmLabel="Yes, reject"
          tone="danger"
          pending={pending}
          pendingLabel="Rejecting…"
          className={BUTTON_DANGER}
        />
      </div>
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
        className={BUTTON_QUIET}
      />
    </form>
  );
}

function RowActions({ request }: { request: InvitationRequest }) {
  if (request.canReview) {
    return (
      <div className="flex justify-end gap-2">
        <ApproveControl request={request} />
        <ModalButton
          key={request.id}
          label="Reject"
          title={`Reject the request for ${request.fullName}`}
          description="Say why, so the person who asked knows what to do next."
          className={BUTTON_DANGER}
        >
          <RejectForm request={request} />
        </ModalButton>
      </div>
    );
  }
  if (request.canCancel) {
    return (
      <div className="flex justify-end">
        <CancelControl request={request} />
      </div>
    );
  }
  if (request.status === "PENDING") {
    return <p className="text-right text-xs text-zinc-500">Waiting for {approverLabel(request)}</p>;
  }
  return null;
}

/** Who decided and when, or the rejection reason, under the status pill. */
function Outcome({ request }: { request: InvitationRequest }) {
  const [label, tone] = STATUS[request.status];
  let detail: string | null = null;
  if (request.status === "PENDING") detail = request.canCancel ? `Waiting for ${approverLabel(request)}` : null;
  else if (request.reviewedBy) detail = `by ${request.reviewedBy.fullName}, ${shortDate(request.reviewedAt)}`;
  else if (request.status === "CANCELLED") detail = "Withdrawn by the requester";
  return (
    <div className="space-y-1">
      <span className={`${PILL} ${tone}`}>{label}</span>
      {detail && <p className="text-xs text-zinc-500">{detail}</p>}
      {request.reviewNote && (
        <p className="max-w-56 text-xs text-zinc-700" title={request.reviewNote}>
          “{request.reviewNote}”
        </p>
      )}
    </div>
  );
}

export function InvitationRequestsPanel({ requests }: { requests: InvitationRequest[] | null }) {
  const counts = useMemo(() => {
    const list = requests ?? [];
    return {
      mine: list.filter((request) => request.canReview).length,
      pending: list.filter((request) => request.status === "PENDING").length,
      decided: list.filter((request) => request.status !== "PENDING").length,
      all: list.length,
    };
  }, [requests]);
  // Open on what needs this person; fall back to everything still pending.
  const [filter, setFilter] = useState<Filter>(counts.mine > 0 ? "mine" : "pending");

  const rows = (requests ?? []).filter((request) => {
    if (filter === "mine") return request.canReview;
    if (filter === "pending") return request.status === "PENDING";
    if (filter === "decided") return request.status !== "PENDING";
    return true;
  });

  const empty: Record<Filter, string> = {
    mine: "Nothing needs your approval right now.",
    pending: "No invitation requests are waiting.",
    decided: "No requests have been decided yet.",
    all: "No invitation requests yet.",
  };

  return (
    <section className="min-w-0 space-y-4 rounded-xl border border-black/10 bg-white p-5" aria-labelledby="invitation-approvals">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="invitation-approvals" className="flex items-center gap-2 text-base font-semibold text-zinc-900">
          Invitation approvals
          <InfoTip label="Invitation approvals" align="start">
            Every invitation needs a second person. A curator&apos;s request is approved by the Developer, and the
            Developer&apos;s by a curator. The email is sent only after approval, and every step is recorded in the
            audit log.
          </InfoTip>
          {counts.mine > 0 && (
            <span className={`${PILL} bg-amber-100 text-amber-700`}>{counts.mine} need your approval</span>
          )}
        </h2>
        {requests !== null && (
          <FilterChips
            label="Filter invitation requests"
            chips={[
              { label: "Needs my approval", count: counts.mine, active: filter === "mine", onClick: () => setFilter("mine") },
              { label: "All pending", count: counts.pending, active: filter === "pending", onClick: () => setFilter("pending") },
              { label: "Decided", count: counts.decided, active: filter === "decided", onClick: () => setFilter("decided") },
              { label: "All", count: counts.all, active: filter === "all", onClick: () => setFilter("all") },
            ]}
          />
        )}
      </div>

      {requests === null ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
          Invitation requests could not be loaded. Reload the page or try again later.
        </p>
      ) : rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-zinc-500">{empty[filter]}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-black/10 text-xs text-zinc-500">
                <th className="py-2 pr-3 pl-3 font-medium">Invitee</th>
                <th className="py-2 pr-3 font-medium">Role</th>
                <th className="py-2 pr-3 font-medium">Requested by</th>
                <th className="py-2 pr-3 font-medium">Requested On</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-0">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {rows.map((request) => (
                <tr key={request.id} className={request.canReview ? "bg-amber-50/40" : undefined}>
                  <td className="py-2.5 pr-3 pl-3">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${avatarColor(request.id)}`}
                      >
                        {initialsOf(request.fullName)}
                      </span>
                      <div className="min-w-0">
                        <p className="max-w-56 truncate font-medium text-zinc-900" title={request.fullName}>
                          {request.fullName}
                        </p>
                        <p className="max-w-56 truncate text-xs text-zinc-500" title={request.email}>
                          {request.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap text-zinc-700">{ROLE_LABELS[request.role]}</td>
                  <td className="py-2.5 pr-3 whitespace-nowrap text-zinc-600">
                    {request.requestedBy.fullName}
                    <span className="block text-xs text-zinc-500">{ROLE_LABELS[request.requestedBy.role]}</span>
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap text-zinc-500">{shortDate(request.createdAt)}</td>
                  <td className="py-2.5 pr-3 align-middle">
                    <Outcome request={request} />
                  </td>
                  <td className="py-2.5 pr-0">
                    <RowActions request={request} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
