/**
 * Presentation rules for Cataloging lifecycle controls.
 * NestJS remains authoritative for status, active-lot checks, and every mutation.
 */

import type { SpecimenSummary } from "./types";

type LifecycleSpecimen = Pick<SpecimenSummary, "status" | "publicDisplay">;

export function publicDisplayCommand(specimen: LifecycleSpecimen) {
  if (specimen.status !== "CATALOGED") return null;

  return {
    nextValue: !specimen.publicDisplay,
    label: specimen.publicDisplay ? "Remove public eligibility" : "Mark publicly eligible",
    question: specimen.publicDisplay ? "Remove public eligibility?" : "Mark as publicly eligible?",
    confirmLabel: specimen.publicDisplay ? "Yes, remove" : "Yes, mark eligible",
    detail: specimen.publicDisplay
      ? "Its Cataloged status does not change."
      : "This does not publish an exhibit or expose the internal record.",
  };
}

/** Return a visible reason instead of offering an operation the backend must reject. */
export function archiveBlockReason(status: SpecimenSummary["status"], activeLotCount: number) {
  if (status === "ARCHIVED") return "This specimen is already archived.";
  if (activeLotCount > 0) {
    return `${activeLotCount} active specimen lot${activeLotCount === 1 ? "" : "s"} must be resolved through the inventory workflow before archiving.`;
  }
  return null;
}

/**
 * Short labels for missing catalog requirements, matching the one-page form's checklist wording
 * closely enough to recognise; unknown labels pass through unchanged.
 */
const SHORT_REQUIREMENT_LABELS: Record<string, string> = {
  "Collection is assigned": "Collection",
  "Accession number is assigned": "Accession number",
  "Common name is recorded": "Common name",
  "Taxonomic kingdom is recorded": "Kingdom",
  "A valid collection date on or before today is recorded": "Collection date",
  "Preservation type is recorded": "Preservation type",
  "Preservation method is recorded": "Preservation method",
  "An active lot has positive quantity in a specimen-holding storage location": "Storage lot",
};

export function shortRequirementLabel(label: string) {
  return SHORT_REQUIREMENT_LABELS[label] ?? label;
}

/**
 * Requirements are worded as the condition that must hold ("Common name is recorded"). A missing
 * one reads as what is wrong instead ("Common name is not recorded"; panel feedback, 2026-12-01).
 */
const MISSING_REQUIREMENT_LABELS: Record<string, string> = {
  "Collection is assigned": "Collection is not assigned",
  "Accession number is assigned": "Accession number is not assigned",
  "Common name is recorded": "Common name is not recorded",
  "Taxonomic kingdom is recorded": "Taxonomic kingdom is not recorded",
  "A valid collection date on or before today is recorded":
    "No valid collection date on or before today is recorded",
  "Preservation type is recorded": "Preservation type is not recorded",
  "Preservation method is recorded": "Preservation method is not recorded",
  "An active lot has positive quantity in a specimen-holding storage location":
    "No active lot has positive quantity in a specimen-holding storage location",
};

/** The negative wording of a missing requirement; an unknown "X is Y" label becomes "X is not Y". */
export function missingRequirementLabel(label: string) {
  return MISSING_REQUIREMENT_LABELS[label] ?? label.replace(/ is (?!not )/, " is not ");
}

/** A checklist line: the requirement as written when met, its negative when missing. */
export function requirementLabel(label: string, passed: boolean) {
  return passed ? label : missingRequirementLabel(label);
}

export const REOPEN_REASON_MAX = 500;

/**
 * Recognise the backend's edit guard ("<Field> is required for a Cataloged specimen. Reopen
 * cataloging before removing it.") in a 400 body and return it, so edit forms can show the
 * exact field instead of a generic "not saved" message.
 */
export function catalogedEditGuardMessage(body: unknown): string | null {
  const raw =
    typeof body === "object" && body !== null && "message" in body
      ? (body as { message: unknown }).message
      : null;
  const messages = Array.isArray(raw) ? raw : [raw];
  const guard = messages.find(
    (message): message is string =>
      typeof message === "string" && message.includes("Reopen cataloging before removing it"),
  );
  return guard
    ? `${guard} Use “Reopen cataloging” on the specimen page first.`
    : null;
}
