"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CollapseIcon,
  ExpandIcon,
} from "@/components/icons";
import type { Inquiry } from "@/features/inquiries/types";
import type { MailboxSyncStatus } from "@/features/mailbox-sync/types";
import { useOptionalNotificationFeed } from "@/features/notifications/notification-feed";
import type { CommunicationEntry } from "@/features/public-submissions/history";
import { historySignature, replyEntryIdsFor } from "@/features/public-submissions/reply-alerts";
import { useLiveHistory } from "@/features/public-submissions/use-live-history";
import { hasListFilters, publicWebsiteHref, type PublicWebsiteQuery } from "@/features/public-submissions/query";
import type { CampusEntrySummary, VisitRequest } from "@/features/visit-requests/types";
import { InquiryDetail } from "./InquiryDetail";
import { PublicWebsiteToolbar } from "./PublicWebsiteToolbar";
import { SubmissionTable, type SubmissionRows } from "./SubmissionTable";
import { VisitCalendar, type VisitCalendarData } from "./VisitCalendar";
import { VisitRequestDetail } from "./VisitRequestDetail";

export type SubmissionSelection =
  | { kind: "inquiry"; record: Inquiry; history: CommunicationEntry[] | null }
  | {
      kind: "visit";
      record: VisitRequest;
      history: CommunicationEntry[] | null;
      campusEntry: CampusEntrySummary | null;
    };

const PAGE_SIZES = [10, 25, 50];

