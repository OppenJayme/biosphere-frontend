/**
 * Typing help for the cataloging forms (panel feedback, 2026-12-02), from the museum's own active
 * records: species already cataloged, with their taxonomy, and collector / donor / location
 * values already used. Suggestions only; a curator can always type something new.
 * Kept free of server-only imports for unit tests.
 */

import { z } from "zod";

const optionalText = z.string().nullable();

export const taxonSuggestionSchema = z.object({
  commonName: optionalText,
  scientificName: optionalText,
  kingdom: optionalText,
  phylum: optionalText,
  class: optionalText,
  orderName: optionalText,
  family: optionalText,
  genus: optionalText,
  species: optionalText,
  ecologicalRole: optionalText,
  conservationStatus: optionalText,
  recordCount: z.number().int().nonnegative(),
});

export const taxonSuggestionsSchema = z.array(taxonSuggestionSchema);
export type TaxonSuggestion = z.infer<typeof taxonSuggestionSchema>;

export const PROVENANCE_SUGGESTION_FIELDS = {
  collector: "COLLECTOR",
  donor: "DONOR",
  collectionLocation: "COLLECTION_LOCATION",
} as const;

export type ProvenanceSuggestionInput = keyof typeof PROVENANCE_SUGGESTION_FIELDS;

export const provenanceSuggestionsSchema = z.array(
  z.object({ value: z.string().min(1), recordCount: z.number().int().nonnegative() }),
);
export type ProvenanceSuggestion = z.infer<typeof provenanceSuggestionsSchema>[number];

/** The taxonomy a pick fills in, in form order, with the label the curator sees. */
export const TAXON_FILL_FIELDS = [
  ["kingdom", "Kingdom"],
  ["phylum", "Phylum"],
  ["class", "Class"],
  ["orderName", "Order"],
  ["family", "Family"],
  ["genus", "Genus"],
  ["species", "Species"],
  ["ecologicalRole", "Ecological role"],
  ["conservationStatus", "Conservation status"],
] as const;

type TaxonFillField = (typeof TAXON_FILL_FIELDS)[number][0];
type TaxonValues = Record<"commonName" | "scientificName" | TaxonFillField, string>;

/**
 * Applies a picked species to the form values. Both names take the picked spelling, since the
 * curator was typing one of them to find it. Taxonomy fills only fields that are still blank, so a
 * value the curator already entered is never overwritten; those are reported as kept.
 */
export function applyTaxonSuggestion<T extends TaxonValues>(values: T, pick: TaxonSuggestion) {
  const next = { ...values };
  const filled: string[] = [];
  const kept: string[] = [];
  if (pick.commonName) next.commonName = pick.commonName;
  if (pick.scientificName) next.scientificName = pick.scientificName;
  for (const [field, label] of TAXON_FILL_FIELDS) {
    const suggested = pick[field]?.trim();
    if (!suggested) continue;
    const current = values[field].trim();
    if (!current) {
      next[field] = suggested;
      filled.push(label);
    } else if (current.toLowerCase() !== suggested.toLowerCase()) {
      kept.push(label);
    }
  }
  return { values: next, filled, kept };
}

/** "Aves › Accipitriformes › Accipitridae": the ranks a curator recognises a species by. */
export function taxonPath(pick: TaxonSuggestion) {
  return [pick.class, pick.orderName, pick.family].filter(Boolean).join(" › ");
}
