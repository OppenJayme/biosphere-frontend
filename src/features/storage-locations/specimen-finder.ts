/** Reuse the catalog's bounded search and placement paths; no per-record requests. */
import "server-only";
import { searchSpecimens } from "@/features/specimens/api";
import { parseSpecimenListQuery } from "@/features/specimens/types";
import type { StorageUnit } from "./types";

export async function findStoredSpecimens(text: string, units: StorageUnit[]) {
  const search = text.trim().slice(0, 100);
  if (search.length < 2) return null;
  const page = await searchSpecimens({ ...parseSpecimenListQuery({ search }), limit: 5 });
  const byId = new Map(units.map((unit) => [unit.id, unit]));
  const items = page.items.slice(0, 5).map((specimen) => ({
      id: specimen.id,
      name: specimen.commonName || specimen.scientificName || "Unnamed specimen",
      accessionNumber: specimen.accessionNumber,
      archived: specimen.status === "ARCHIVED" || Boolean(specimen.archivedAt),
      totalLocations: specimen.storageUnits.length,
      locations: specimen.storageUnits.slice(0, 5).map((entry) => ({
        id: entry.id,
        path: entry.pathLabel || entry.label,
        known: byId.has(entry.id),
        archived: Boolean(byId.get(entry.id)?.archivedAt),
      })),
    }));
  return { search, items, total: page.total };
}

export type StoredSpecimenSearch = Awaited<ReturnType<typeof findStoredSpecimens>>;
