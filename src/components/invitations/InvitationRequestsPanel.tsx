/**
 * Invitation approval (panel recommendation, 2026-11-29), shown on the curator Users page and
 * the Developer interface. A curator's request waits for the Developer, and a Developer's for a
 * curator; only after approval is the account created and the email sent. The backend decides
 * who may review, cancel or check (canReview / canCancel / canReconcile); these controls only
 * follow its answer.
 *
 * The backend filters, counts and pages (PR review, 2026-11-30), so the chips, counts, empty
 * states and pages always describe every matching request, not a truncated list. The view and
 * page live in the URL. Laid out like the Users and Specimens tables.
 */

"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useTransition } from "react";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { FilterChips } from "@/components/ui/FilterChips";
import { InfoTip } from "@/components/ui/InfoTip";
import { ModalButton } from "@/components/ui/ModalButton";
import { TablePagination } from "@/components/ui/TablePagination";
import { notify, reportActionDone, useResultToast } from "@/components/ui/toast";
import {
  approveInvitationAction,
  cancelInvitationAction,
  reconcileInvitationAction,
  rejectInvitationAction,
} from "@/features/account-invitations/actions";
import { REVIEW_NOTE_MAX_LENGTH, type InvitationReviewState } from "@/features/account-invitations/form";
import {
  INVITATION_PAGE_SIZES,
  INVITATION_QUERY_KEYS,
  ROLE_LABELS,
  type InvitationRequest,
  type InvitationRequestPage,
  type InvitationView,
} from "@/features/account-invitations/types";
import { avatarColor, initialsOf } from "@/features/user-accounts/view";
import { RequiredMark } from "@/components/ui/RequiredMark";

const ANCHOR = "invitation-approvals";

// Same compact row buttons as the specimen lifecycle and lot panels.
const BUTTON_PRIMARY =
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-forest-700 bg-forest-700 px-3 py-2 text-xs font-semibold text-white hover:bg-forest-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700 disabled:cursor-not-allowed disabled:opacity-60";
const BUTTON_DANGER =
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-60";
const BUTTON_QUIET =
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-black/15 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-sage-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700 disabled:cursor-not-allowed disabled:opacity-60";

// Same pill as the Users and Specimens tables.
const PILL = "rounded-full px-2.5 py-1 text-[0.6875rem] font-medium whitespace-nowrap";

function statusPill(request: InvitationRequest): [label: string, tone: string] {
  switch (request.status) {
    case "PENDING":
      return ["Awaiting approval", "bg-amber-100 text-amber-700"];
    case "PROVISIONING":
      return request.needsCheck
        ? ["Unconfirmed", "bg-orange-100 text-orange-800"]
        : ["Sending…", "bg-sky-100 text-sky-800"];
    case "APPROVED":
      return ["Approved", "bg-forest-100 text-forest-700"];
    case "REJECTED":
      return ["Rejected", "bg-red-100 text-red-600"];
    case "CANCELLED":
      return ["Cancelled", "bg-zinc-100 text-zinc-700"];
  }
}

const EMPTY: Record<InvitationView, string> = {
  "needs-action": "Nothing needs your action right now.",
  open: "No invitation requests are waiting.",
  decided: "No requests have been decided yet.",
  all: "No invitation requests yet.",
};

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function shortDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : DATE.format(date);
}

function approverLabel(request: InvitationRequest) {
  return request.approverRole === "DEVELOPER" ? "the Developer" : "a curator";
}

/** Toasts a row action's result; an unconfirmed result stays on screen until dismissed. */
function useRowResult(state: InvitationReviewState) {
  useResultToast(state.uncertain ? {} : state);
  const initial = useRef(state);
  useEffect(() => {
    if (state === initial.current || !state.uncertain || !state.message) return;
    notify("warning", state.message);
  }, [state]);
}