/** Remembers on this device whether the curator collapsed the list beside the record. */
const COMPACT_LIST_KEY = "biosphere.visitorList.compact";
const SIDE_BY_SIDE_QUERY = "(min-width: 1280px)";

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia(SIDE_BY_SIDE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True when the list and the record sit side by side (xl and up). */
function useWideScreen() {
  return useSyncExternalStore(
    subscribeToWidth,
    () => window.matchMedia(SIDE_BY_SIDE_QUERY).matches,
    () => false,
  );
}

function EmptyDetail({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-black/10 bg-white p-5">
      <p className="py-6 text-center text-xs text-zinc-500">{message}</p>
    </div>
  );
}

export function PublicWebsiteWorkspace({
  query,
  rows,
  listError,
  calendar,
  selection,
  selectionError,
  statusCounts,
  currentAccountId,
  mailboxStatus,
}: {
  query: PublicWebsiteQuery;
  rows: SubmissionRows | null;
  listError?: string;
  /** Present only in the Visit Requests calendar view. */
  calendar: VisitCalendarData | null;
  selection: SubmissionSelection | null;
  selectionError?: string;
  statusCounts: Record<string, number> | null;
  currentAccountId: string | null;
  /** Museum mailbox reply import status for the history panels; null when it could not be loaded. */
  mailboxStatus: MailboxSyncStatus | null;
}) {
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const total = rows?.items.length ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  // Open on the page that holds the selected record, so a selection made elsewhere stays visible.
  const selectedIndex = rows && selection ? rows.items.findIndex((item) => item.id === selection.record.id) : -1;
  const [page, setPage] = useState(selectedIndex >= 0 ? Math.floor(selectedIndex / pageSize) + 1 : 1);
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;

  const pageRows: SubmissionRows | null = rows
    ? rows.kind === "inquiry"
      ? { kind: "inquiry", items: rows.items.slice(start, start + pageSize) }
      : { kind: "visit", items: rows.items.slice(start, start + pageSize) }
    : null;

  const returnQuery = {
    tab: query.tab,
    status: query.status,
    search: query.search,
    submittedFrom: query.submittedFrom,
    submittedTo: query.submittedTo,
    visitDateFrom: query.visitDateFrom,
    visitDateTo: query.visitDateTo,
    ...(query.tab === "visits" && { view: query.view, month: query.month }),
  };
  // Visit Requests in Calendar view (the page only loads calendar data for that view).
  const calendarQuery = query.tab === "visits" && query.view === "calendar" ? query : null;
  const hrefFor = (id: string) => publicWebsiteHref(query, { selected: id });
  const recordLabel = query.tab === "inquiries" ? "inquiries" : "visit requests";
  const managementTitle = query.tab === "inquiries" ? "General Inquiry Management" : "Visit Request Management";
  const filtered = hasListFilters(query);

  // Wide screens show the list and the selected record side by side (curator feedback, 2026-11-29:
  // other tabs keep the selection beside the list). The calendar needs the full width, and narrower
  // screens stack, so there the record is brought into view when a row is picked, including the
  // one already selected. The first load and saves within a record keep the curator where they are.
  const sideBySide = !calendarQuery;

  // With the sidebar expanded the record gets cramped, so the list can collapse to Received and From
  // (curator feedback, 2026-11-29). It only applies beside the record; stacked, the list keeps its
  // columns.
  const wideScreen = useWideScreen();
  const [compactPreference, setCompactPreference] = useState(false);
  useEffect(() => {
    try {
      // Read after mount so the server render and the first client render match.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from device storage
      setCompactPreference(window.localStorage.getItem(COMPACT_LIST_KEY) === "true");
    } catch {
      // Storage can be blocked; the list then starts expanded.
    }
  }, []);
  const compactList = sideBySide && wideScreen && compactPreference;
  function toggleCompactList() {
    const next = !compactPreference;
    setCompactPreference(next);
    try {
      window.localStorage.setItem(COMPACT_LIST_KEY, String(next));
    } catch {
      // Not remembered, but the toggle still works for this visit.
    }
  }
  const managementRef = useRef<HTMLElement>(null);
  const selectedId = selection?.record.id;
  const selectedKind = selection?.kind ?? null;

  // The bell and the open conversation keep each other current: a reply the bell lists for this
  // record is fetched at once, and a change in this conversation (a new reply, or a curator
  // answering one) refreshes the bell instead of waiting for its next poll.
  const notificationFeed = useOptionalNotificationFeed();
  const refreshNotifications = notificationFeed?.refresh;
  const liveHistory = useLiveHistory(
    selectedKind,
    selectedId ?? null,
    selection?.history ?? null,
    replyEntryIdsFor(notificationFeed?.feed?.items, selectedKind, selectedId ?? null),
  );
  const conversationKey = selectedId ? `${selectedKind}:${selectedId}` : null;
  const conversationSignature = historySignature(liveHistory);
  const seenConversation = useRef({ key: conversationKey, signature: conversationSignature });
  useEffect(() => {
    const seen = seenConversation.current;
    seenConversation.current = { key: conversationKey, signature: conversationSignature };
    if (conversationKey && seen.key === conversationKey && seen.signature !== conversationSignature) {
      void refreshNotifications?.();
    }
  }, [conversationKey, conversationSignature, refreshNotifications]);

  const previousSelectedId = useRef(selectedId);
  const showManagement = useCallback(() => {
    // Beside the list (xl and up) the record is already in view.
    if (sideBySide && window.matchMedia("(min-width: 1280px)").matches) return;
    managementRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [sideBySide]);
  useEffect(() => {
    if (selectedId && selectedId !== previousSelectedId.current) showManagement();
    previousSelectedId.current = selectedId;
  }, [selectedId, showManagement]);

  return (
    <div className="space-y-4">
      <PublicWebsiteToolbar query={query} statusCounts={statusCounts} />

      <div
        className={
          sideBySide
            ? `grid grid-cols-1 items-start gap-6 xl:gap-4 ${
                compactList
                  ? "xl:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]"
                  : "xl:grid-cols-2 2xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
              }`
            : "space-y-6"
        }
      >
        <section
          id="submission-list"
          aria-label={calendarQuery ? "Visit calendar" : `${recordLabel} list`}
          className="min-w-0 scroll-mt-20 space-y-4 rounded-xl border border-black/10 bg-white p-5"
        >
          {calendarQuery && calendar ? (
            <VisitCalendar
              data={calendar}
              query={calendarQuery}
              selectedId={selection?.record.id ?? null}
              onSelectedEventActivate={showManagement}
            />
          ) : listError ? (
            <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-semibold">Unable to load {recordLabel}</p>
              <p className="mt-1">{listError}</p>
              <Link
                href={publicWebsiteHref(query)}
                className="mt-3 inline-flex rounded-lg bg-forest-700 px-3 py-2 font-semibold text-white hover:bg-forest-800"
              >
                Retry
              </Link>
            </div>
          ) : pageRows && total > 0 ? (
            <>
              {sideBySide && wideScreen && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={toggleCompactList}
                    aria-pressed={compactList}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-400 px-2.5 py-1 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700"
                  >
                    {compactList ? <ExpandIcon className="h-3.5 w-3.5" /> : <CollapseIcon className="h-3.5 w-3.5" />}
                    {compactList ? "Expand all" : "Collapse all"}
                  </button>
                </div>
              )}
              <SubmissionTable
                rows={pageRows}
                selectedId={selection?.record.id ?? null}
                hrefFor={hrefFor}
                onSelectedRowActivate={showManagement}
                compact={compactList}
              />
            </>
          ) : (
            <p className="py-10 text-center text-sm text-zinc-500">
              {filtered
                ? `No ${recordLabel} match these filters.`
                : query.status === "PENDING"
                  ? `No pending ${recordLabel}. Choose All to see earlier ones.`
                  : `No ${recordLabel} yet. New submissions from the public website appear here.`}
            </p>
          )}

          {!calendarQuery && !listError && total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/10 pt-4 text-xs text-zinc-500">
              <p aria-live="polite">
                Showing {start + 1} to {Math.min(start + pageSize, total)} of {total} {recordLabel}
              </p>
              <nav aria-label="Pagination" className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  aria-label="Previous page"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-600 hover:bg-sage-100 disabled:text-zinc-300 disabled:hover:bg-transparent"
                >
                  <ChevronLeftIcon className="h-3.5 w-3.5" />
                </button>
                <span className="px-2 tabular-nums">
                  Page {currentPage} of {pageCount}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage === pageCount}
                  aria-label="Next page"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-600 hover:bg-sage-100 disabled:text-zinc-300 disabled:hover:bg-transparent"
                >
                  <ChevronRightIcon className="h-3.5 w-3.5" />
                </button>
              </nav>
              <div className="relative">
                <label htmlFor="submission-page-size" className="sr-only">
                  Rows per page
                </label>
                <select
                  id="submission-page-size"
                  value={pageSize}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(1);
                  }}
                  className="appearance-none rounded-md border border-black/15 bg-white py-1 pl-2.5 pr-7 text-xs text-zinc-700 focus:border-forest-700 focus:outline-none"
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size} / page
                    </option>
                  ))}
                </select>
                <ChevronDownIcon className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 text-zinc-400" />
              </div>
            </div>
          )}
        </section>

        <section
          ref={managementRef}
          aria-labelledby="submission-management-heading"
          className={`@container min-w-0 scroll-mt-20 space-y-3 ${
            sideBySide ? "xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto xl:pr-1" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id="submission-management-heading" className="text-lg font-semibold text-zinc-900">
              {managementTitle}
            </h2>
            <a
              href="#submission-list"
              className={`${sideBySide ? "xl:hidden " : ""}inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-forest-800 hover:bg-forest-100 focus-visible:outline-2 focus-visible:outline-forest-700`}
            >
              <ChevronUpIcon className="h-3.5 w-3.5" />
              Back to list
            </a>
          </div>
          {selectionError ? (
            <EmptyDetail message={selectionError} />
          ) : selection?.kind === "inquiry" ? (
            <InquiryDetail
              inquiry={selection.record}
              history={liveHistory}
              returnQuery={returnQuery}
              currentAccountId={currentAccountId}
              mailboxStatus={mailboxStatus}
            />
          ) : selection?.kind === "visit" ? (
            <VisitRequestDetail
              request={selection.record}
              history={liveHistory}
              campusEntry={selection.campusEntry}
              returnQuery={returnQuery}
              currentAccountId={currentAccountId}
              mailboxStatus={mailboxStatus}
            />
          ) : (
            <EmptyDetail
              message={
                calendarQuery
                  ? "Choose a visit on the calendar to see its details here."
                  : `Select one of the ${recordLabel} to see its details here.`
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}
