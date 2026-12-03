"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { createSpecimenLotAction } from "@/features/specimen-lots/actions";
import {
  EMPTY_CREATE_LOT_FORM_VALUES,
  type CreateLotFormField,
  type CreateLotFormState,
} from "@/features/specimen-lots/form";
import type { StorageUnitOption } from "@/features/specimen-lots/types";
import { ConditionField } from "@/components/specimens/ConditionField";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { StorageUnitSelect } from "@/components/locations/StorageUnitSelect";
import { UnsavedChangesGuard } from "@/components/ui/UnsavedChangesGuard";
import { RequiredMark } from "@/components/ui/RequiredMark";

type SpecimenLotCreationFormProps = {
  specimenId: string;
  storageUnits: StorageUnitOption[];
  /** The specimen's preservation type, for suggesting fitting storage. */
  preservationType?: string | null;
};

const inputClasses =
  "mt-1.5 w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-forest-700 focus:outline-none focus:ring-1 focus:ring-forest-700 disabled:cursor-not-allowed disabled:bg-zinc-100";

function FieldError({ field, errors }: { field: CreateLotFormField; errors?: string[] }) {
  if (!errors?.length) return null;

  return (
    <p id={`${field}-error`} className="mt-1 text-xs font-medium text-red-700">
      {errors[0]}
    </p>
  );
}

export function SpecimenLotCreationForm({
  specimenId,
  storageUnits,
  preservationType = null,
}: SpecimenLotCreationFormProps) {
  const action = createSpecimenLotAction.bind(null, specimenId);
  const [state, formAction, pending] = useActionState<CreateLotFormState, FormData>(
    action,
    { values: EMPTY_CREATE_LOT_FORM_VALUES },
  );
  const formRef = useRef<HTMLFormElement>(null);
  const hasStorageUnits = storageUnits.length > 0;

  return (
    <form ref={formRef} action={formAction} className="space-y-6">
      <UnsavedChangesGuard formRef={formRef} pending={pending} />
      <div className="rounded-xl border border-black/10 bg-white p-5 sm:p-6">
        <div className="mb-5 border-b border-black/5 pb-4">
          <h2 className="text-base font-semibold text-zinc-900">
            Initial lot details
          </h2>
          <p className="mt-1 text-sm leading-6 text-zinc-600">
            A lot represents specimens sharing one storage location and condition. Its
            initial quantity is recorded in transaction and audit history.
          </p>
        </div>

        {!hasStorageUnits && (
          <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <p className="font-semibold">No assignable storage location is available.</p>
            <p className="mt-1">
              Create or update an active storage unit that is allowed to hold specimens
              before adding this lot.
            </p>
            <Link href="/storage" className="mt-2 inline-flex font-semibold text-forest-800 hover:underline">
              Open storage locations
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="storageUnitId" className="block text-xs font-medium text-zinc-700">
              Storage location <RequiredMark />
            </label>
            <StorageUnitSelect
              key={state.values.storageUnitId}
              id="storageUnitId"
              name="storageUnitId"
              required
              disabled={!hasStorageUnits}
              options={storageUnits}
              defaultValue={state.values.storageUnitId}
              preservationType={preservationType}
              placeholder="Select an active storage location"
              invalid={Boolean(state.errors?.storageUnitId?.length)}
              describedBy={state.errors?.storageUnitId?.length ? "storageUnitId-error" : undefined}
              className={inputClasses}
            />
            <FieldError field="storageUnitId" errors={state.errors?.storageUnitId} />
          </div>

          <div>
            <label htmlFor="conditionClass" className="block text-xs font-medium text-zinc-700">
              Condition classification <RequiredMark />
            </label>
            <ConditionField
              key={state.values.conditionClass}
              id="conditionClass"
              name="conditionClass"
              required
              defaultValue={state.values.conditionClass}
              emptyLabel="Select a condition"
              invalid={Boolean(state.errors?.conditionClass?.length)}
              describedBy={
                state.errors?.conditionClass?.length ? "conditionClass-error" : undefined
              }
              className={inputClasses}
            />
            <p className="mt-1 text-xs text-zinc-500">
              Choose Other if none of these fits.
            </p>
            <FieldError field="conditionClass" errors={state.errors?.conditionClass} />
          </div>

          <div>
            <label htmlFor="quantity" className="block text-xs font-medium text-zinc-700">
              Initial quantity <RequiredMark />
            </label>
            <input
              id="quantity"
              name="quantity"
              type="number"
              inputMode="numeric"
              min={1}
              max={2147483647}
              step={1}
              required
              defaultValue={state.values.quantity}
              aria-invalid={Boolean(state.errors?.quantity?.length)}
              aria-describedby={state.errors?.quantity?.length ? "quantity-error" : undefined}
              className={inputClasses}
            />
            <FieldError field="quantity" errors={state.errors?.quantity} />
          </div>

          <div>
            <label htmlFor="storageNotes" className="block text-xs font-medium text-zinc-700">
              Storage notes
            </label>
            <textarea
              id="storageNotes"
              name="storageNotes"
              rows={4}
              defaultValue={state.values.storageNotes}
              placeholder="Optional placement or handling notes"
              aria-invalid={Boolean(state.errors?.storageNotes?.length)}
              aria-describedby={
                state.errors?.storageNotes?.length ? "storageNotes-error" : undefined
              }
              className={inputClasses}
            />
            <FieldError field="storageNotes" errors={state.errors?.storageNotes} />
          </div>

          <div>
            <label htmlFor="reason" className="block text-xs font-medium text-zinc-700">
              Initial quantity reason
            </label>
            <textarea
              id="reason"
              name="reason"
              rows={4}
              defaultValue={state.values.reason}
              placeholder="Optional context for the initial addition"
              aria-invalid={Boolean(state.errors?.reason?.length)}
              aria-describedby={state.errors?.reason?.length ? "reason-error" : undefined}
              className={inputClasses}
            />
            <FieldError field="reason" errors={state.errors?.reason} />
          </div>
        </div>
      </div>

      {state.message && (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {state.message}
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-3">
        <Link
          href={`/specimens/${specimenId}`}
          className="rounded-lg border border-zinc-400 px-4 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-100"
        >
          Cancel
        </Link>
        <ConfirmButton
          label="Create specimen lot"
          question="Create this specimen lot?"
          detail="The lot and its starting quantity are recorded in the lot history."
          confirmLabel="Create lot"
          pending={pending}
          pendingLabel="Creating specimen lot…"
          disabled={!hasStorageUnits}
          className="rounded-lg bg-forest-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-800 disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>
    </form>
  );
}
