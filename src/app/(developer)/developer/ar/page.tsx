import type { Metadata } from "next";
import { PageHeader } from "@/components/curator/PageHeader";
import { ArAssetDeployment } from "@/components/developer/ArAssetDeployment";
import { StatCard } from "@/components/ui/StatCard";
import { listArExhibits } from "@/features/developer/api";
import type { ArExhibit } from "@/features/developer/types";

export const metadata: Metadata = {
  title: "AR Management",
};

/** Summary counts for the stat row; "—" when the list could not be loaded. */
function summarize(exhibits: ArExhibit[] | null) {
  const count = (test: (exhibit: ArExhibit) => boolean) =>
    exhibits === null ? "—" : String(exhibits.filter(test).length);
  const activeGlb = (exhibit: ArExhibit) =>
    exhibit.assets.some((asset) => asset.modelFormat === "glb" && asset.isEnabled);
  return {
    arExhibits: count((exhibit) => exhibit.deployable),
    live: count((exhibit) => exhibit.deployable && activeGlb(exhibit)),
    missingGlb: count((exhibit) => exhibit.deployable && !activeGlb(exhibit)),
  };
}

export default async function ArManagementPage() {
  const exhibits = await listArExhibits().catch((): ArExhibit[] | null => null);
  const stats = summarize(exhibits);

  return (
    <div className="space-y-5">
      <PageHeader
        title="AR Management"
        description="Approved AR models for the exhibits a curator marked for AR."
        info="Every upload, replacement and activation is recorded in the protected audit log."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="AR exhibits" value={stats.arExhibits} note="Marked for AR by the curator" tone="neutral" icon="ar" />
        <StatCard
          label="Active GLB"
          value={stats.live}
          note="Viewable on Android and desktop"
          tone="neutral"
          icon="cube"
        />
        <StatCard
          label="No active GLB"
          value={stats.missingGlb}
          note="Not viewable on Android or desktop"
          tone={stats.missingGlb === "0" ? "positive" : "warning"}
          icon="cube"
        />
      </div>

      <ArAssetDeployment exhibits={exhibits} />
    </div>
  );
}
