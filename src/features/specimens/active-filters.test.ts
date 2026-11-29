import { describe, expect, it } from "vitest";
import { activeSpecimenFilters } from "./active-filters";
import { parseSpecimenListQuery } from "./types";

const UNIT = "22222222-2222-4222-8222-222222222222";
const COLLECTION = "11111111-1111-4111-8111-111111111111";

describe("activeSpecimenFilters", () => {
  it("lists nothing for the default list", () => {
    expect(activeSpecimenFilters(parseSpecimenListQuery({}))).toEqual([]);
  });

  it("ignores the status and sort, which are not filters here", () => {
    const query = parseSpecimenListQuery({ status: "ARCHIVED", sortBy: "family", sortDirection: "asc" });
    expect(activeSpecimenFilters(query)).toEqual([]);
  });

  it("names each filter and removes only that one", () => {
    const query = parseSpecimenListQuery({
      status: "all",
      search: "moth",
      conditionClass: "Good",
      family: "Saturniidae",
      collectionId: COLLECTION,
      page: "3",
    });
    const chips = activeSpecimenFilters(query, { collection: "Insects" });
    expect(chips.map((chip) => chip.label)).toEqual([
      "Search: “moth”",
      "Collection: Insects",
      "Condition: Good",
      "Family: Saturniidae",
    ]);
    const condition = chips.find((chip) => chip.key === "conditionClass")!;
    const kept = new URL(condition.removeHref, "http://x").searchParams;
    expect(kept.get("conditionClass")).toBeNull();
    expect(kept.get("search")).toBe("moth");
    expect(kept.get("family")).toBe("Saturniidae");
    // Back to page 1, and the status chip stays as chosen.
    expect(kept.get("page")).toBeNull();
    expect(kept.get("status")).toBe("all");
  });

  it("describes a storage filter and drops its 'directly in it' choice with it", () => {
    const query = parseSpecimenListQuery({ storageUnitId: UNIT, includeDescendantUnits: "false" });
    const [chip] = activeSpecimenFilters(query, { storageUnit: "Cabinet A › Drawer 2" });
    expect(chip.label).toBe("Stored directly in: Cabinet A › Drawer 2");
    const kept = new URL(chip.removeHref, "http://x").searchParams;
    expect(kept.get("storageUnitId")).toBeNull();
    expect(kept.get("includeDescendantUnits")).toBeNull();
  });

  it("joins a quantity or date range into one chip", () => {
    const query = parseSpecimenListQuery({ minQuantity: "5", createdTo: "2026-11-01" });
    expect(activeSpecimenFilters(query).map((chip) => chip.label)).toEqual([
      "Quantity: 5 or more",
      "Added: until 2026-11-01",
    ]);
  });
});
