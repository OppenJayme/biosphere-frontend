"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { CloseIcon, MoveIcon } from "@/components/icons";
import { RequiredMark } from "@/components/ui/RequiredMark";
import type { LotSnapshot } from "@/features/specimen-lots/actions";
import { submitStorageTransfer } from "@/features/specimen-lots/storage-transfer";
import {
  emptyMoveLotValues,
  type StorageTransferFormState,
} from "@/features/specimen-lots/operations";
import { storagePath } from "@/features/storage-locations/hierarchy";
import type {
  StorageInventoryItem,
  StorageUnit,
} from "@/features/storage-locations/types";

const fieldClass =
  "mt-1 w-full rounded-lg border border-black/15 bg-white px-3 py-2.5 text-sm focus:border-forest-700 focus:outline-none focus:ring-1 focus:ring-forest-700 disabled:bg-zinc-50";

/** A single-purpose transfer dialog; inventory commands still belong to the lot API. */
export function StorageLotTransferDialog({
  item,
  unit,
  units,
  occupancy = null,
}: {
  item: StorageInventoryItem;
  unit: StorageUnit;
  units: StorageUnit[];
  /** Specimens held per unit, shown beside each destination; null when unknown. */
  occupancy?: ReadonlyMap<string, number> | null;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const [working, setWorking] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const changed = useRef(false);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else if (dialog.current?.open) {
      dialog.current.close();
      trigger.current?.focus();
    }
  }, [open]);
  function close() {
    if (dialog.current?.querySelector('form[aria-busy="true"]')) return;
    setOpen(false);
    if (changed.current) {
      changed.current = false;
      setRevision((value) => value + 1);
      startRefresh(() => router.refresh());
    }
  }
  return (
    <>
      <button
        ref={trigger}
        type="button"
        disabled={refreshing}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-forest-700/25 bg-white px-3 py-2 font-semibold text-forest-800 hover:bg-forest-50 disabled:opacity-50"
      >
        <MoveIcon className="h-3.5 w-3.5" />
        {refreshing ? "Refreshing…" : "Transfer lot"}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault();
          if (event.target === event.currentTarget) close();
        }}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const controls = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
              'button, a[href], input:not([type="hidden"]), select, textarea',
            ),
          ).filter(
            (element) =>
              !element.matches(":disabled") &&
              element.getAttribute("aria-disabled") !== "true" &&
              element.getClientRects().length > 0,
          );
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-black/10 bg-white p-0 text-left text-zinc-900 shadow-xl backdrop:bg-forest-900/50 backdrop:backdrop-blur-sm"
      >
        <div className="max-h-[85dvh] overflow-y-auto p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id={titleId}
                className="font-serif text-xl font-semibold text-forest-900"
              >
                Transfer specimens
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                Move all or part of this lot without leaving Storage.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close transfer"
              disabled={working}
              onClick={close}
              className="rounded-full p-2 text-zinc-500 hover:bg-sage-50 disabled:opacity-40"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
          <TransferForm
            key={revision}
            item={item}
            unit={unit}
            units={units}
            occupancy={occupancy}
            close={close}
            onPending={setWorking}
            onOutcome={() => {
              changed.current = true;
            }}
          />
        </div>
      </dialog>
    </>
  );
}

