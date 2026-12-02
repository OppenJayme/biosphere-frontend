/**
 * Species already in the catalog, listed under the common or scientific name while the curator
 * types (panel feedback, 2026-12-02). Picking one hands it to the form, which fills both names and
 * the blank taxonomy fields. Advisory only: ignoring it changes nothing.
 */

"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { suggestTaxaAction } from "@/features/specimens/actions";
import { taxonPath, type TaxonSuggestion } from "@/features/specimens/suggestions";

const MIN_TERM = 2;
const DEBOUNCE_MS = 300;

export function TaxonLookup({
  formRef,
  fieldName,
  onPick,
}: {
  formRef: RefObject<HTMLFormElement | null>;
  fieldName: "commonName" | "scientificName";
  onPick: (pick: TaxonSuggestion) => void;
}) {
  const [results, setResults] = useState<TaxonSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    const input = formRef.current?.elements.namedItem(fieldName);
    if (!(input instanceof HTMLInputElement)) return;
    let timer = 0;

    const onInput = () => {
      window.clearTimeout(timer);
      const term = input.value.trim();
      const current = ++requestId.current;
      if (term.length < MIN_TERM) {
        setResults([]);
        return;
      }
      timer = window.setTimeout(async () => {
        const found = await suggestTaxaAction(term);
        // Ignore answers to a term the curator has since changed.
        if (current !== requestId.current) return;
        setResults(found);
        setOpen(document.activeElement === input);
      }, DEBOUNCE_MS);
    };
    const onFocus = () => setOpen(true);
    // Delayed, so a click on a suggestion lands before the list closes.
    const onBlur = () => window.setTimeout(() => setOpen(false), 150);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    input.addEventListener("input", onInput);
    input.addEventListener("focus", onFocus);
    input.addEventListener("blur", onBlur);
    input.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      input.removeEventListener("input", onInput);
      input.removeEventListener("focus", onFocus);
      input.removeEventListener("blur", onBlur);
      input.removeEventListener("keydown", onKeyDown);
    };
  }, [formRef, fieldName]);

  if (!open || results.length === 0) return null;

  return (
    <div className="mt-1.5 rounded-lg border border-forest-100 bg-white shadow-sm">
      <p role="status" className="border-b border-black/5 px-3 py-2 text-xs text-zinc-600">
        Already in the catalog: pick one to fill in the taxonomy.
      </p>
      <ul className="max-h-64 overflow-y-auto py-1">
        {results.map((pick) => {
          const path = taxonPath(pick);
          return (
            <li key={`${pick.scientificName ?? ""}|${pick.commonName ?? ""}`}>
              <button
                type="button"
                // Keep focus in the field until the click lands.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setOpen(false);
                  onPick(pick);
                }}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-forest-50 focus-visible:bg-forest-50 focus-visible:outline-none"
              >
                <span className="font-semibold text-zinc-900">{pick.commonName ?? pick.scientificName}</span>
                {pick.commonName && pick.scientificName && (
                  <span className="ml-1.5 italic text-zinc-700">{pick.scientificName}</span>
                )}
                <span className="mt-0.5 block text-xs text-zinc-500">
                  {path && `${path} · `}
                  {pick.recordCount} {pick.recordCount === 1 ? "record" : "records"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