function ApproveControl({ request }: { request: InvitationRequest }) {
  const [state, action, pending] = useActionState<InvitationReviewState, FormData>(
    approveInvitationAction.bind(null, request.id),
    {},
  );
  useRowResult(state);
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
          Reason<RequiredMark /> <span className="font-normal text-zinc-500">(shown to {request.requestedBy.fullName})</span>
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
        <p role="alert" className={`text-xs ${state.uncertain ? "text-orange-800" : "text-red-700"}`}>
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
  useRowResult(state);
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

/** Settles an approval whose result was never confirmed, against the account records. */
function ReconcileControl({ request }: { request: InvitationRequest }) {
  const [state, action, pending] = useActionState<InvitationReviewState, FormData>(
    reconcileInvitationAction.bind(null, request.id),
    {},
  );
  useRowResult(state);
  return (
    <form action={action}>
      <ConfirmButton
        label="Check status"
        question={`Check the invitation for ${request.fullName}?`}
        detail="BioSphere looks up whether the account was created. If it was, the request is marked approved and no second email is sent. If nothing was created, the request goes back to waiting."
        confirmLabel="Check now"
        pending={pending}
        pendingLabel="Checking…"
        className={BUTTON_PRIMARY}
      />
    </form>
  );
}

function RowActions({ request }: { request: InvitationRequest }) {
  if (request.canReconcile) {
    return (
      <div className="flex justify-end">
        <ReconcileControl request={request} />
      </div>
    );
  }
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
  if (request.status === "PROVISIONING") {
    return (
      <p className="text-right text-xs text-zinc-500">
        {request.needsCheck ? `Waiting for ${approverLabel(request)} to check it` : "Being sent"}
      </p>
    );
  }
  return null;
}

/** Who decided and when, or the rejection reason, under the status pill. */
function Outcome({ request }: { request: InvitationRequest }) {
  const [label, tone] = statusPill(request);
  let detail: string | null = null;
  if (request.status === "PENDING") detail = request.canCancel ? `Waiting for ${approverLabel(request)}` : null;
  else if (request.status === "PROVISIONING") {
    detail = request.needsCheck ? "The result was not confirmed" : `Approved by ${request.reviewedBy?.fullName ?? "the Developer"}`;
  } else if (request.reviewedBy) detail = `by ${request.reviewedBy.fullName}, ${shortDate(request.reviewedAt)}`;
  else if (request.status === "CANCELLED") detail = request.bootstrap ? null : "Withdrawn by the requester";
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

function ReloadButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      onClick={() => startTransition(() => router.refresh())}
      disabled={pending}
      className={BUTTON_QUIET}
    >
      {pending ? "Reloading…" : "Reload list"}
    </button>
  );
}

export function InvitationRequestsPanel({
  table,
  basePath,
  params,
}: {
  /** The backend's page for the current view, or null when it could not be loaded. */
  table: { view: InvitationView; page: InvitationRequestPage } | null;
  /** The page this panel sits on, for its links ("/users" or "/developer"). */
  basePath: string;
  /** The page's other search params, kept when the view or page changes. */
  params: Record<string, string>;
}) {
  function href(next: { view?: InvitationView; page?: number; limit?: number }) {
    const search = new URLSearchParams(params);
    const view = next.view ?? table?.view;
    if (view) search.set(INVITATION_QUERY_KEYS.view, view);
    search.set(INVITATION_QUERY_KEYS.page, String(next.page ?? 1));
    const limit = next.limit ?? table?.page.limit;
    if (limit) search.set(INVITATION_QUERY_KEYS.limit, String(limit));
    return `${basePath}?${search.toString()}#${ANCHOR}`;
  }

  const counts = table?.page.counts;

  return (
    <section id={ANCHOR} className="min-w-0 scroll-mt-4 space-y-4 rounded-xl border border-black/10 bg-white p-5" aria-labelledby={`${ANCHOR}-title`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={`${ANCHOR}-title`} className="flex items-center gap-2 text-base font-semibold text-zinc-900">
          Invitation approvals
          <InfoTip label="Invitation approvals" align="start">
            Every invitation needs a second person. A curator&apos;s request is approved by the Developer, and the
            Developer&apos;s by a curator. The email is sent only after approval, and every step is recorded in the
            audit log.
          </InfoTip>
          {counts && counts.needsAction > 0 && (
            <span className={`${PILL} bg-amber-100 text-amber-700`}>{counts.needsAction} need your action</span>
          )}
        </h2>
        <ReloadButton />
      </div>

      {table === null || !counts ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
          Invitation requests could not be loaded. Use Reload list, or try again later.
        </p>
      ) : (
        <>
          <FilterChips
            label="Filter invitation requests"
            chips={[
              { label: "Needs my action", count: counts.needsAction, active: table.view === "needs-action", href: href({ view: "needs-action" }) },
              { label: "Open", count: counts.open, active: table.view === "open", href: href({ view: "open" }) },
              { label: "Decided", count: counts.decided, active: table.view === "decided", href: href({ view: "decided" }) },
              { label: "All", count: counts.all, active: table.view === "all", href: href({ view: "all" }) },
            ]}
          />

          {table.page.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              {table.page.total > 0 ? "There are no requests on this page." : EMPTY[table.view]}
            </p>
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
                  {table.page.items.map((request) => (
                    <tr
                      key={request.id}
                      className={request.canReview || request.canReconcile ? "bg-amber-50/40" : undefined}
                    >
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

          {table.page.total > 0 && (
            <TablePagination
              label="Invitation request pages"
              noun="requests"
              sizes={INVITATION_PAGE_SIZES}
              page={table.page.page}
              pageSize={table.page.limit}
              total={table.page.total}
              hrefFor={(page) => href({ page })}
              sizeHrefFor={(limit) => href({ limit, page: 1 })}
            />
          )}
        </>
      )}
    </section>
  );
}
