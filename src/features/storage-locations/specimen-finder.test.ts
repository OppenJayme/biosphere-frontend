import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/features/specimens/api", () => ({ searchSpecimens: vi.fn() }));
import { searchSpecimens } from "@/features/specimens/api";
import { specimenSearchItemSchema } from "@/features/specimens/types";
import type { StorageUnit } from "./types";
import { findStoredSpecimens } from "./specimen-finder";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const units: StorageUnit[] = [{ id: id(3), label: "Drawer 01", parentId: null, unitType: "Drawer", storageType: "Dry", size: null, capacity: null, holdsSpecimens: true, archivedAt: null, createdAt: "2026-12-02", updatedAt: "2026-12-02" }];
const specimen = specimenSearchItemSchema.parse({ id: id(10), collectionId: null, accessionNumber: "DEMO-001", specimenCategory: "Insect", scientificName: null, commonName: "Atlas moth", gender: null, classificationStatus: null, status: "UNCATALOGED", publicDisplay: false, remarks: null, createdBy: id(20), updatedBy: null, archivedBy: null, archivedAt: null, createdAt: "2026-12-02", updatedAt: "2026-12-02", family: null, collector: null, totalQuantity: 3, conditionClasses: ["Good"], storageUnits: [{ id: id(3), label: "Drawer 01", unitType: "Drawer", pathLabel: "Room A / Cabinet A / Drawer 01" }, { id: id(5), label: "Drawer 01", unitType: "Drawer", pathLabel: "Room A / Cabinet B / Drawer 01" }] });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(searchSpecimens).mockResolvedValue({ items: [specimen], total: 1, page: 1, limit: 10 });
});

describe("specimen storage finder", () => {
  it("does not fetch every specimen for an empty or one-character query", async () => {
    expect(await findStoredSpecimens(" ", units)).toBeNull();
    expect(await findStoredSpecimens("a", units)).toBeNull();
    expect(searchSpecimens).not.toHaveBeenCalled();
  });
  it("reuses the search result's complete paths to distinguish identically named drawers", async () => {
    const result = await findStoredSpecimens(" DEMO-001 ", units);
    expect(searchSpecimens).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ search: "DEMO-001", limit: 5 }));
    expect(result?.items[0].locations).toEqual([
      { id: id(3), path: "Room A / Cabinet A / Drawer 01", known: true, archived: false },
      { id: id(5), path: "Room A / Cabinet B / Drawer 01", known: false, archived: false },
    ]);
  });
  it("propagates failed reads instead of showing a false no-placement result", async () => {
    vi.mocked(searchSpecimens).mockRejectedValue(new Error("unavailable"));
    await expect(findStoredSpecimens("moth", units)).rejects.toThrow("unavailable");
  });
  it("identifies archived records and units for read-only navigation", async () => {
    vi.mocked(searchSpecimens).mockResolvedValue({ items: [{ ...specimen, status: "ARCHIVED" }], total: 1, page: 1, limit: 10 });
    const result = await findStoredSpecimens("moth", units.map((entry) => ({ ...entry, archivedAt: "2026-12-02" })));
    expect(result?.items[0].archived).toBe(true);
    expect(result?.items[0].locations[0].archived).toBe(true);
  });
  it("bounds query length and record results while preserving the full match count", async () => {
    vi.mocked(searchSpecimens).mockResolvedValue({ items: Array.from({ length: 15 }, () => specimen), total: 15, page: 1, limit: 10 });
    const result = await findStoredSpecimens("x".repeat(200), units);
    expect(searchSpecimens).toHaveBeenCalledWith(expect.objectContaining({ search: "x".repeat(100), limit: 5 }));
    expect(result?.items).toHaveLength(5);
    expect(result?.total).toBe(15);
  });
  it("keeps an empty placement result distinct from a failed read", async () => {
    vi.mocked(searchSpecimens).mockResolvedValue({ items: [{ ...specimen, storageUnits: [] }], total: 1, page: 1, limit: 10 });
    expect((await findStoredSpecimens("moth", units))?.items[0].locations).toEqual([]);
  });
});