function TransferForm({
  item,
  unit,
  units,
  occupancy,
  close,
  onPending,
  onOutcome,
}: {
  item: StorageInventoryItem;
  unit: StorageUnit;
  units: StorageUnit[];
  occupancy: ReadonlyMap<string, number> | null;
  close: () => void;
  onPending: (pending: boolean) => void;
  onOutcome: () => void;
}) {
  const id = useId();
  const snapshot: LotSnapshot = {
    specimenId: item.specimen.id,
    lotId: item.lot.id,
    quantity: item.lot.quantity,
    storageUnitId: unit.id,
    conditionClass: item.lot.conditionClass,
    storageNotes: null,
  };
  const [state, action, pending] = useActionState<
    StorageTransferFormState,
    FormData
  >(submitStorageTransfer.bind(null, snapshot), {
    values: emptyMoveLotValues(item.lot.quantity),
  });
  const [targetId, setTargetId] = useState("");
  const [quantity, setQuantity] = useState(String(item.lot.quantity));
  const [query, setQuery] = useState("");
  const sourcePath = useMemo(
    () =>
      storagePath(units, unit.id)
        .map((part) => part.label)
        .join(" / "),
    [units, unit.id],
  );
  const options = useMemo(
    () =>
      units
        .filter(
          (candidate) =>
            candidate.id !== unit.id &&
            candidate.holdsSpecimens &&
            !candidate.archivedAt,
        )
        .map((destination) => ({
          destination,
          path: storagePath(units, destination.id),
        }))
        .filter(({ path }) => path.every((part) => !part.archivedAt))
        .map(({ destination, path }) => ({
          id: destination.id,
          path: path.map((part) => part.label).join(" / "),
          type: destination.storageType,
          held: occupancy ? (occupancy.get(destination.id) ?? 0) : null,
        }))
        .sort((a, b) => a.path.localeCompare(b.path)),
    [units, unit.id, occupancy],
  );
  const selected = options.find((option) => option.id === targetId);
  const filtered = options.filter(
    (option) =>
      option.id === targetId ||
      option.path.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const amount = Number(quantity);
  const valid =
    Number.isInteger(amount) &&
    amount >= 1 &&
    amount <= item.lot.quantity &&
    Boolean(selected);
  const blocked =
    pending || Boolean(state.success) || Boolean(state.requiresReview);
  useEffect(() => {
    if (state.success || state.requiresReview) onOutcome();
  }, [state, onOutcome]);
  useEffect(() => {
    onPending(pending);
  }, [pending, onPending]);
  function error(field: "targetStorageUnitId" | "quantity" | "reason") {
    return state.errors?.[field]?.[0] ? (
      <p id={`${id}-${field}-error`} className="mt-1 text-xs text-red-700">
        {state.errors[field]?.[0]}
      </p>
    ) : null;
  }
  return (
    <form action={action} aria-busy={pending} className="mt-5 space-y-4">
      <div className="rounded-xl border border-black/10 bg-sage-50 p-4">
        <p className="font-semibold text-forest-900">
          {item.specimen.commonName ??
            item.specimen.scientificName ??
            "Unnamed specimen"}
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          {item.specimen.accessionNumber ?? "No accession number"} ·{" "}
          {item.lot.conditionClass}
        </p>
        <p className="mt-3 text-xs text-zinc-500">From</p>
        <p className="mt-1 break-words text-sm font-medium">{sourcePath}</p>
        <p className="mt-2 text-sm">
          <strong className="tabular-nums">
            {item.lot.quantity.toLocaleString()}
          </strong>{" "}
          available in this lot
        </p>
      </div>
      {state.success ? (
        <div
          role="status"
          className="rounded-xl border border-forest-700/25 bg-forest-50 p-4 text-sm text-forest-900"
        >
          <p className="font-semibold">Transfer completed</p>
          <p className="mt-1">
            {state.success.quantity} transferred to{" "}
            {selected?.path ?? "the selected unit"}. {state.success.remaining}{" "}
            remain in the source lot.
          </p>
          {state.success.merged && (
            <p className="mt-2">
              Combined with an existing lot of the same specimen and condition.
            </p>
          )}
          <p className="mt-2">
            The specimen total is unchanged. The transfer is recorded in lot
            history.
          </p>
        </div>
      ) : (
        <>
          <p className="text-xs text-zinc-500">
            Fields marked <span aria-hidden="true" className="text-red-600">*</span> are required.
            {" "}Cancel keeps your entries while you stay on this page.
          </p>
          <fieldset
            disabled={blocked}
            className="space-y-4 disabled:opacity-70"
          >
            {options.length > 5 && (
              <div>
                <label
                  htmlFor={`${id}-search`}
                  className="text-xs font-medium text-zinc-600"
                >
                  Find a destination
                </label>
                <input
                  id={`${id}-search`}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search room, cabinet or drawer"
                  className={fieldClass}
                />
              </div>
            )}
            <div>
              <label
                htmlFor={`${id}-destination`}
                className="text-sm font-semibold"
              >
                To storage unit
                <RequiredMark />
              </label>
              <select
                id={`${id}-destination`}
                name="targetStorageUnitId"
                required
                value={targetId}
                onChange={(event) => setTargetId(event.target.value)}
                aria-invalid={Boolean(state.errors?.targetStorageUnitId)}
                aria-describedby={`${id}-destination-hint${state.errors?.targetStorageUnitId ? ` ${id}-targetStorageUnitId-error` : ""}`}
                className={fieldClass}
              >
                <option value="">Choose a destination</option>
                {filtered.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.path} · {option.type}
                    {option.held != null && ` · ${option.held === 0 ? "empty" : `holds ${option.held}`}`}
                  </option>
                ))}
              </select>
              <p
                id={`${id}-destination-hint`}
                className="mt-1 text-xs text-zinc-500"
              >
                Only active units that accept specimen lots are listed. Check
                preservation needs and physical fit before moving.
              </p>
              {error("targetStorageUnitId")}
              {selected && (
                <p className="mt-2 break-words text-xs text-forest-800 sm:hidden">
                  Selected: {selected.path}
                </p>
              )}
              {!options.length && (
                <p className="mt-2 text-sm text-amber-800">
                  No other active unit accepts specimen lots. Configure a
                  destination before transferring.
                </p>
              )}
              {options.length > 0 && !filtered.length && (
                <p className="mt-1 text-xs text-amber-800">
                  No destinations match your search.
                </p>
              )}
            </div>
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`${id}-quantity`}
                  className="text-sm font-semibold"
                >
                  Quantity to transfer
                  <RequiredMark />
                </label>
                <button
                  type="button"
                  onClick={() => setQuantity(String(item.lot.quantity))}
                  className="text-xs font-semibold text-forest-800 hover:underline"
                >
                  Use all {item.lot.quantity}
                </button>
              </div>
              <input
                id={`${id}-quantity`}
                name="quantity"
                type="number"
                inputMode="numeric"
                min={1}
                max={item.lot.quantity}
                step={1}
                required
                value={quantity}
                data-empty={!quantity.trim()}
                onChange={(event) => setQuantity(event.target.value)}
                aria-invalid={Boolean(state.errors?.quantity)}
                aria-describedby={
                  state.errors?.quantity ? `${id}-quantity-error` : undefined
                }
                className={fieldClass}
              />
              {error("quantity")}
            </div>
            <div>
              <label
                htmlFor={`${id}-reason`}
                className="text-xs font-medium text-zinc-600"
              >
                Reason <span className="font-normal">(optional)</span>
              </label>
              <textarea
                id={`${id}-reason`}
                name="reason"
                rows={2}
                defaultValue={state.values.reason}
                placeholder="e.g. moving to a better storage arrangement"
                className={fieldClass}
              />
              {error("reason")}
            </div>
          </fieldset>
          {valid && (
            <p
              className="rounded-lg border border-black/10 px-3 py-2 text-sm text-zinc-600"
              aria-live="polite"
            >
              <strong>{amount}</strong> will move;{" "}
              <strong>{item.lot.quantity - amount}</strong> will remain here.
              The specimen total stays the same.
            </p>
          )}
          {state.message && (
            <p
              role="alert"
              className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"
            >
              {state.message}
            </p>
          )}
          {pending && (
            <p role="status" className="text-sm text-forest-800">
              Transferring specimens. Please keep this dialog open.
            </p>
          )}
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/10 pt-4">
        <Link
          href={`/specimens/${item.specimen.id}/lots/${item.lot.id}`}
          className={`text-xs text-zinc-500 underline ${pending ? "pointer-events-none" : ""}`}
          aria-disabled={pending}
          tabIndex={pending ? -1 : undefined}
        >
          Lot details and history
        </Link>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={close}
            className="rounded-lg border border-black/15 px-4 py-2 text-sm font-medium hover:bg-sage-50 disabled:opacity-50"
          >
            {state.success
              ? "Done"
              : state.requiresReview
                ? "Close and refresh"
                : "Cancel"}
          </button>
          {!state.success && !state.requiresReview && (
            <button
              type="submit"
              disabled={blocked || !valid}
              className="rounded-lg bg-forest-700 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "Transferring…" : "Confirm transfer"}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
