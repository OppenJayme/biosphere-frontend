/** The Developer's read-only audit history: developer, invitation and sign-in/access entries only. */

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/curator/PageHeader";
import { DeveloperAuditLog } from "@/components/developer/DeveloperAuditLog";
import type { AuditLogPage } from "@/features/audit/types";
import { listDeveloperAuditLogs } from "@/features/developer/api";
import {
  developerAuditDateRangeError,
  developerAuditHref,
  parseDeveloperAuditQuery,
} from "@/features/developer/audit-query";
import { ApiError } from "@/lib/api-client";

export const metadata: Metadata = {
  title: "Audit Logs",
};

export default async function DeveloperAuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseDeveloperAuditQuery(await searchParams);
  let auditPage: AuditLogPage | null = null;
  let errorMessage = developerAuditDateRangeError(query) ?? undefined;

  if (!errorMessage) {
    try {
      auditPage = await listDeveloperAuditLogs(query);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        redirect("/login?from=/developer/audit-logs");
      }
      errorMessage =
        error instanceof ApiError && error.status === 403
          ? "Your active account does not have permission to review this audit history."
          : "Check the backend connection and try again. No sample audit events are shown.";
    }
  }

  if (auditPage) {
    const lastPage = Math.max(1, Math.ceil(auditPage.total / auditPage.limit));
    if (query.page > lastPage) redirect(developerAuditHref(query, { page: lastPage }));
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit Logs"
        description="Developer actions, account invitations, and sign-ins, with their full technical details."
        info="This is a permanent record. Entries can't be edited or deleted. Collection and visitor activity is kept to the curator Audit Log."
      />

      <DeveloperAuditLog
        key={developerAuditHref(query)}
        auditPage={auditPage}
        query={query}
        errorMessage={errorMessage}
      />
    </div>
  );
}
