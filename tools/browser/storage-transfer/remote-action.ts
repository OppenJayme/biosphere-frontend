/** Only the remote Server Action is synthetic; the client request helper stays real. */
export async function transferStorageLotAction(
  snapshot: { quantity: number },
  _previous: unknown,
  form: FormData,
) {
  const test = window.storageTransferTest;
  test.calls += 1;
  const values = {
    quantity: String(form.get("quantity")),
    targetStorageUnitId: String(form.get("targetStorageUnitId")),
    reason: String(form.get("reason") ?? ""),
  };
  await new Promise((resolve) => setTimeout(resolve, 350));
  if (test.mode === "interrupted")
    throw new Error("Synthetic response interruption");
  if (test.mode === "rejected")
    return {
      values,
      message:
        "Choose another destination; the selected unit is no longer available.",
    };
  return {
    values,
    success: {
      quantity: Number(values.quantity),
      remaining: snapshot.quantity - Number(values.quantity),
      merged: true,
    },
  };
}
