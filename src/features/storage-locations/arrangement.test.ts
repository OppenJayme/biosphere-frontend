import { describe, expect, it } from "vitest";
import { storageArrangementAllowed, storageUnitTypeChoices } from "./arrangement";

describe("parent-aware storage types", () => {
  it("offers drawers and containers inside a cabinet, excluding rooms and furniture", () => {
    const values = storageUnitTypeChoices("Cabinet").map((choice) => choice.value);
    expect(values).toContain("Drawer");
    expect(values).toContain("Box");
    expect(values).not.toContain("Room");
    expect(values).not.toContain("Cabinet");
  });
  it("allows nested containers and skipped tiers, but no children in a primary container", () => {
    expect(storageArrangementAllowed("Box", "Box")).toBe(true);
    expect(storageArrangementAllowed("Drawer", "Vial")).toBe(true);
    expect(storageUnitTypeChoices("Vial")).toEqual([]);
    expect(storageArrangementAllowed("Drawer", "Drawer")).toBe(false);
  });
  it("normalizes spelling while preserving the exact existing stored value", () => {
    expect(storageArrangementAllowed(" shelving-unit ", "DRAWER")).toBe(true);
    expect(storageUnitTypeChoices("CABINET", "DRAWER")).toContainEqual({ label: "Drawer", value: "DRAWER" });
    expect(storageUnitTypeChoices("Drawer", "CABINET").some((choice) => choice.value === "CABINET")).toBe(false);
  });
  it("keeps existing custom types and follows the backend's unrestricted custom-parent policy", () => {
    expect(storageUnitTypeChoices("Cabinet", "Herbarium press")).toContainEqual({ label: "Herbarium press", value: "Herbarium press" });
    expect(storageUnitTypeChoices("Custom room")).toEqual(storageUnitTypeChoices());
  });
});
