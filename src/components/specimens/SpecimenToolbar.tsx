import Link from "next/link";
import { ChevronDownIcon, CloseIcon, SearchIcon } from "@/components/icons";
import { FilterChips } from "@/components/ui/FilterChips";
import { FILTER_TOGGLE_CLASSES, FilterToggleContent } from "@/components/ui/FilterToggle";
import { InfoTip } from "@/components/ui/InfoTip";
import { ClearSpecimenFiltersLink } from "./ClearSpecimenFiltersLink";
import { ConditionField } from "./ConditionField";
import { activeSpecimenFilters } from "@/features/specimens/active-filters";
import {
  ALL_ACTIVE_STATUS_PARAM,
  DEFAULT_SPECIMEN_PAGE_SIZE,
  DEFAULT_SPECIMEN_STATUS,
  hasAdvancedSpecimenFilters,
  SORT_DIRECTIONS,
  SPECIMEN_GENDERS,
  SPECIMEN_SORT_FIELDS,
  type MuseumCollection,
  specimenListHref,
  type SpecimenListQuery,
  type SpecimenStatus,
} from "@/features/specimens/types";
import type { StoragePathOption } from "@/features/storage-locations/hierarchy";
import type { ReactNode } from "react";

const SORT_LABELS: Record<(typeof SPECIMEN_SORT_FIELDS)[number], string> = {
  updatedAt: "Last updated",
  createdAt: "Date created",
  accessionNumber: "Accession number",
  scientificName: "Scientific name",
  commonName: "Common name",
  status: "Catalog status",
  specimenCategory: "Category",
  family: "Family",
};

const TAXONOMY_FIELDS = [
  ["kingdom", "Kingdom"],
  ["phylum", "Phylum"],
  ["taxonClass", "Class"],
  ["taxonOrder", "Order"],
  ["family", "Family"],
  ["genus", "Genus"],
  ["species", "Species"],
] as const;

/** A labelled block of related filters inside More filters. */
function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="mt-4 border-t border-black/10 pt-3 first:mt-3">
      <legend className="sr-only">{title}</legend>
      <p aria-hidden="true" className="text-xs font-semibold uppercase tracking-wide text-zinc-700">
        {title}
      </p>
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
    </fieldset>
  );
}

