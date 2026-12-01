/**
 * Filters of the Developer Audit Logs page, kept in the URL so a refresh or a copied link shows
 * the same entries. The backend only ever returns the developer, account-invitations and auth
 * modules to a Developer (REQ-4.2-08); these are the same three, for the area filter.
 * Page sizes match the curator Audit Log.
 */

import {
  AUDIT_PAGE_SIZES,
  AUDIT_RESULTS,
  DEFAULT_AUDIT_PAGE_SIZE,
  type AuditPageSize,
  type AuditResult,
} from "@/features/audit/types";

export const DEVELOPER_AUDIT_PATH = "/developer/audit-logs";

export const DEVELOPER_AUDIT_MODULES = [
  { value: "developer", label: "Developer actions" },
  { value: "account-invitations", label: "Account invitations" },
  { value: "auth", label: "Sign-ins and access" },
] as const;

export type DeveloperAuditQuery = {
  search: string;
  result: AuditResult | "";
  module: string;
  fromDate: string;
  toDate: string;
  page: number;
  limit: AuditPageSize;
};

type Params = Record<string, string | string[] | undefined>;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

/** Reads the filters from the URL, dropping anything malformed instead of failing the page. */
export function parseDeveloperAuditQuery(params: Params): DeveloperAuditQuery {
  const result = first(params.result).toUpperCase();
  const auditModule = first(params.module);
  const fromDate = first(params.fromDate);
  const toDate = first(params.toDate);
  const page = Number.parseInt(first(params.page), 10);
  const limit = Number.parseInt(first(params.limit), 10);

  return {
    search: first(params.search).slice(0, 100),
    result: (AUDIT_RESULTS as readonly string[]).includes(result) ? (result as AuditResult) : "",
    module: DEVELOPER_AUDIT_MODULES.some((option) => option.value === auditModule) ? auditModule : "",
    fromDate: DATE.test(fromDate) ? fromDate : "",
    toDate: DATE.test(toDate) ? toDate : "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    limit: (AUDIT_PAGE_SIZES as readonly number[]).includes(limit) ? (limit as AuditPageSize) : DEFAULT_AUDIT_PAGE_SIZE,
  };
}

/** The page URL for these filters; `changes` replaces fields (page, result, limit…). */
export function developerAuditHref(query: DeveloperAuditQuery, changes: Partial<DeveloperAuditQuery> = {}) {
  const next = { ...query, ...changes };
  const params = new URLSearchParams();
  if (next.search) params.set("search", next.search);
  if (next.result) params.set("result", next.result);
  if (next.module) params.set("module", next.module);
  if (next.fromDate) params.set("fromDate", next.fromDate);
  if (next.toDate) params.set("toDate", next.toDate);
  if (next.limit !== DEFAULT_AUDIT_PAGE_SIZE) params.set("limit", String(next.limit));
  if (next.page > 1) params.set("page", String(next.page));
  const serialized = params.toString();
  return serialized ? `${DEVELOPER_AUDIT_PATH}?${serialized}` : DEVELOPER_AUDIT_PATH;
}

export function developerAuditDateRangeError(query: DeveloperAuditQuery): string | null {
  return query.fromDate && query.toDate && query.fromDate > query.toDate
    ? "The From date must be on or before the To date."
    : null;
}
