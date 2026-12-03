import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/env", () => ({
  env: { NEXT_PUBLIC_API_URL: "http://synthetic.test" },
}));
vi.mock("@/lib/session", () => ({
  verifySession: vi.fn().mockResolvedValue({ id: "curator" }),
  getAccessToken: vi.fn().mockResolvedValue("synthetic"),
}));
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { verifySession } from "@/lib/session";
import { moveSpecimenLotAction, transferStorageLotAction, type LotSnapshot } from "./actions";
import {
  emptyMoveLotValues,
  type StorageTransferFormState,
} from "./operations";

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const snapshot: LotSnapshot = {
  specimenId: id(1),
  lotId: id(2),
  storageUnitId: id(3),
  quantity: 12,
  conditionClass: "Good",
  storageNotes: null,
};
const initial: StorageTransferFormState = { values: emptyMoveLotValues(12) };
function data(quantity = "4", target = id(4)) {
  const form = new FormData();
  form.set("quantity", quantity);
  form.set("targetStorageUnitId", target);
  form.set("reason", "Drawer reorganization");
  return form;
}
function receipt(merged = false, full = false) {
  const lot = {
    id: id(2),
    specimenId: id(1),
    storageUnitId: id(3),
    quantity: full ? 12 : 8,
    conditionClass: "Good",
    storageNotes: null,
    isActive: !full,
    createdBy: id(5),
    updatedBy: null,
    createdAt: "2026-12-02",
    updatedAt: "2026-12-02",
  };
  return {
    operation: "MOVEMENT",
    sourceLot: lot,
    targetLot: {
      ...lot,
      id: id(6),
      storageUnitId: id(4),
      quantity: (merged ? 3 : 0) + (full ? 12 : 4),
      isActive: true,
    },
    sourceDeactivated: full,
    mergedIntoExistingTarget: merged,
    capacityWarning: null,
    transaction: {
      id: id(7),
      sourceLotId: id(2),
      targetLotId: id(6),
      transactionType: "MOVEMENT",
      quantityAffected: full ? 12 : 4,
      adjustmentType: null,
      reason: "Drawer reorganization",
      performedBy: id(5),
      createdAt: "2026-12-02",
    },
  };
}
const fetchMock = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  vi.mocked(verifySession).mockResolvedValue({ id: "curator" } as Awaited<
    ReturnType<typeof verifySession>
  >);
});