function enumLabel(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function hasNonDefaultFilters(query: SpecimenListQuery) {
  return (
    query.search.length > 0 ||
    query.status !== DEFAULT_SPECIMEN_STATUS ||
    query.collectionId !== null ||
    query.specimenCategory.length > 0 ||
    query.gender !== null ||
    query.publicDisplay !== null ||
    hasAdvancedSpecimenFilters(query) ||
    query.sortBy !== "updatedAt" ||
    query.sortDirection !== "desc"
  );
}

// A fixed height keeps text boxes and dropdowns level; browsers size them differently otherwise.
const baseControlClasses =
  "block h-11 w-full rounded-lg border border-black/15 bg-white px-3 text-sm text-zinc-800 focus:border-forest-700 focus:outline-none focus:ring-1 focus:ring-forest-700 disabled:bg-zinc-100 disabled:text-zinc-500";
const controlClasses = `mt-1.5 ${baseControlClasses}`;

export function SpecimenToolbar({
  query,
  collections,
  collectionLookupAvailable,
  storageOptions,
  storageLookupAvailable,
  filterError,
  statusCounts,
}: {
  query: SpecimenListQuery;
  collections: MuseumCollection[];
  collectionLookupAvailable: boolean;
  storageOptions: StoragePathOption[];
  storageLookupAvailable: boolean;
  filterError: string | null;
  /** Whole-catalog totals per status, for the chip counts. Omitted when unavailable. */
  statusCounts?: Record<SpecimenStatus, number>;
}) {
  const hasFilters = hasNonDefaultFilters(query);
  const advancedOpen =
    hasAdvancedSpecimenFilters(query) ||
    query.specimenCategory.length > 0 ||
    query.gender !== null ||
    query.publicDisplay !== null;
  const taxonomyOpen = TAXONOMY_FIELDS.some(([name]) => Boolean(query[name]));
  const activeFilters = activeSpecimenFilters(query, {
    collection: collections.find((collection) => collection.id === query.collectionId)?.collectionName,
    storageUnit: storageOptions.find((option) => option.id === query.storageUnitId)?.pathLabel,
  });
  const hasOtherFilters =
    query.search.length > 0 || query.collectionId !== null || advancedOpen;
  const selectedUnitMissing =
    Boolean(query.storageUnitId) && !storageOptions.some((option) => option.id === query.storageUnitId);
  const selectedCollectionMissing =
    query.collectionId !== null &&
    !collections.some((collection) => collection.id === query.collectionId);

  const statusChip = (label: string, status: SpecimenListQuery["status"], count?: number) => ({
    label,
    // Totals describe the whole catalog, so they are hidden while other filters narrow the list.
    count: hasOtherFilters ? undefined : count,
    active: query.status === status,
    href: specimenListHref({ ...query, status }, 1),
  });

  return (
    <div className="space-y-4 rounded-xl border border-black/10 bg-white p-5">
      <FilterChips
        label="Filter by catalog status"
        chips={[
          statusChip("Uncataloged", "UNCATALOGED", statusCounts?.UNCATALOGED),
          statusChip("Cataloged", "CATALOGED", statusCounts?.CATALOGED),
          statusChip("All active", null, statusCounts ? statusCounts.UNCATALOGED + statusCounts.CATALOGED : undefined),
          statusChip("Archived", "ARCHIVED", statusCounts?.ARCHIVED),
        ]}
      />

      {/* Reset uncontrolled fields only when the applied query changes. This
          keeps Clear all and Back/Forward aligned with the displayed results. */}
      <form
        key={JSON.stringify(query)}
        action="/specimens"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <input type="hidden" name="status" defaultValue={query.status ?? ALL_ACTIVE_STATUS_PARAM} />
        {query.limit !== DEFAULT_SPECIMEN_PAGE_SIZE && (
          <input type="hidden" name="limit" defaultValue={query.limit} />
        )}
        <label className="text-xs font-medium text-zinc-600 sm:col-span-2 xl:col-span-2">
          Search
          <span className="relative mt-1.5 block">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              name="search"
              defaultValue={query.search}
              maxLength={100}
              placeholder="Name, accession no., category, or collection…"
              className={`${baseControlClasses} pl-10`}
            />
          </span>
        </label>

        <label className="text-xs font-medium text-zinc-600">
          Collection
          <select
            name="collectionId"
            defaultValue={query.collectionId ?? ""}
            disabled={!collectionLookupAvailable}
            className={controlClasses}
          >
            <option value="">
              {collectionLookupAvailable ? "All collections" : "Collection lookup unavailable"}
            </option>
            {selectedCollectionMissing && query.collectionId && (
              <option value={query.collectionId}>Selected collection unavailable</option>
            )}
            {collections.map((collection) => (
              <option key={collection.id} value={collection.id}>{collection.collectionName}</option>
            ))}
          </select>
          {!collectionLookupAvailable && query.collectionId && (
            <input type="hidden" name="collectionId" value={query.collectionId} />
          )}
        </label>

        <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] gap-2">
          <label className="text-xs font-medium text-zinc-600">
            Sort by
            <select name="sortBy" defaultValue={query.sortBy} className={controlClasses}>
              {SPECIMEN_SORT_FIELDS.map((field) => (
                <option key={field} value={field}>{SORT_LABELS[field]}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-zinc-600">
            Order
            <select
              name="sortDirection"
              defaultValue={query.sortDirection}
              className={controlClasses}
            >
              {SORT_DIRECTIONS.map((direction) => (
                <option key={direction} value={direction}>
                  {direction === "asc" ? "Ascending" : "Descending"}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-start gap-3 sm:col-span-2 xl:col-span-4">
          <details open={advancedOpen} className="group min-w-0 flex-1">
            <summary className={FILTER_TOGGLE_CLASSES}>
              <FilterToggleContent>
                More filters
                <InfoTip label="More filters" align="start">
                  Record details, storage and quantity, and taxonomy (folded away until you open it). Text
                  filters must match the whole value (capital letters don&apos;t matter). Dates use Philippine time.
                </InfoTip>
              </FilterToggleContent>
            </summary>

            <FilterGroup title="Record details">
              <label className="text-xs font-medium text-zinc-600">
                Specimen category
                <input
                  name="specimenCategory"
                  defaultValue={query.specimenCategory}
                  maxLength={100}
                  placeholder="Exact category"
                  className={controlClasses}
                />
              </label>
              <label className="text-xs font-medium text-zinc-600">
                Classification status
                <input
                  name="classificationStatus"
                  defaultValue={query.classificationStatus}
                  maxLength={100}
                  placeholder="e.g. Identified"
                  className={controlClasses}
                />
              </label>
              <label className="text-xs font-medium text-zinc-600">
                Tag
                <input
                  name="tag"
                  defaultValue={query.tag}
                  maxLength={100}
                  placeholder="Exact tag name"
                  className={controlClasses}
                />
              </label>
              <label className="text-xs font-medium text-zinc-600">
                Gender
                <select name="gender" defaultValue={query.gender ?? ""} className={controlClasses}>
                  <option value="">All genders</option>
                  {SPECIMEN_GENDERS.map((gender) => (
                    <option key={gender} value={gender}>{enumLabel(gender)}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-zinc-600">
                Public eligibility
                <select
                  name="publicDisplay"
                  defaultValue={query.publicDisplay === null ? "" : String(query.publicDisplay)}
                  className={controlClasses}
                >
                  <option value="">All eligibility states</option>
                  <option value="true">Eligible</option>
                  <option value="false">Not eligible</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-medium text-zinc-600">
                  Added from
                  <input type="date" name="createdFrom" defaultValue={query.createdFrom} className={controlClasses} />
                </label>
                <label className="text-xs font-medium text-zinc-600">
                  Added to
                  <input type="date" name="createdTo" defaultValue={query.createdTo} className={controlClasses} />
                </label>
              </div>
            </FilterGroup>

            <FilterGroup title="Storage and quantity">
              {/* The "directly in it" choice only means something once a location is picked, so it
                  stays hidden while "All locations" is selected (pure CSS: this form is server-rendered). */}
              <div className="group/location sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-600">
                  Storage location (active lot)
                  <select
                    name="storageUnitId"
                    defaultValue={query.storageUnitId ?? ""}
                    disabled={!storageLookupAvailable}
                    className={controlClasses}
                  >
                    <option value="">
                      {storageLookupAvailable ? "All locations" : "Location lookup unavailable"}
                    </option>
                    {selectedUnitMissing && query.storageUnitId && (
                      <option value={query.storageUnitId}>Selected location unavailable</option>
                    )}
                    {storageOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.pathLabel}
                        {option.archived ? " (archived)" : ""}
                      </option>
                    ))}
                  </select>
                  {!storageLookupAvailable && query.storageUnitId && (
                    <input type="hidden" name="storageUnitId" value={query.storageUnitId} />
                  )}
                </label>
                {/* Unticked (the default) includes the drawers, shelves and boxes inside it. */}
                <label className="mt-2 flex items-center gap-2 text-sm text-zinc-800 group-has-[option[value='']:checked]/location:hidden">
                  <input
                    type="checkbox"
                    name="includeDescendantUnits"
                    value="false"
                    defaultChecked={query.includeDescendantUnits === false}
                    className="h-4 w-4 rounded border-zinc-400 text-forest-700 focus:ring-forest-700"
                  />
                  Only lots stored directly in this location, not in the units inside it
                </label>
              </div>
              <label className="text-xs font-medium text-zinc-600">
                Condition (active lot)
                <ConditionField
                  name="conditionClass"
                  defaultValue={query.conditionClass}
                  emptyLabel="All conditions"
                  className={controlClasses}
                />
              </label>
              <fieldset className="grid grid-cols-2 gap-2">
                <legend className="sr-only">Total quantity in active lots</legend>
                <label className="text-xs font-medium text-zinc-600">
                  Quantity from
                  <input
                    type="number"
                    name="minQuantity"
                    min={0}
                    max={1000000}
                    step={1}
                    inputMode="numeric"
                    defaultValue={query.minQuantity ?? ""}
                    placeholder="0"
                    className={controlClasses}
                  />
                </label>
                <label className="text-xs font-medium text-zinc-600">
                  Quantity to
                  <input
                    type="number"
                    name="maxQuantity"
                    min={0}
                    max={1000000}
                    step={1}
                    inputMode="numeric"
                    defaultValue={query.maxQuantity ?? ""}
                    placeholder="Any"
                    className={controlClasses}
                  />
                </label>
              </fieldset>
            </FilterGroup>

            {/* Seven ranks take half the panel and are the least used, so they fold away until needed. */}
            <details open={taxonomyOpen} className="group/taxonomy mt-4 border-t border-black/10 pt-3">
              <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded text-xs font-semibold uppercase tracking-wide text-zinc-700 hover:text-forest-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700 [&::-webkit-details-marker]:hidden">
                <ChevronDownIcon className="h-4 w-4 -rotate-90 transition-transform group-open/taxonomy:rotate-0 motion-reduce:transition-none" />
                Taxonomy
                <span className="font-normal normal-case tracking-normal text-zinc-500">kingdom to species</span>
              </summary>
              <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {TAXONOMY_FIELDS.map(([name, label]) => (
                  <label key={name} className="text-xs font-medium text-zinc-600">
                    {label}
                    <input
                      name={name}
                      defaultValue={query[name]}
                      maxLength={100}
                      placeholder="Exact name"
                      className={controlClasses}
                    />
                  </label>
                ))}
              </div>
            </details>
          </details>

          <div className="flex items-center gap-2">
            {hasFilters && <ClearSpecimenFiltersLink />}
            <button
              type="submit"
              className="h-10 rounded-lg bg-forest-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-forest-800"
            >
              Search
            </button>
          </div>
        </div>
      </form>

      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-black/10 pt-3">
          <span className="text-xs font-semibold text-zinc-700">Filtered by</span>
          <ul className="flex flex-wrap gap-2" aria-label="Active filters">
            {activeFilters.map((filter) => (
              <li key={filter.key}>
                <Link
                  href={filter.removeHref}
                  aria-label={`Remove filter ${filter.label}`}
                  className="inline-flex max-w-xs items-center gap-1.5 rounded-full border border-forest-700/40 bg-forest-50 py-1 pl-3 pr-2 text-xs font-medium text-forest-900 hover:bg-forest-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700"
                >
                  <span className="truncate">{filter.label}</span>
                  <CloseIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {filterError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {filterError}
        </p>
      )}

      {!storageLookupAvailable && (
        <p role="status" className="text-xs text-amber-800">
          Storage locations could not be loaded, so the location filter is unavailable.
        </p>
      )}

      {!collectionLookupAvailable && (
        <p role="status" className="text-xs text-amber-800">
          Collection choices could not be loaded. Other catalog filters remain available.
        </p>
      )}
    </div>
  );
}
