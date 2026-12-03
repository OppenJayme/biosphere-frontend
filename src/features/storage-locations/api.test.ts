import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/api-client", () => ({ apiFetch: vi.fn() }));
import { apiFetch } from "@/lib/api-client";
import { updateStorageLocation } from "./api";

describe("storage metadata update", () => {
  it("omits retired form fields so edits preserve existing database size and capacity", async () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const stored = { id, label: "Drawer 01", unitType: "Drawer", storageType: "Dry", size: "Legacy description", capacity: 20, holdsSpecimens: true, archivedAt: null, createdAt: "2026-12-02", updatedAt: "2026-12-02" };
    vi.mocked(apiFetch).mockResolvedValue(stored);
    const result = await updateStorageLocation(id, { label: "Drawer 01", unitType: "Drawer", storageType: "Dry", size: null, capacity: null, parentId: null, holdsSpecimens: true });
    const [, request] = vi.mocked(apiFetch).mock.calls[0];
    expect(request?.method).toBe("PATCH");
    expect(JSON.parse(String(request?.body))).toEqual({ label: "Drawer 01", unitType: "Drawer", storageType: "Dry", holdsSpecimens: true });
    expect(result).toMatchObject({ size: "Legacy description", capacity: 20 });
  });
});