describe("lot-page and Storage adapters share transfer behavior", () => {
  it.each([400, 401, 403, 404, 409, 408, 500, 503])(
    "returns the same HTTP %i result and retains entries on both screens",
    async (status) => {
      fetchMock.mockImplementation(() => Promise.resolve(Response.json({}, { status })));
      const inline = await transferStorageLotAction(snapshot, initial, data());
      const page = await moveSpecimenLotAction(snapshot, initial, data());
      expect(page).toEqual(inline);
      expect(page.values.reason).toBe("Drawer reorganization");
      expect(redirect).not.toHaveBeenCalled();
      if (page.requiresReview) {
        await moveSpecimenLotAction(snapshot, page, data());
        expect(fetchMock).toHaveBeenCalledTimes(2);
      }
    },
  );
  it("rejects invalid quantity before forwarding from either screen", async () => {
    expect(await moveSpecimenLotAction(snapshot, initial, data("13"))).toEqual(
      await transferStorageLotAction(snapshot, initial, data("13")),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("requires review of a mismatched receipt on the lot page too", async () => {
    const response = receipt();
    response.targetLot.storageUnitId = id(9);
    fetchMock.mockResolvedValue(Response.json(response));
    const result = await moveSpecimenLotAction(snapshot, initial, data());
    expect(result.requiresReview).toBe(true);
    expect(redirect).not.toHaveBeenCalled();
  });
  it("keeps the lot-page success redirect and refreshes Storage after a confirmed move", async () => {
    fetchMock.mockResolvedValue(Response.json(receipt(true)));
    vi.mocked(redirect).mockImplementationOnce(() => { throw new Error("NEXT_REDIRECT"); });
    await expect(moveSpecimenLotAction(snapshot, initial, data())).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith(
      `/specimens/${id(1)}/lots/${id(6)}?lot=moved&qty=4&merged=1&source=${id(2)}`,
    );
    expect(revalidatePath).toHaveBeenCalledWith("/storage");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("in-place storage transfer through real request/response adapter", () => {
  it("posts one partial transfer and returns an inline receipt without redirecting", async () => {
    fetchMock.mockResolvedValue(Response.json(receipt()));
    const result = await transferStorageLotAction(snapshot, initial, data());
    expect(result.success).toEqual({
      quantity: 4,
      remaining: 8,
      merged: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toContain(`/specimens/${id(1)}/lots/${id(2)}/movements`);
    expect(request.method).toBe("POST");
    expect(request.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(request.body)).toEqual({
      quantity: 4,
      targetStorageUnitId: id(4),
      reason: "Drawer reorganization",
    });
    expect(redirect).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalledWith("/storage");
  });
  it("reports full-transfer deactivation and merging from the confirmed response", async () => {
    fetchMock.mockResolvedValue(Response.json(receipt(true, true)));
    expect(
      (await transferStorageLotAction(snapshot, initial, data("12"))).success,
    ).toEqual({ quantity: 12, remaining: 0, merged: true });
  });
  it.each([
    ["13", id(4)],
    ["0", id(4)],
    ["4", id(3)],
  ])(
    "rejects invalid quantity or same-source destination without HTTP",
    async (quantity, target) => {
      const result = await transferStorageLotAction(
        snapshot,
        initial,
        data(quantity, target),
      );
      expect(result.errors).toBeDefined();
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );
  it("preserves entries when the session expires, without redirecting away", async () => {
    vi.mocked(verifySession).mockResolvedValue(null);
    const result = await transferStorageLotAction(snapshot, initial, data());
    expect(result.message).toMatch(/session expired/);
    expect(result.values.quantity).toBe("4");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
  it.each([400, 401, 403, 404])(
    "shows a definitive HTTP %i rejection without a success receipt",
    async (status) => {
      fetchMock.mockResolvedValue(
        Response.json({ message: "Rejected" }, { status }),
      );
      const result = await transferStorageLotAction(snapshot, initial, data());
      expect(result.success).toBeUndefined();
      expect(result.message).toBeTruthy();
      expect(result.values.reason).toBe("Drawer reorganization");
    },
  );
  it.each([409, 500, 503])(
    "requires refreshed contents after HTTP %i rather than blind retry",
    async (status) => {
      fetchMock.mockResolvedValue(Response.json({}, { status }));
      const result = await transferStorageLotAction(snapshot, initial, data());
      expect(result.requiresReview).toBe(true);
      await transferStorageLotAction(snapshot, result, data());
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );
  it("treats a malformed success response as uncertain", async () => {
    fetchMock.mockResolvedValue(Response.json({ ok: true }));
    const result = await transferStorageLotAction(snapshot, initial, data());
    expect(result.requiresReview).toBe(true);
    expect(result.success).toBeUndefined();
  });
  it.each(["operation", "destination", "specimen", "quantity"])(
    "rejects a structurally valid receipt with the wrong %s",
    async (field) => {
      const response = receipt();
      if (field === "operation") response.operation = "CONDITION_CHANGE";
      if (field === "destination") response.targetLot.storageUnitId = id(9);
      if (field === "specimen") response.targetLot.specimenId = id(9);
      if (field === "quantity") response.transaction.quantityAffected = 3;
      fetchMock.mockResolvedValue(Response.json(response));
      const result = await transferStorageLotAction(snapshot, initial, data());
      expect(result.requiresReview).toBe(true);
      expect(result.success).toBeUndefined();
    },
  );
  it("confirms the transfer and ignores a legacy capacity warning (capacity retired 2026-12-03)", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        ...receipt(),
        capacityWarning: {
          storageUnitId: id(4),
          storageUnitLabel: "Demo drawer",
          capacity: 3,
          occupiedQuantity: 4,
          exceededBy: 1,
        },
      }),
    );
    expect((await transferStorageLotAction(snapshot, initial, data())).success).toEqual({
      quantity: expect.any(Number),
      remaining: expect.any(Number),
      merged: expect.any(Boolean),
    });
  });
  it("does not repeat a confirmed transfer", async () => {
    const previous = {
      ...initial,
      success: { quantity: 4, remaining: 8, merged: false },
    };
    expect(await transferStorageLotAction(snapshot, previous, data())).toBe(
      previous,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("keeps a confirmed receipt even when cache revalidation fails", async () => {
    fetchMock.mockResolvedValue(Response.json(receipt()));
    vi.mocked(revalidatePath).mockImplementationOnce(() => {
      throw new Error("Cache unavailable");
    });
    expect(
      (await transferStorageLotAction(snapshot, initial, data())).success,
    ).toEqual({ quantity: 4, remaining: 8, merged: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
