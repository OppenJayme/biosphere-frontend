/**
 * The Developer's read-only audit log, laid out like the curator Audit Log (same toolbar, table,
 * selected-entry panel, sizes and spacing). It differs in two ways: the backend only returns the
 * developer, account-invitations and auth modules (REQ-4.2-08), and the selected-entry panel adds
 * a technical section with every identifier, the action code, the exact timestamp and the raw
 * `details` JSON, since the Developer is the technical role.
 */

"use client";

import Link from "next/link";
import { useState, type ComponentType, type ReactNode, type SVGProps } from "react";
import { AuditLogTable, RESULT_BADGES, formatAuditTimestamp } from "@/components/audit/AuditLogTable";
import { UserAvatar, actorName } from "@/components/audit/UserAvatar";
import {
  ArchiveIcon,
  ClockIcon,
  CloseIcon,
  DocumentTextIcon,
  SearchIcon,
  UsersIcon,
} from "@/components/icons";
import { FilterChips } from "@/components/ui/FilterChips";
import { TablePagination } from "@/components/ui/TablePagination";
import { auditDetailRows, describeAuditEntry, humanizeCode, moduleLabel } from "@/features/audit/describe";
import type { AuditLogEntry, AuditLogPage, AuditPageSize } from "@/features/audit/types";
import {
  DEVELOPER_AUDIT_MODULES,
  DEVELOPER_AUDIT_PATH,
  developerAuditHref,
  type DeveloperAuditQuery,
} from "@/features/developer/audit-query";

// Same classes as the curator AuditToolbar.
const inputClasses =
  "w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm text-zinc-800 focus:border-forest-700 focus:outline-none focus:ring-1 focus:ring-forest-700";
const labelClasses = "mb-1 flex items-center gap-1 text-xs font-medium text-zinc-600";

const RESULT_CHIPS = [
  { label: "All", value: "" },
  { label: "Successful", value: "SUCCESS" },
  { label: "Failed", value: "FAILED" },
  { label: "Denied", value: "DENIED" },
] as const;

const ROLE_LABELS = { CURATOR: "Curator", DEVELOPER: "Developer" } as const;

function Toolbar({ query }: { query: DeveloperAuditQuery }) {
  const anyFilter = Boolean(query.search || query.result || query.module || query.fromDate || query.toDate);

  return (
    <div className="space-y-3 rounded-xl border border-black/10 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterChips
          label="Filter by result"
          chips={RESULT_CHIPS.map((chip) => ({
            label: chip.label,
            active: query.result === chip.value,
            href: developerAuditHref(query, { result: chip.value, page: 1 }),
          }))}
        />
        <FilterChips
          label="Filter by area"
          chips={[
            { label: "All areas", active: !query.module, href: developerAuditHref(query, { module: "", page: 1 }) },
            ...DEVELOPER_AUDIT_MODULES.map((option) => ({
              label: option.label,
              active: query.module === option.value,
              href: developerAuditHref(query, { module: option.value, page: 1 }),
            })),
          ]}
        />
      </div>

      <form action={DEVELOPER_AUDIT_PATH} method="get" className="space-y-3">
        {query.result && <input type="hidden" name="result" value={query.result} />}
        {query.module && <input type="hidden" name="module" value={query.module} />}
        {query.limit !== 10 && <input type="hidden" name="limit" value={query.limit} />}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto]">
          <label>
            <span className={labelClasses}>Search</span>
            <span className="relative block">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                name="search"
                type="search"
                defaultValue={query.search}
                maxLength={100}
                placeholder="Person's name, action code, or a full ID…"
                className={`${inputClasses} pl-9`}
              />
            </span>
          </label>
          <label>
            <span className={labelClasses}>From</span>
            <input name="fromDate" type="date" defaultValue={query.fromDate} className={inputClasses} />
          </label>
          <label>
            <span className={labelClasses}>To</span>
            <input name="toDate" type="date" defaultValue={query.toDate} className={inputClasses} />
          </label>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          {anyFilter && (
            <Link
              href={DEVELOPER_AUDIT_PATH}
              className="rounded-lg border border-zinc-400 px-3.5 py-2 text-sm font-semibold text-zinc-900 hover:bg-sage-100"
            >
              Clear filters
            </Link>
          )}
          <button
            type="submit"
            className="rounded-lg bg-forest-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-forest-800"
          >
            Search
          </button>
        </div>
      </form>
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  children,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5 text-xs">
      <span className="flex items-center gap-1.5 text-zinc-500">
        <Icon className="h-3.5 w-3.5 shrink-0" />
        {label}
      </span>
      <span className="max-w-[190px] break-words text-right font-medium text-zinc-800">{children}</span>
    </div>
  );
}

/** One technical value: label on the left, the exact stored value in monospace on the right. */
function TechRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 text-xs">
      <dt className="shrink-0 text-zinc-500">{label}</dt>
      <dd className="min-w-0 break-all text-right font-mono text-zinc-800">{value || "—"}</dd>
    </div>
  );
}

