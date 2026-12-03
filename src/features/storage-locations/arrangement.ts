/**
 * Display copy of the backend's storage arrangement tiers
 * (storage-arrangement.policy.ts). The backend enforces them; this list only
 * suggests unit types and explains the rule in the form.
 */
export const STORAGE_ARRANGEMENT_TIERS = [
  { name: "Space", types: ["ROOM", "GALLERY", "STOREROOM", "LABORATORY", "BUILDING"] },
  { name: "Furniture", types: ["CABINET", "SHELVING_UNIT", "RACK", "COMPACTOR", "FREEZER", "TANK"] },
  { name: "Compartment", types: ["SHELF", "DRAWER", "TRAY"] },
  { name: "Container", types: ["BOX", "JAR", "BOTTLE", "CONTAINER", "BAG"] },
  { name: "Primary container", types: ["VIAL", "TUBE", "SLIDE", "ENVELOPE"] },
] as const;

/**
 * Readable suggestions ("Shelving unit", not "SHELVING_UNIT"). The backend compares unit types
 * ignoring case, spaces and hyphens, so either spelling gets the same tier.
 */
/**
 * Suggested storage types (how a place keeps specimens). A typed field with suggestions, so a
 * type the list lacks can still be entered.
 */
export const STORAGE_TYPE_SUGGESTIONS = [
  "Dry storage",
  "Wet storage",
  "Cold storage",
  "Display",
  "General",
] as const;

export const STORAGE_UNIT_TYPE_SUGGESTIONS = STORAGE_ARRANGEMENT_TIERS.flatMap((tier) =>
  tier.types.map((type) => type.charAt(0) + type.slice(1).toLowerCase().replace(/_/g, " ")),
);

function normalizedType(value: string) {
  return value.trim().toUpperCase().replace(/[\s-]+/g, "_");
}

/** Zero-based tier shared by the picker, hierarchy guide and placement rule. */
export function storageUnitTypeTier(value: string) {
  return STORAGE_ARRANGEMENT_TIERS.findIndex((tier) => tier.types.some((type) => type === normalizedType(value)));
}

/** Same tier rules as the backend. Unknown types remain unrestricted there. */
export function storageArrangementAllowed(parentType: string | undefined, childType: string) {
  if (!parentType) return true;
  const parent = storageUnitTypeTier(parentType);
  const child = storageUnitTypeTier(childType);
  return parent < 0 || child < 0 || child > parent || (parent === 3 && child === 3);
}

/** Offer only valid standard choices; preserve an existing custom type when editing. */
export function storageUnitTypeChoices(parentType?: string, existingType = "") {
  const choices: string[] = STORAGE_UNIT_TYPE_SUGGESTIONS.filter((type) => storageArrangementAllowed(parentType, type));
  if (existingType.trim() && !STORAGE_UNIT_TYPE_SUGGESTIONS.some((type) => normalizedType(type) === normalizedType(existingType))) {
    choices.push(existingType);
  }
  return choices.map((label) => ({
    label,
    value: normalizedType(label) === normalizedType(existingType) ? existingType : label,
  }));
}

/**
 * Units that may directly contain a new unit of `childType`, e.g. Furniture only inside a Space.
 * With no type chosen yet every unit is offered; `keepId` (the current selection) always stays.
 */
export function storageParentChoices<T extends { id: string; unitType: string }>(
  units: T[],
  childType: string,
  keepId = "",
) {
  if (!childType.trim()) return units;
  return units.filter((unit) => unit.id === keepId || storageArrangementAllowed(unit.unitType, childType));
}

export const STORAGE_ARRANGEMENT_HINT =
  "A unit can sit inside any larger tier (Space › Furniture › Compartment › Container › Primary container), so a box may go directly in a cabinet, but a room cannot go inside a cabinet or vial. Boxes and other containers may nest. Other unit types are not restricted.";
