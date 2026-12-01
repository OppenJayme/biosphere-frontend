/**
 * The accession number field of the specimen forms. A blank required field looked like something
 * was still missing (panel feedback, 2026-12-01), so a blank field always offers a way to fill it:
 * - When the backend would assign a number on save (a new record, or a draft without one):
 *   "Assign automatically" fills in the next generated number (USC-BM-YYYY-NNNN). It is a preview,
 *   not a reservation: if another record takes it first, saving reports the number as taken and
 *   the button can be used again. If the number can't be fetched, the field stays blank and shows
 *   that the backend assigns one on save, which it always does for a blank field.
 * - When the record already has a number and it was cleared (it can be corrected but not
 *   cleared): "Restore <number>", which puts the record's own number back.
 */

"use client";

import { useRef, useState, useTransition, type InputHTMLAttributes } from "react";
import { previewNextAccessionNumberAction } from "@/features/specimens/actions";

type AccessionNumberInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "defaultValue" | "type" | "name"> & {
  defaultValue: string;
  /** The backend assigns the next number on save when this is left blank. */
  canAssign: boolean;
  /** The number the record already has, offered back if the field is cleared. */
  savedNumber?: string;
};

export function AccessionNumberInput({
  defaultValue,
  canAssign,
  savedNumber = "",
  className,
  ...input
}: AccessionNumberInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [blank, setBlank] = useState(!defaultValue.trim());
  // Set only when the next number could not be fetched: the field then stays blank on purpose.
  const [assignedOnSave, setAssignedOnSave] = useState(false);
  const [fetching, startFetching] = useTransition();
  const restorable = savedNumber.trim();

  /** Puts a value in the uncontrolled input the way typing would, so the form sees it. */
  function fill(value: string) {
    const field = inputRef.current;
    if (!field) return;
    field.value = value;
    // Lets the form's checklist, the tint and the unsaved-changes check see the new value.
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function assignAutomatically() {
    startFetching(async () => {
      const next = await previewNextAccessionNumberAction();
      if (next) {
        fill(next);
      } else {
        setAssignedOnSave(true);
      }
    });
  }

  function typeInstead() {
    setAssignedOnSave(false);
    // The same input stays mounted (hidden meanwhile), so focus it once it is shown again.
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }

  function restore() {
    fill(restorable);
    inputRef.current?.focus();
  }

  return (
    <>
      <input
        {...input}
        ref={inputRef}
        name="accessionNumber"
        type="text"
        defaultValue={defaultValue}
        // Kept in the form while hidden: its blank value is what asks the backend for a number.
        hidden={assignedOnSave}
        onInput={(event) => {
          setBlank(!event.currentTarget.value.trim());
          input.onInput?.(event);
        }}
        className={className}
      />
      {assignedOnSave && (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-forest-100 bg-forest-50 px-3 py-2.5 text-sm text-forest-900">
          <span>
            The next number couldn&apos;t be looked up right now. It is assigned automatically when you save.
          </span>
          <button
            type="button"
            onClick={typeInstead}
            className="text-xs font-semibold text-forest-800 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-forest-700"
          >
            Enter a number instead
          </button>
        </div>
      )}
      {blank && !assignedOnSave && (canAssign || restorable) && (
        <button
          type="button"
          disabled={fetching}
          onClick={canAssign ? assignAutomatically : restore}
          className="mt-1.5 rounded-lg border border-forest-700 bg-white px-3 py-1.5 text-xs font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700 disabled:cursor-wait disabled:opacity-60"
        >
          {canAssign ? (fetching ? "Finding the next number…" : "Assign automatically") : `Restore ${restorable}`}
        </button>
      )}
    </>
  );
}
