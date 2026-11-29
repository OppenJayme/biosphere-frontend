"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Inquiry } from "@/features/inquiries/types";
import { inquiryTypeLabel } from "@/features/inquiries/workflow";
import { timestampParts } from "@/features/public-submissions/format";
import { formatScheduleDate, formatScheduleTime } from "@/features/public-submissions/schedule";
import type { VisitRequest } from "@/features/visit-requests/types";
import { InquiryStatusBadge, VisitStatusBadge } from "./StatusBadge";

export type SubmissionRows = { kind: "inquiry"; items: Inquiry[] } | { kind: "visit"; items: VisitRequest[] };

const headerClasses = "py-2 pr-3 font-medium";

function Received({ iso }: { iso: string }) {
  const { date, time } = timestampParts(iso);
  return (
    <td className="whitespace-nowrap py-3 pr-3 pl-3 text-xs text-zinc-600">
      <time dateTime={iso}>
        <span className="block">{date}</span>
        <span className="block text-zinc-400">{time}</span>
      </time>
    </td>
  );
}

function scheduleSummary(request: VisitRequest) {
  const schedule = request.approvedSchedule ?? request.preferredSchedules[0];
  if (!schedule) return null;
  return {
    approved: request.approvedSchedule !== null,
    date: formatScheduleDate(schedule.date),
    time: `${formatScheduleTime(schedule.startTime)} – ${formatScheduleTime(schedule.endTime)}`,
    more: request.approvedSchedule ? 0 : request.preferredSchedules.length - 1,
  };
}

export function SubmissionTable({
  rows,
  selectedId,
  hrefFor,
  onSelectedRowActivate,
  compact = false,
}: {
  rows: SubmissionRows;
  /** Received and the sender only, for a list narrowed beside the open record. */
  compact?: boolean;
  selectedId: string | null;
  hrefFor: (id: string) => string;
  /** The selection won't change for the row already selected, so the caller responds here instead. */
  onSelectedRowActivate: () => void;
}) {
  const router = useRouter();

  function rowProps(id: string) {
    const selected = id === selectedId;
    return {
      // The name cell holds the keyboard-focusable link; the whole row is a larger mouse target.
      onClick: () => (selected ? onSelectedRowActivate() : router.push(hrefFor(id), { scroll: false })),
      className: `cursor-pointer border-l-4 align-top transition-colors ${
        selected ? "border-forest-600 bg-forest-50" : "border-transparent hover:bg-sage-50"
      }`,
    };
  }

  function nameLink(id: string, name: string) {
    return (
      <Link
        href={hrefFor(id)}
        aria-current={id === selectedId ? "true" : undefined}
        scroll={false}
        onClick={(event) => event.stopPropagation()}
        onNavigate={(event) => {
          // onNavigate excludes modified/new-tab clicks, so those still open the record.
          if (id !== selectedId) return;
          event.preventDefault();
          onSelectedRowActivate();
        }}
        className="font-medium text-zinc-900 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-700"
      >
        {name}
      </Link>
    );
  }

  if (rows.kind === "inquiry") {
    return (
      <div className="@container overflow-x-auto">
        <table className="w-full min-w-[20rem] text-left text-sm">
          <thead>
            <tr className="border-b border-black/10 text-xs text-zinc-500">
              <th className={`${headerClasses} pl-3`}>Received</th>
              <th className={headerClasses}>From</th>
              {!compact && (
                <>
                  <th className={`${headerClasses} hidden @lg:table-cell`}>Topic</th>
                  <th className={`${headerClasses} hidden @5xl:table-cell`}>Message</th>
                  <th className="py-2 font-medium">Status</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {rows.items.map((inquiry) => (
              <tr key={inquiry.id} {...rowProps(inquiry.id)}>
                <Received iso={inquiry.createdAt} />
                <td className="py-3 pr-3">
                  <div className="min-w-0">
                    {nameLink(inquiry.id, inquiry.name)}
                    <p className="line-clamp-2 text-xs text-zinc-500 wrap-anywhere">{inquiry.organization ?? inquiry.email}</p>
                    {/* A narrow list (beside the open record) drops the Topic column and shows it here. */}
                    <p className="text-xs text-zinc-700 @lg:hidden">{inquiryTypeLabel(inquiry.inquiryType)}</p>
                  </div>
                </td>
                {!compact && (
                  <>
                <td className="hidden py-3 pr-3 text-zinc-700 @lg:table-cell">{inquiryTypeLabel(inquiry.inquiryType)}</td>
                <td className="hidden py-3 pr-3 text-zinc-600 @5xl:table-cell">
                  <p className="line-clamp-2 max-w-[22rem] break-words">{inquiry.message}</p>
                </td>
                <td className="py-3 @max-xl:*:whitespace-normal @max-xl:*:rounded-lg">
                  <InquiryStatusBadge status={inquiry.status} />
                </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="@container overflow-x-auto">
      <table className="w-full min-w-[20rem] text-left text-sm">
        <thead>
          <tr className="border-b border-black/10 text-xs text-zinc-500">
            <th className={`${headerClasses} pl-3`}>Received</th>
            <th className={headerClasses}>Contact</th>
            {!compact && (
              <>
                <th className={headerClasses}>Schedule</th>
                <th className={`${headerClasses} hidden text-right @xl:table-cell`}>Visitors</th>
                <th className="py-2 font-medium">Status</th>
              </>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-black/5">
          {rows.items.map((request) => {
            const schedule = scheduleSummary(request);
            return (
              <tr key={request.id} {...rowProps(request.id)}>
                <Received iso={request.createdAt} />
                <td className="py-3 pr-3">
                  <div className="min-w-0">
                    {nameLink(request.id, request.name)}
                    <p className="line-clamp-2 text-xs text-zinc-500 wrap-anywhere">{request.organization}</p>
                  </div>
                </td>
                {!compact && (
                  <>
                <td className="whitespace-nowrap py-3 pr-3 text-xs text-zinc-700">
                  {schedule ? (
                    <>
                      <span className="block text-xs text-zinc-500">
                        {schedule.approved ? "Approved" : "Preferred"}
                        {schedule.more > 0 && ` · +${schedule.more} more`}
                      </span>
                      <span className="block">{schedule.date}</span>
                      <span className="block text-zinc-500">{schedule.time}</span>
                    </>
                  ) : (
                    <span className="text-zinc-400">No schedule given</span>
                  )}
                </td>
                <td className="hidden py-3 pr-3 text-right tabular-nums text-zinc-700 @xl:table-cell">{request.visitorCount}</td>
                <td className="py-3 @max-xl:*:whitespace-normal @max-xl:*:rounded-lg">
                  <VisitStatusBadge status={request.status} />
                </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
