import Link from "next/link";
import type { SpecimenDetail } from "@/features/specimens/types";
import { adjustmentTypeLabel } from "@/features/specimen-lots/operations";
import { RECORDED_QUANTITY_ADJUSTMENT_TYPES, type RecordedQuantityAdjustmentType } from "@/features/specimen-lots/types";

function text(value: string | null | undefined) {
  return value ?? "Not recorded";
}

const DATE = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" });

function date(value: string | null | undefined) {
  if (!value) return "Not recorded";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "Not recorded" : DATE.format(parsed);
}

function statusLabel(status: string) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function DetailGrid({
  entries,
}: {
  entries: Array<{ label: string; value: string | number | null | undefined }>;
}) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map((entry) => (
        <div key={entry.label}>
          <dt className="text-xs text-zinc-500">
            {entry.label}
          </dt>
          <dd className="mt-1 text-sm text-zinc-800">
            {typeof entry.value === "number" ? entry.value : text(entry.value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-black/10 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-zinc-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function SpecimenFullDetails({ detail }: { detail: SpecimenDetail }) {
  const { specimen, collection, taxonomy, provenance, activeLots, lotOverview, media, tags } =
    detail;

  const zeroReason = lotOverview.zeroQuantityReason;
  // An Uncataloged record is finished on the one-page form, so each card opens its section there
  // (panel follow-up, 2026-11-28). Cataloged records edit in place, in a dialog over this page.
  const editHref = (section: "basic" | "taxonomy" | "provenance", path: string) =>
    specimen.status === "UNCATALOGED"
      ? `/specimens/${specimen.id}/complete#section-${section}`
      : `/specimens/${specimen.id}/${path}`;
  // The form records only a first lot; further lots are inventory work on the lots page.
  const addLotHref =
    specimen.status === "UNCATALOGED" && lotOverview.activeLotCount === 0
      ? `/specimens/${specimen.id}/complete#section-storage`
      : `/specimens/${specimen.id}/lots/new`;

  return (
    <div className="space-y-4">
      {lotOverview.totalQuantity === 0 && zeroReason && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">No specimens are currently in active inventory.</p>
          <p className="mt-1">
            {zeroReasonLabel(zeroReason.adjustmentType)}
            {zeroReason.reason ? `: ${zeroReason.reason}` : ""} (recorded{" "}
            {new Date(zeroReason.recordedAt).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium" })}).
          </p>
          <p className="mt-1 text-xs text-amber-800">
            The record keeps its {specimen.status === "CATALOGED" ? "Cataloged status and " : ""}accession number. If the same specimen returns, add it back to this record instead of creating a new one.
          </p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Collection", value: collection?.collectionName ?? "Not assigned" },
          { label: "Active lots", value: lotOverview.activeLotCount },
          { label: "Total quantity", value: lotOverview.totalQuantity },
          { label: "Photos and files", value: media.length },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-black/10 bg-white px-5 py-4">
            <p className="text-sm text-zinc-600">{item.label}</p>
            <p className="mt-1 text-lg font-semibold text-zinc-900">{item.value}</p>
          </div>
        ))}
      </div>

      <Section
        title="Basic details"
        action={
          specimen.status !== "ARCHIVED" ? (
            <Link
              href={editHref("basic", "edit")}
              className="rounded-lg border border-forest-700 bg-forest-700 px-3 py-2 text-xs font-semibold text-white hover:bg-forest-800"
            >
              Edit basic details
            </Link>
          ) : undefined
        }
      >
        <DetailGrid
          entries={[
            { label: "Accession number", value: specimen.accessionNumber },
            { label: "Category", value: specimen.specimenCategory },
            { label: "Common name", value: specimen.commonName },
            { label: "Scientific name", value: specimen.scientificName },
            { label: "Gender", value: specimen.gender },
            { label: "Classification status", value: specimen.classificationStatus },
            { label: "Catalog status", value: statusLabel(specimen.status) },
            {
              label: "Public display",
              value: specimen.publicDisplay ? "Eligible" : "Not eligible",
            },
            { label: "Created", value: date(specimen.createdAt) },
            { label: "Last updated", value: date(specimen.updatedAt) },
          ]}
        />
        {specimen.remarks && (
          <div className="mt-5 border-t border-black/5 pt-4">
            <p className="text-xs text-zinc-500">Remarks</p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-zinc-700">
              {specimen.remarks}
            </p>
          </div>
        )}
      </Section>

      <Section
        title="Taxonomy"
        action={
          specimen.status !== "ARCHIVED" ? (
            <Link
              href={editHref("taxonomy", "taxonomy")}
              className="rounded-lg border border-forest-700 bg-forest-700 px-3 py-2 text-xs font-semibold text-white hover:bg-forest-800"
            >
              {taxonomy ? "Edit taxonomy" : "Add taxonomy"}
            </Link>
          ) : undefined
        }
      >
        {taxonomy ? (
          <DetailGrid
            entries={[
              { label: "Kingdom", value: taxonomy.kingdom },
              { label: "Phylum", value: taxonomy.phylum },
              { label: "Class", value: taxonomy.class },
              { label: "Order", value: taxonomy.orderName },
              { label: "Family", value: taxonomy.family },
              { label: "Genus", value: taxonomy.genus },
              { label: "Species", value: taxonomy.species },
              { label: "Habitat", value: taxonomy.habitat },
              { label: "Ecological role", value: taxonomy.ecologicalRole },
              { label: "Conservation status", value: taxonomy.conservationStatus },
            ]}
          />
        ) : (
          <p className="text-sm text-zinc-500">No taxonomy record has been added.</p>
        )}
      </Section>

      <Section
        title="Where it came from"
        action={
          specimen.status !== "ARCHIVED" ? (
            <Link
              href={editHref("provenance", "provenance")}
              className="rounded-lg border border-forest-700 bg-forest-700 px-3 py-2 text-xs font-semibold text-white hover:bg-forest-800"
            >
              {provenance ? "Edit provenance" : "Add provenance"}
            </Link>
          ) : undefined
        }
      >
        {provenance ? (
          <DetailGrid
            entries={[
              { label: "Collector", value: provenance.collector },
              { label: "Donor", value: provenance.donor },
              { label: "Collection date", value: date(provenance.collectionDate) },
              { label: "Collection location", value: provenance.collectionLocation },
              { label: "Preservation type", value: provenance.preservationType },
              { label: "Preservation method", value: provenance.preservationMethod },
            ]}
          />
        ) : (
          <p className="text-sm text-zinc-500">No provenance record has been added.</p>
        )}
      </Section>

      <Section
        title="Lots and storage"
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/specimens/${specimen.id}/lots`}
              className="rounded-lg border border-forest-700 bg-forest-700 px-3 py-2 text-xs font-semibold text-white hover:bg-forest-800"
            >
              Lot history
            </Link>
            {specimen.status !== "ARCHIVED" && (
              <Link
                href={addLotHref}
                className="rounded-lg border border-forest-700 bg-forest-700 px-3 py-2 text-xs font-semibold text-white hover:bg-forest-800"
              >
                Add lot
              </Link>
            )}
          </div>
        }
      >
        {activeLots.length === 0 ? (
          <p className="text-sm text-zinc-500">No active specimen lots are assigned.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {activeLots.map((lot) => (
              <article key={lot.id} className="rounded-lg border border-black/10 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900">
                      {lot.storageUnit.label}
                    </h3>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {lot.storageUnit.unitType} · {lot.storageUnit.storageType}
                    </p>
                  </div>
                  <span className="rounded-full bg-sage-100 px-2.5 py-1 text-xs font-semibold text-forest-800">
                    Qty {lot.quantity}
                  </span>
                </div>
                <p className="mt-3 text-xs text-zinc-600">
                  Condition: <span className="font-medium text-zinc-800">{lot.conditionClass}</span>
                </p>
                {lot.storageNotes && (
                  <p className="mt-2 text-xs leading-5 text-zinc-600">{lot.storageNotes}</p>
                )}
                <Link
                  href={`/specimens/${specimen.id}/lots/${lot.id}`}
                  className="mt-3 inline-flex text-xs font-semibold text-forest-800 hover:underline"
                >
                  {specimen.status !== "ARCHIVED" ? "Move, adjust, or view history" : "View lot history"}
                </Link>
              </article>
            ))}
          </div>
        )}
      </Section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section
          title="Photos and files"
          action={
            <Link
              href={`/specimens/${specimen.id}/media`}
              className="rounded-lg border border-forest-700 bg-forest-700 px-3 py-2 text-xs font-semibold text-white hover:bg-forest-800"
            >
              {specimen.status === "ARCHIVED" ? "View media" : "Manage media"}
            </Link>
          }
        >
          {media.length === 0 ? (
            <p className="text-sm text-zinc-500">No specimen media has been added.</p>
          ) : (
            <ul className="divide-y divide-black/5">
              {media.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm text-zinc-800">{item.caption ?? "Uncaptioned media"}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Display order {item.displayOrder} · Added {date(item.createdAt)}
                    </p>
                  </div>
                  {item.isCover && (
                    <span className="rounded-full bg-forest-100 px-2 py-1 text-[0.6875rem] font-medium text-forest-700">
                      Cover
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section
          title="Tags"
          action={
            specimen.status !== "ARCHIVED" ? (
              <Link
                href={`/specimens/${specimen.id}/tags`}
                className="rounded-lg border border-forest-700 bg-forest-700 px-3 py-2 text-xs font-semibold text-white hover:bg-forest-800"
              >
                Edit tags
              </Link>
            ) : undefined
          }
        >
          {tags.length === 0 ? (
            <p className="text-sm text-zinc-500">No tags are attached.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <span
                  key={tag.id}
                  className="rounded-full bg-sage-100 px-3 py-1.5 text-xs font-medium text-forest-800"
                >
                  {tag.name}
                </span>
              ))}
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}

/** Readable reduction type, falling back for values this build doesn't know. */
function zeroReasonLabel(type: string | null) {
  if (!type) return "Quantity reduced";
  return (RECORDED_QUANTITY_ADJUSTMENT_TYPES as readonly string[]).includes(type)
    ? adjustmentTypeLabel(type as RecordedQuantityAdjustmentType)
    : type.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
}
