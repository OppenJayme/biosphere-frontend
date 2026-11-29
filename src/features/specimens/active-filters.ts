/**
 * The filters currently narrowing the Specimens list, as removable chips ("Condition: Good ✕").
 * Status has its own chips and sorting is not a filter, so neither is listed. Each chip links to the
 * same list without that one filter, back on page 1.
 */

import { specimenListHref, type SpecimenListQuery } from "./types";

export type ActiveSpecimenFilter = { key: string; label: string; removeHref: string };

const TEXT_FILTERS = [
  ["specimenCategory", "Category"],
  ["classificationStatus", "Classification"],
  ["tag", "Tag"],
  ["conditionClass", "Condition"],
  ["kingdom", "Kingdom"],
  ["phylum", "Phylum"],
  ["taxonClass", "Class"],
  ["taxonOrder", "Order"],
  ["family", "Family"],
  ["genus", "Genus"],
  ["species", "Species"],
] as const;

function enumLabel(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, " ");
}

export function activeSpecimenFilters(
  query: SpecimenListQuery,
  names: { collection?: string | null; storageUnit?: string | null } = {},
): ActiveSpecimenFilter[] {
  const without = (change: Partial<SpecimenListQuery>) => specimenListHref({ ...query, ...change }, 1);
  const chips: ActiveSpecimenFilter[] = [];

  if (query.search) chips.push({ key: "search", label: `Search: “${query.search}”`, removeHref: without({ search: "" }) });
  if (query.collectionId) {
    chips.push({
      key: "collectionId",
      label: `Collection: ${names.collection ?? "selected collection"}`,
      removeHref: without({ collectionId: null }),
    });
  }
  if (query.gender) chips.push({ key: "gender", label: `Gender: ${enumLabel(query.gender)}`, removeHref: without({ gender: null }) });
  if (query.publicDisplay !== null) {
    chips.push({
      key: "publicDisplay",
      label: query.publicDisplay ? "Can be shown publicly" : "Not for public display",
      removeHref: without({ publicDisplay: null }),
    });
  }
  for (const [key, label] of TEXT_FILTERS) {
    const value = query[key];
    if (value) chips.push({ key, label: `${label}: ${value}`, removeHref: without({ [key]: "" }) });
  }
  if (query.storageUnitId) {
    const where = names.storageUnit ?? "selected location";
    chips.push({
      key: "storageUnitId",
      label: query.includeDescendantUnits === false ? `Stored directly in: ${where}` : `Stored in: ${where}`,
      // The "only directly in it" choice belongs to the location, so it goes too.
      removeHref: without({ storageUnitId: null, includeDescendantUnits: true }),
    });
  }
  if (query.minQuantity != null || query.maxQuantity != null) {
    const { minQuantity: min, maxQuantity: max } = query;
    const label =
      min != null && max != null ? `${min}–${max}` : min != null ? `${min} or more` : `up to ${max}`;
    chips.push({
      key: "quantity",
      label: `Quantity: ${label}`,
      removeHref: without({ minQuantity: null, maxQuantity: null }),
    });
  }
  if (query.createdFrom || query.createdTo) {
    const { createdFrom: from, createdTo: to } = query;
    const label = from && to ? `${from} to ${to}` : from ? `from ${from}` : `until ${to}`;
    chips.push({ key: "created", label: `Added: ${label}`, removeHref: without({ createdFrom: "", createdTo: "" }) });
  }
  return chips;
}