function DetailPanel({ log, onClear }: { log: AuditLogEntry | null; onClear: () => void }) {
  if (!log) {
    return (
      <aside className="rounded-xl border border-black/10 bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold text-zinc-900">Selected entry</h2>
        <p className="py-6 text-center text-xs text-zinc-500">Select an audit entry to see what happened.</p>
      </aside>
    );
  }

  const badge = log.result === "SUCCESS" ? null : RESULT_BADGES[log.result];
  const details = auditDetailRows(log.details);

  return (
    <aside className="space-y-4 rounded-xl border border-black/10 bg-white p-5 xl:sticky xl:top-20">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-900">Selected entry</h2>
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear selected audit entry"
          className="text-zinc-400 hover:text-zinc-600"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="rounded-lg bg-sage-50 px-3 py-2.5">
        <p className="text-sm text-zinc-900">{describeAuditEntry(log)}</p>
        <span
          className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[0.6875rem] font-medium ${
            badge ? badge.className : "bg-forest-100 text-forest-700"
          }`}
        >
          {badge ? badge.label : "Successful"}
        </span>
      </div>

      <div className="divide-y divide-black/5">
        <InfoRow icon={ClockIcon} label="When">
          {formatAuditTimestamp(log.createdAt)}
        </InfoRow>
        <InfoRow icon={UsersIcon} label="Who">
          <span className="inline-flex items-center gap-1.5">
            <UserAvatar actor={log.actor} size="h-5 w-5" />
            {actorName(log.actor)}
          </span>
        </InfoRow>
        {log.actor && (
          <InfoRow icon={UsersIcon} label="Role">
            {ROLE_LABELS[log.actor.role]}
          </InfoRow>
        )}
        <InfoRow icon={DocumentTextIcon} label="Module">
          {moduleLabel(log.module)}
        </InfoRow>
        {log.affectedRecordType && (
          <InfoRow icon={ArchiveIcon} label="Record type">
            {moduleLabel(humanizeCode(log.affectedRecordType))}
          </InfoRow>
        )}
      </div>

      {details.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-medium text-zinc-500">Recorded details</p>
          <dl className="divide-y divide-black/5">
            {details.map((row) => (
              <div key={row.label} className="flex items-start justify-between gap-3 py-2 text-xs">
                <dt className="text-zinc-500">{row.label}</dt>
                <dd className="max-w-[190px] break-words text-right font-medium text-zinc-800">{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {/* Developer only: the stored values behind the summary above. */}
      <div>
        <p className="mb-1 text-xs font-medium text-zinc-500">Technical details</p>
        <dl className="divide-y divide-black/5">
          <TechRow label="Action code" value={log.action} />
          <TechRow label="Module code" value={log.module} />
          <TechRow label="Result" value={log.result} />
          <TechRow label="Timestamp" value={log.createdAt} />
          <TechRow label="Entry ID" value={log.id} />
          <TechRow label="Actor ID" value={log.actor?.id} />
          <TechRow label="Record type" value={log.affectedRecordType} />
          <TechRow label="Record ID" value={log.affectedRecordId} />
        </dl>
        <p className="mt-3 mb-1 text-xs font-medium text-zinc-500">Raw details (JSON)</p>
        <pre className="max-h-72 overflow-auto rounded-lg bg-sage-50 p-3 font-mono text-xs leading-relaxed text-zinc-800">
          {log.details === null || log.details === undefined ? "null" : JSON.stringify(log.details, null, 2)}
        </pre>
      </div>
    </aside>
  );
}

export function DeveloperAuditLog({
  auditPage,
  query,
  errorMessage,
}: {
  auditPage: AuditLogPage | null;
  query: DeveloperAuditQuery;
  errorMessage?: string;
}) {
  const logs = auditPage?.items ?? [];
  const [selectedId, setSelectedId] = useState<string | null>(logs[0]?.id ?? null);
  const selected = logs.find((log) => log.id === selectedId) ?? null;

  return (
    <div className="space-y-4">
      <Toolbar query={query} />

      {errorMessage ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <p className="font-semibold">Audit history could not be loaded.</p>
          <p className="mt-1 text-amber-900">{errorMessage}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-4 rounded-xl border border-black/10 bg-white p-5">
            <AuditLogTable logs={logs} recordLabels={{}} selectedId={selectedId} onSelect={setSelectedId} />

            {auditPage && auditPage.total > 0 && (
              <TablePagination
                label="Audit log pages"
                noun="entries"
                page={auditPage.page}
                pageSize={query.limit}
                total={auditPage.total}
                hrefFor={(target) => developerAuditHref(query, { page: target })}
                sizeHrefFor={(size) => developerAuditHref(query, { limit: size as AuditPageSize, page: 1 })}
              />
            )}
          </div>

          <DetailPanel log={selected} onClear={() => setSelectedId(null)} />
        </div>
      )}
    </div>
  );
}
