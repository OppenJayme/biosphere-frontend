/**
 * Collector, donor or collection-location values already used on active records, as the input's
 * native suggestion list (panel feedback, 2026-12-02). The most used spelling comes first, which
 * nudges curators towards one way of writing each name; that also keeps the duplicate check,
 * which compares collectors and donors, reliable. Any new value can still be typed.
 */

"use client";

import { useEffect, useRef, useState } from "react";
import { suggestProvenanceAction } from "@/features/specimens/actions";
import type { ProvenanceSuggestion, ProvenanceSuggestionInput } from "@/features/specimens/suggestions";

const DEBOUNCE_MS = 250;

/** Renders the <datalist>; the input it serves needs `list={listId}`. */
export function ProvenanceSuggestions({
  inputId,
  listId,
  field,
}: {
  inputId: string;
  listId: string;
  field: ProvenanceSuggestionInput;
}) {
  const [options, setOptions] = useState<ProvenanceSuggestion[]>([]);
  const requestId = useRef(0);

  useEffect(() => {
    const input = document.getElementById(inputId);
    if (!(input instanceof HTMLInputElement)) return;
    let timer = 0;

    const load = (term: string) => {
      const current = ++requestId.current;
      window.clearTimeout(timer);
      timer = window.setTimeout(async () => {
        const found = await suggestProvenanceAction({ field, term });
        if (current === requestId.current) setOptions(found);
      }, DEBOUNCE_MS);
    };
    // On focus the most used values; while typing, values containing what was typed.
    const onFocus = () => load(input.value.trim());
    const onInput = () => load(input.value.trim());

    input.addEventListener("focus", onFocus);
    input.addEventListener("input", onInput);
    return () => {
      window.clearTimeout(timer);
      input.removeEventListener("focus", onFocus);
      input.removeEventListener("input", onInput);
    };
  }, [inputId, field]);

  return (
    <datalist id={listId}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.recordCount === 1 ? "Used on 1 record" : `Used on ${option.recordCount} records`}
        </option>
      ))}
    </datalist>
  );
}
