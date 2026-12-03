import type { Metadata } from "next";
import { PageHeader } from "@/components/curator/PageHeader";
import {
  CuratorAccountsPanel,
  CuratorHandoverPanel,
  InviteCuratorButton,
} from "@/components/developer/CuratorAccountAdmin";
import { InvitationRequestsPanel } from "@/components/invitations/InvitationRequestsPanel";
import { StatCard } from "@/components/ui/StatCard";
import { loadInvitationTable } from "@/features/account-invitations/api";
import { otherPageParams, parseInvitationListQuery } from "@/features/account-invitations/types";
import { listCuratorAccounts } from "@/features/developer/api";
import type { CuratorAccount } from "@/features/developer/types";

export const metadata: Metadata = {
  title: "User Management",
};

/** Summary counts for the stat row; "—" when the list could not be loaded. */
function summarize(curators: CuratorAccount[] | null) {
  const count = (test: (curator: CuratorAccount) => boolean) =>
    curators === null ? "—" : String(curators.filter(test).length);
  return {
    active: count((curator) => curator.status === "ACTIVE" && curator.inviteAccepted),
    pending: count((curator) => curator.status === "ACTIVE" && !curator.inviteAccepted),
    inactive: count((curator) => curator.status !== "ACTIVE"),
  };
}

export default async function UserManagementPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const [curators, invitationTable] = await Promise.all([
    listCuratorAccounts().catch((): CuratorAccount[] | null => null),
    loadInvitationTable(parseInvitationListQuery(params)),
  ]);
  const stats = summarize(curators);

  return (
    <div className="space-y-5">
      <PageHeader
        title="User Management"
        description="Account invitations and formally authorized access changes."
        info="Every action here is recorded in the protected audit log."
        actions={<InviteCuratorButton bootstrapAvailable={invitationTable?.page.bootstrapAvailable ?? null} />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Active curators" value={stats.active} note="Signed in at least once" tone="neutral" icon="shield" />
        <StatCard
          label="Pending invites"
          value={stats.pending}
          note="Waiting for a password"
          tone={stats.pending === "0" ? "neutral" : "warning"}
          icon="mail"
        />
        <StatCard label="Inactive curators" value={stats.inactive} note="Cannot sign in" tone="neutral" icon="shield" />
      </div>

      <InvitationRequestsPanel table={invitationTable} basePath="/developer" params={otherPageParams(params)} />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <CuratorAccountsPanel curators={curators} />
        <CuratorHandoverPanel curators={curators} />
      </div>
    </div>
  );
}
