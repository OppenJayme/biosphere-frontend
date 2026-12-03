/**
 * Whether a storage unit's storage type suits how a specimen is preserved, for placement hints
 * (2026-12-03). Advisory only: the backend never blocks on it, and a curator can place anywhere.
 *
 * Both fields are curator-entered text ("Wet storage", "Fluid-preserved", "Taxidermy mount"…), so
 * each is sorted into a broad environment by keyword. A value that names none ("Display",
 * "General", an unknown method) stays neutral: it is never suggested first and never warned about.
 */

export type StorageEnvironment = "dry" | "wet" | "cold";
export type PlacementFit = "match" | "mismatch" | "neutral";

const WET = /\b(wet|fluid|spirit|alcohol|ethanol|formalin|jar)/i;
const COLD = /\b(cold|frozen|freez|cryo|refrigerat|tissue)/i;
const DRY =
  /\b(dry|dried|shell|taxiderm|mount|pinned|herbari|skelet|skin|fossil|cast|replica|slide|pressed)/i;

const ENVIRONMENT_LABELS: Record<StorageEnvironment, string> = {
  dry: "dry",
  wet: "wet (fluid)",
  cold: "cold",
};

function environmentOf(value: string | null | undefined): StorageEnvironment | null {
  const text = value?.trim();
  if (!text) return null;
  // Wet and cold first: "Dry ice" and "freeze-dried" are edge cases a keyword list cannot settle,
  // and a fluid or frozen specimen in the wrong place is the costlier mistake.
  if (WET.test(text)) return "wet";
  if (COLD.test(text)) return "cold";
  if (DRY.test(text)) return "dry";
  return null;
}

export const storageEnvironment = environmentOf;
export const preservationEnvironment = environmentOf;

export function placementFit(preservationType: string | null | undefined, storageType: string): PlacementFit {
  const needs = preservationEnvironment(preservationType);
  const offers = storageEnvironment(storageType);
  if (!needs || !offers) return "neutral";
  return needs === offers ? "match" : "mismatch";
}

/** "Matches dry storage", for a suggestion group or chip. */
export function fitLabel(preservationType: string | null | undefined) {
  const needs = preservationEnvironment(preservationType);
  return needs ? `Matches ${ENVIRONMENT_LABELS[needs]} storage` : null;
}

/** The warning shown when the chosen unit does not suit the specimen; null when it does or can't tell. */
export function mismatchWarning(preservationType: string | null | undefined, storageType: string) {
  if (placementFit(preservationType, storageType) !== "mismatch") return null;
  const needs = preservationEnvironment(preservationType)!;
  return `This is ${storageType.trim().toLowerCase()}, but the specimen is ${preservationType!.trim().toLowerCase()}, which usually needs ${ENVIRONMENT_LABELS[needs]} storage. You can still place it here.`;
}
