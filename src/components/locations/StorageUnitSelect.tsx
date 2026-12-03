/**
 * The storage-location dropdown used wherever specimens are placed: the cataloging form, New lot
 * and Move (2026-12-03, building on the Storage workspace in PR #197). It stays a native <select>,
 * so keyboards, screen readers and the required-field tint work as everywhere else, and adds:
 * - a filter box once there are enough locations to scroll through;
 * - each option's full path, storage type and what it already holds;
 * - locations whose storage type suits the specimen's preservation listed first, and a warning
 *   when the chosen one doesn't (advisory: placing anywhere is still allowed).
 */

"use client";

import { useId, useMemo, useState, type ChangeEvent } from "react";
import type { StorageUnitOption } from "@/features/specimen-lots/types";
import { fitLabel, mismatchWarning, placementFit } from "@/features/storage-locations/placement-fit";

/** Below this many locations the list is short enough to scan without a filter. */
const FILTER_FROM = 8;

function optionText(unit: StorageUnitOption) {
  if (!unit.path) return unit.label;
  const parts = [unit.storageType, unit.held == null ? null : unit.held === 0 ? "empty" : `holds ${unit.held}`];
  return `${unit.path} — ${parts.filter(Boolean).join(" · ")}`;
}

export function StorageUnitSelect({
  id,
  name,
  options,
  defaultValue = "",
  preservationType,
  placeholder = "Select a storage location",
  required = false,
  disabled = false,
  invalid = false,
  describedBy,
  className,
  onValueChange,
}: {
  id: string;
  name: string;
  options: StorageUnitOption[];
  defaultValue?: string;
  /** The specimen's preservation type, when known, for ordering and the fit warning. */
  preservationType?: string | null;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
  onValueChange?: (value: string) => void;
}) {
  const filterId = useId();
  const warningId = useId();
  const [value, setValue] = useState(defaultValue);
  const [filter, setFilter] = useState("");

  const term = filter.trim().toLowerCase();
  const { suggested, others, matching } = useMemo(() => {
    const matchesTerm = (unit: StorageUnitOption) => !term || (unit.path ?? unit.label).toLowerCase().includes(term);
    // The chosen location stays listed while filtering, so the select never loses its value.
    const visible = options.filter((unit) => unit.id === value || matchesTerm(unit));
    const byPath = (left: StorageUnitOption, right: StorageUnitOption) =>
      (left.path ?? left.label).localeCompare(right.path ?? right.label);
    const matches = visible.filter((unit) => unit.storageType && placementFit(preservationType, unit.storageType) === "match");
    return {
      suggested: matches.sort(byPath),
      others: visible.filter((unit) => !matches.includes(unit)).sort(byPath),
      matching: options.filter(matchesTerm).length,
    };
  }, [options, value, term, preservationType]);

  const selected = options.find((unit) => unit.id === value);
  const warning = selected?.storageType ? mismatchWarning(preservationType, selected.storageType) : null;
  const suggestedLabel = fitLabel(preservationType);
  const described = [describedBy, warning ? warningId : null].filter(Boolean).join(" ") || undefined;

  function change(event: ChangeEvent<HTMLSelectElement>) {
    setValue(event.target.value);
    onValueChange?.(event.target.value);
  }

  return (
    <>
      {options.length >= FILTER_FROM && (
        <div className="mt-1.5">
          <label htmlFor={filterId} className="sr-only">
            Filter storage locations
          </label>
          <input
            id={filterId}
            // type="search" keeps the filter out of the required-field tint (globals.css).
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            disabled={disabled}
            placeholder="Filter by room, cabinet, drawer…"
            autoComplete="off"
            className="w-full rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-forest-700 focus:outline-none focus:ring-1 focus:ring-forest-700 disabled:bg-zinc-100"
          />
        </div>
      )}
      <select
        id={id}
        name={name}
        value={value}
        onChange={change}
        required={required}
        disabled={disabled}
        aria-invalid={invalid}
        aria-describedby={described}
        className={className}
      >
        <option value="">{placeholder}</option>
        {suggested.length > 0 && suggestedLabel ? (
          <>
            <optgroup label={`Suggested · ${suggestedLabel}`}>
              {suggested.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {optionText(unit)}
                </option>
              ))}
            </optgroup>
            {others.length > 0 && (
              <optgroup label="Other locations">
                {others.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {optionText(unit)}
                  </option>
                ))}
              </optgroup>
            )}
          </>
        ) : (
          others.map((unit) => (
            <option key={unit.id} value={unit.id}>
              {optionText(unit)}
            </option>
          ))
        )}
      </select>
      {term && matching === 0 && (
        <p role="status" className="mt-1 text-xs text-zinc-500">
          No locations match “{filter.trim()}”.
        </p>
      )}
      {warning && (
        <p id={warningId} role="status" className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          {warning}
        </p>
      )}
    </>
  );
}
