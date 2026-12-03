import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("./actions", () => ({ transferStorageLotAction: vi.fn() }));
import { transferStorageLotAction, type LotSnapshot } from "./actions";
import {
  STORAGE_TRANSFER_TIMEOUT_MS,
  submitStorageTransfer,
} from "./storage-transfer";
import { emptyMoveLotValues } from "./operations";
beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.useRealTimers());

describe("storage transfer client boundary", () => {
  it("retains fields and requires review when the Server Action transport rejects", async () => {
    vi.mocked(transferStorageLotAction).mockRejectedValue(
      new Error("Connection closed"),
    );
    const snapshot = { quantity: 12, storageUnitId: "source" } as LotSnapshot;
    const data = new FormData();
    data.set("quantity", "4");
    data.set("targetStorageUnitId", "target");
    data.set("reason", "Better arrangement");
    const result = await submitStorageTransfer(
      snapshot,
      { values: emptyMoveLotValues(12) },
      data,
    );
    expect(result).toMatchObject({
      values: {
        quantity: "4",
        targetStorageUnitId: "target",
        reason: "Better arrangement",
      },
      requiresReview: true,
    });
    await submitStorageTransfer(snapshot, result, data);
    expect(transferStorageLotAction).toHaveBeenCalledTimes(1);
  });
  it("stops waiting for a response without retrying the underlying transfer", async () => {
    vi.useFakeTimers();
    vi.mocked(transferStorageLotAction).mockImplementation(
      () => new Promise(() => {}),
    );
    const data = new FormData();
    data.set("quantity", "4");
    data.set("targetStorageUnitId", "target");
    const snapshot = { quantity: 12, storageUnitId: "source" } as LotSnapshot;
    const pending = submitStorageTransfer(
      snapshot,
      { values: emptyMoveLotValues(12) },
      data,
    );
    await vi.advanceTimersByTimeAsync(STORAGE_TRANSFER_TIMEOUT_MS);
    const result = await pending;
    expect(result.requiresReview).toBe(true);
    expect(result.values.quantity).toBe("4");
    await submitStorageTransfer(snapshot, result, data);
    expect(transferStorageLotAction).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
