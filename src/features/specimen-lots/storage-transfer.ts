import { transferStorageLotAction, type LotSnapshot } from "./actions";
import { readMoveLotForm, type StorageTransferFormState } from "./operations";

export const STORAGE_TRANSFER_TIMEOUT_MS = 25_000;

/** Catch a rejected Server Action transport without offering an unsafe blind retry. */
export async function submitStorageTransfer(
  snapshot: LotSnapshot,
  previous: StorageTransferFormState,
  data: FormData,
): Promise<StorageTransferFormState> {
  if (previous.success || previous.requiresReview) return previous;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      transferStorageLotAction(snapshot, previous, data),
      new Promise<never>((_resolve, reject) => {
        timeout = setTimeout(
          () => reject(new Error("Transfer response timed out")),
          STORAGE_TRANSFER_TIMEOUT_MS,
        );
      }),
    ]);
  } catch {
    return {
      values: readMoveLotForm(data, snapshot.quantity, snapshot.storageUnitId)
        .values,
      requiresReview: true,
      message:
        "The response was interrupted or took too long, so we could not confirm the transfer. Your entries are kept. Close and refresh Storage, then check lot history before trying another transfer.",
    };
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
}
