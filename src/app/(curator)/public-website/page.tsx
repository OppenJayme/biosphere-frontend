/** Curator workspace for public General Inquiries (SRS 4.8) and Visit Requests (SRS 4.9). */

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  PublicWebsiteWorkspace,
  type SubmissionSelection,
} from "@/components/public-website/PublicWebsiteWorkspace";
import type { SubmissionRows } from "@/components/public-website/SubmissionTable";
import { getInquiry, getInquiryHistory, listInquiries } from "@/features/inquiries/api";
import { getMailboxSyncStatus } from "@/features/mailbox-sync/api";
import type { Inquiry } from "@/features/inquiries/types";
import {
  PUBLIC_WEBSITE_PATH,
  hasListFilters,
  listFilterKey,
  parsePublicWebsiteQuery,
  parseSelectedId,
} from "@/features/public-submissions/query";
import { museumToday } from "@/features/public-submissions/schedule";
import {
  getCampusEntrySummary,
  getVisitCalendar,
  getVisitRequest,
  getVisitRequestHistory,
  listVisitRequests,
} from "@/features/visit-requests/api";
import { filterCalendarEvents, monthGridRange, monthOf } from "@/features/visit-requests/calendar";
import type { VisitCalendarData } from "@/components/public-website/VisitCalendar";
import type { VisitRequest } from "@/features/visit-requests/types";
import { hasCampusEntrySummary, isUpcomingVisit } from "@/features/visit-requests/workflow";
import { ApiError } from "@/lib/api-client";
import { getAccountInfo, verifySession } from "@/lib/session";
import { PageHeader } from "@/components/curator/PageHeader";
import { FlashToast } from "@/components/ui/toast";

// The page serves two menu items, so the browser tab follows the section shown.
export async function generateMetadata({ searchParams }: PublicWebsitePageProps): Promise<Metadata> {
  const tab = (await searchParams).tab;
  return { title: tab === "visits" ? "Visit Requests" : "General Inquiries" };
}

type PublicWebsitePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const NOTICES: Record<string, string> = {
  "inquiry-reviewed": "The inquiry was marked as reviewed.",
  "inquiry-closed": "The inquiry was closed.",
  referred: "A pending visit request was created from the inquiry. Approve a schedule when you are ready.",
  "note-added": "The note was added to the history.",
  "visit-approved": "The schedule was approved. Copy the campus-entry summary into the USC campus-entry process.",
  "visit-submitted": "The visit request was marked as submitted for campus entry.",
  "visit-completed": "The visit was marked as completed.",
  "visit-declined": "The visit request was declined.",
  "visit-cancelled": "The visit request was cancelled.",
  email: "",
};

/** What happened to the email an action triggered. Never report a failed send as delivered. */
const EMAIL_NOTICES: Record<string, { text: string; ok: boolean }> = {
  sent: { text: "The visitor was emailed.", ok: true },
  failed: {
    text: "The email to the visitor failed to send. Nothing else was undone. See the history for the reason, then send a message to try again.",
    ok: false,
  },
  "not-sent": {
    text: "No email was sent because email is not set up on the server. Nothing else was undone; contact the visitor another way.",
    ok: false,
  },
};

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function isUnauthorized(result: PromiseSettledResult<unknown>) {
  return result.status === "rejected" && result.reason instanceof ApiError && result.reason.status === 401;
}

function loadErrorMessage(error: unknown, what: string) {
  if (error instanceof ApiError && error.status === 403) {
    return `Your account does not have permission to view ${what}. Only curators can.`;
  }
  return `${what.charAt(0).toUpperCase()}${what.slice(1)} are temporarily unavailable. Check the backend connection and try again.`;
}

/** Settles to null instead of throwing, so one failed side request (history, summary) doesn't blank the page. */
async function optional<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect(`/login?from=${PUBLIC_WEBSITE_PATH}`);
    return null;
  }
}

async function loadSelection(
  kind: "inquiry" | "visit",
  id: string,
  known: Inquiry | VisitRequest | undefined,
): Promise<{ selection: SubmissionSelection | null; error?: string }> {
  try {
    if (kind === "inquiry") {
      const [record, history] = await Promise.all([
        known ? Promise.resolve(known as Inquiry) : getInquiry(id),
        optional(getInquiryHistory(id)),
      ]);
      return { selection: { kind, record, history } };
    }

    const [record, history] = await Promise.all([
      known ? Promise.resolve(known as VisitRequest) : getVisitRequest(id),
      optional(getVisitRequestHistory(id)),
    ]);
    // The backend has a summary only for Approved and Submitted visits (not Completed ones).
    const campusEntry = hasCampusEntrySummary(record) ? await optional(getCampusEntrySummary(id)) : null;
    return { selection: { kind, record, history, campusEntry } };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect(`/login?from=${PUBLIC_WEBSITE_PATH}`);
    const what = kind === "inquiry" ? "inquiry" : "visit request";
    return {
      selection: null,
      error:
        error instanceof ApiError && (error.status === 404 || error.status === 400)
          ? `This ${what} no longer exists. Choose another from the list.`
          : `The ${what} could not be loaded. Check the backend connection and try again.`,
    };
  }
}

