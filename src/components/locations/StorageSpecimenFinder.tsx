import Link from "next/link";
import type { StoredSpecimenSearch } from "@/features/storage-locations/specimen-finder";
import { storageBrowserHref } from "@/features/storage-locations/browser-view";

export function StorageSpecimenFinder({ search, selectedId, showArchived, result, error }: {
  search: string;
  selectedId?: string;
  showArchived: boolean;
  result: StoredSpecimenSearch;
  error?: string;
}) {
  return (
    <details open={Boolean(search)} className="rounded-xl border border-black/10 bg-white p-4">
      <summary className="cursor-pointer text-sm font-semibold text-forest-800">Find a specimen&apos;s storage</summary>
      <form action="/storage" method="get" className="mt-3 flex flex-wrap items-end gap-2">
        {selectedId && <input type="hidden" name="selected" value={selectedId} />}
        <input type="hidden" name="archived" value={showArchived ? "1" : "0"} />
        <label className="min-w-0 flex-1 text-xs font-medium text-zinc-700">
          Specimen name or accession number
          <input name="find" defaultValue={search} minLength={2} maxLength={100} required placeholder="Search across storage units" className="mt-1 block w-full rounded-lg border border-black/15 px-3 py-2 text-sm" />
        </label>
        <button type="submit" className="rounded-lg bg-forest-700 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800">Find storage</button>
        {search && <Link href={storageBrowserHref(selectedId, showArchived)} className="px-3 py-2 text-sm text-forest-800 underline">Clear</Link>}
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-amber-900">{error}</p>}
      {search && search.length < 2 && <p className="mt-3 text-sm text-zinc-600">Enter at least two characters.</p>}
      {result && (
        <div className="mt-4 space-y-4">
          <p className="text-xs text-zinc-500">{result.total === 0 ? "No matching specimens found." : `Showing ${result.items.length} of ${result.total} matching specimen records.`}</p>
          {result.items.map((specimen) => (
            <section key={specimen.id} className="border-t border-black/10 pt-3">
              <Link href={`/specimens/${specimen.id}`} className="text-sm font-semibold text-forest-800 hover:underline">{specimen.name}</Link>
              <p className="text-xs text-zinc-500">{specimen.accessionNumber ?? "No accession number"}{specimen.archived && " · Archived record"}</p>
              {specimen.locations.length === 0 ? <p className="mt-2 text-sm text-zinc-600">No storage placement returned. Open specimen lots to review.</p> : (
                <ul className="mt-2 divide-y divide-black/5">
                  {specimen.locations.map((location) => (
                    <li key={location.id} className="py-2 text-sm">
                      <div className="min-w-0 break-words">
                        {location.known ? <Link href={storageBrowserHref(location.id, showArchived || location.archived)} className="text-forest-800 underline">{location.path}</Link> : <span>{location.path} — unit not available in this view</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {specimen.totalLocations > specimen.locations.length && <p className="text-xs text-zinc-500">Showing the first {specimen.locations.length} of {specimen.totalLocations} storage units.</p>}
              <Link href={`/specimens/${specimen.id}/lots`} className="mt-2 inline-block text-xs font-semibold text-forest-800 underline">View specimen lots{!specimen.archived && " and transfer"}</Link>
            </section>
          ))}
          {result.total > result.items.length && <Link href={`/specimens?${new URLSearchParams({ search: result.search })}`} className="inline-block text-sm text-forest-800 underline">Browse all matching specimen records</Link>}
        </div>
      )}
    </details>
  );
}