export default async function PublicWebsitePage({ searchParams }: PublicWebsitePageProps) {
  if (!(await verifySession())) redirect(`/login?from=${PUBLIC_WEBSITE_PATH}`);

  const params = await searchParams;
  const query = parsePublicWebsiteQuery(params);
  const selectedId = parseSelectedId(params);
  const noticeKey = firstValue(params.notice) ?? "";
  const notice = noticeKey in NOTICES ? NOTICES[noticeKey] : undefined;
  const emailNotice = notice !== undefined ? EMAIL_NOTICES[firstValue(params.email) ?? ""] : undefined;
  // The default Pending status still narrows the request, though it is not a filter the curator set.
  const filtered = hasListFilters(query) || Boolean(query.status);
  // Status is typed per tab, so each list call adds its own.
  const listFilters = {
    search: query.search || undefined,
    submittedFrom: query.submittedFrom || undefined,
    submittedTo: query.submittedTo || undefined,
  };

  const calendarView = query.tab === "visits" && query.view === "calendar";
  // The calendar shows the requested month, or the museum's current month.
  const today = museumToday();
  const calendarMonth = calendarView ? query.month || monthOf(today) : "";
  const calendarRange = calendarView ? monthGridRange(calendarMonth) : null;

  // Unfiltered lists feed the stats and tab counts; the backend has no pagination for these yet.
  // The calendar view filters its own events, so it skips the filtered list request.
  const [inquiriesResult, visitsResult, filteredResult, calendarResult] = await Promise.allSettled([
    listInquiries(),
    listVisitRequests(),
    filtered && !calendarView
      ? query.tab === "inquiries"
        ? listInquiries({ ...listFilters, status: query.status || undefined })
        : listVisitRequests({
            ...listFilters,
            status: query.status || undefined,
            visitDateFrom: query.visitDateFrom || undefined,
            visitDateTo: query.visitDateTo || undefined,
          })
      : Promise.resolve(null),
    calendarRange ? getVisitCalendar(calendarRange.from, calendarRange.to) : Promise.resolve(null),
  ]);

  if ([inquiriesResult, visitsResult, filteredResult, calendarResult].some(isUnauthorized)) {
    redirect(`/login?from=${PUBLIC_WEBSITE_PATH}`);
  }

  const inquiries = inquiriesResult.status === "fulfilled" ? inquiriesResult.value : null;
  const visits = visitsResult.status === "fulfilled" ? visitsResult.value : null;

  let rows: SubmissionRows | null = null;
  let listError: string | undefined;
  const tabResult =
    filtered && !calendarView ? filteredResult : query.tab === "inquiries" ? inquiriesResult : visitsResult;

  let calendar: VisitCalendarData | null = null;
  if (calendarView) {
    calendar =
      calendarResult.status === "fulfilled"
        ? {
            month: calendarMonth,
            today,
            events: filterCalendarEvents(calendarResult.value ?? [], { status: query.status, search: query.search }),
          }
        : {
            month: calendarMonth,
            today,
            events: null,
            error: loadErrorMessage(calendarResult.reason, "approved visits"),
          };
  }

  if (tabResult.status === "rejected") {
    listError = loadErrorMessage(tabResult.reason, query.tab === "inquiries" ? "inquiries" : "visit requests");
  } else if (query.tab === "inquiries") {
    rows = { kind: "inquiry", items: (tabResult.value as Inquiry[] | null) ?? [] };
  } else {
    rows = { kind: "visit", items: (tabResult.value as VisitRequest[] | null) ?? [] };
  }

  const kind = query.tab === "inquiries" ? "inquiry" : "visit";
  // The list opens its first row; the calendar waits for the curator to choose a visit.
  const targetId = selectedId ?? (calendarView ? undefined : rows?.items[0]?.id);
  const known =
    targetId === undefined
      ? undefined
      : kind === "inquiry"
        ? inquiries?.find((item) => item.id === targetId)
        : visits?.find((item) => item.id === targetId);
  const { selection, error: selectionError } = targetId
    ? await loadSelection(kind, targetId, known)
    : { selection: null, error: undefined };

  const upcomingVisits = visits?.filter((item) => isUpcomingVisit(item)).length ?? null;
  // Counts per status for this section's filter chips, before search and date filters.
  const tabRecords: { status: string }[] | null = query.tab === "inquiries" ? inquiries : visits;
  const statusCounts = tabRecords
    ? tabRecords.reduce<Record<string, number>>((counts, item) => {
        counts[item.status] = (counts[item.status] ?? 0) + 1;
        return counts;
      }, {})
    : null;

  // The reply import status is only shown in a record's history, so skip it when nothing is selected.
  const [account, mailboxStatus] = await Promise.all([
    getAccountInfo(),
    selection ? optional(getMailboxSyncStatus()) : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-5">
      {query.tab === "inquiries" ? (
        <PageHeader
          title="General Inquiries"
          description="Questions visitors sent through the museum website's inquiry form."
          info="Replies are emailed from BioSphere. When reply checking is set up, a visitor's emailed reply is copied from the museum mailbox into the inquiry's history within a few minutes. Replies sent from a different address than the one on the inquiry stay in the mailbox."
        />
      ) : (
        <PageHeader
          title="Visit Requests"
          description={
            upcomingVisits === null
              ? "Requests from schools and groups to visit the museum."
              : `Requests from schools and groups to visit the museum. ${upcomingVisits === 1 ? "1 approved visit is" : `${upcomingVisits.toLocaleString()} approved visits are`} coming up.`
          }
          info="To approve a request, choose one of the visitor's preferred dates. Campus entry is arranged separately; BioSphere does not connect to the campus entry system."
        />
      )}

      {/* The outcome of the last action, shown once as a toast and then removed from the URL. */}
      <FlashToast
        message={notice !== undefined ? [notice, emailNotice?.text].filter(Boolean).join(" ") || null : null}
        tone={emailNotice && !emailNotice.ok ? "warning" : "success"}
        params="notice,email"
      />

      <PublicWebsiteWorkspace
        key={listFilterKey(query)}
        query={query}
        rows={rows}
        listError={listError}
        calendar={calendar}
        selection={selection}
        selectionError={selectionError}
        statusCounts={statusCounts}
        currentAccountId={account?.accountId ?? null}
        mailboxStatus={mailboxStatus}
      />
    </div>
  );
}
