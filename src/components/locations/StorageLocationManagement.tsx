/**
 * Curator forms for storage-unit creation, metadata updates, moves, and archival. The Locations
 * tab opens each one in a dialog from Quick Actions; the empty state shows the create form inline.
 */

"use client";

import { useActionState, useId, useState } from "react";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import {
  archiveStorageLocationAction,
  createStorageLocationAction,
  moveStorageLocationAction,
  updateStorageLocationAction,
} from "@/features/storage-locations/actions";
import {
  STORAGE_ARRANGEMENT_TIERS,
  STORAGE_TYPE_SUGGESTIONS,
  storageArrangementAllowed,
  storageParentChoices,
  storageUnitTypeChoices,
  storageUnitTypeTier,
} from "@/features/storage-locations/arrangement";
import { storageDescendantIds, storagePath } from "@/features/storage-locations/hierarchy";
import type {
  StorageLocationCommandState,
  StorageLocationFormState,
  StorageLocationFormValues,
  StorageLocationMoveState,
} from "@/features/storage-locations/management";
import type { StorageUnit } from "@/features/storage-locations/types";
import { RequiredMark } from "@/components/ui/RequiredMark";

const inputClasses =
  "w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-forest-700 focus:outline-none focus:ring-1 focus:ring-forest-700 disabled:cursor-not-allowed disabled:bg-zinc-100";

function emptyValues(parentId = ""): StorageLocationFormValues {
  return {
    label: "",
    unitType: "",
    storageType: "",
    size: "",
    parentId,
    holdsSpecimens: false,
    capacity: "",
  };
}

function valuesFromUnit(unit: StorageUnit): StorageLocationFormValues {
  return {
    label: unit.label,
    unitType: unit.unitType,
    storageType: unit.storageType,
    size: unit.size ?? "",
    parentId: unit.parentId ?? "",
    holdsSpecimens: unit.holdsSpecimens,
    capacity: unit.capacity === null ? "" : String(unit.capacity),
  };
}

function FormMessage({ message }: { message?: string }) {
  return message ? <p role="alert" className="mt-3 text-xs font-medium text-red-700">{message}</p> : null;
}

function StorageHierarchyGuide({ selectedType }: { selectedType: string }) {
  const selectedTier = storageUnitTypeTier(selectedType);
  return (
    <div className="rounded-lg border border-forest-700/15 bg-sage-50 p-3 text-xs sm:col-span-2">
      <p className="font-semibold text-forest-800">Storage hierarchy · broadest to smallest</p>
      <ol className="mt-2 flex flex-wrap gap-1.5" aria-label="Storage type levels">
        {STORAGE_ARRANGEMENT_TIERS.map((tier, index) => (
          <li key={tier.name} className={`rounded-md border px-2 py-1 ${index === selectedTier ? "border-forest-700 bg-forest-700 text-white" : "border-black/10 bg-white text-zinc-600"}`}>
            <span className="mr-1 font-semibold">{index + 1}.</span>{tier.name}
            {index === selectedTier && <span className="sr-only"> — selected type</span>}
          </li>
        ))}
      </ol>
      <p className="mt-2 text-zinc-600">Example: Room → Cabinet → Drawer → Box → Vial. You can skip levels; containers can nest inside containers. These levels describe unit types, not physical size.</p>
      <details className="mt-2 text-zinc-600">
        <summary className="cursor-pointer font-medium text-forest-800">See the unit types in each level</summary>
        <dl className="mt-2 space-y-1.5">
          {STORAGE_ARRANGEMENT_TIERS.map((tier, index) => (
            <div key={tier.name}>
              <dt className="font-semibold">{index + 1}. {tier.name}</dt>
              <dd>{tier.types.map((type) => type.charAt(0) + type.slice(1).toLowerCase().replace(/_/g, " ")).join(", ")}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}

function StorageFields({
  values,
  parents,
  includeParent,
  fixedParent = false,
}: {
  values: StorageLocationFormValues;
  parents: StorageUnit[];
  includeParent: boolean;
  fixedParent?: boolean;
}) {
  const storageTypeListId = useId();
  const unitTypeId = useId();
  const parentSelectId = useId();
  const [parentId, setParentId] = useState(values.parentId);
  const [unitType, setUnitType] = useState(values.unitType);
  const parent = parents.find((candidate) => candidate.id === parentId);
  const choices = storageUnitTypeChoices(parent?.unitType, values.unitType);
  const selectedType = choices.some((choice) => choice.value === unitType) ? unitType : "";
  const parentChoices = storageParentChoices(parents, selectedType, parentId);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Storage unit label" name="label" defaultValue={values.label} placeholder="e.g. Cabinet A" required />
      <div className="text-xs font-medium text-zinc-700">
        <label htmlFor={unitTypeId}>Unit type</label>
        <select id={unitTypeId} name="unitType" value={selectedType} onChange={(event) => setUnitType(event.target.value)} aria-describedby={`${unitTypeId}-hint`} required className={`${inputClasses} mt-1`}>
          <option value="" disabled>{choices.length ? "Choose a unit type" : "No allowed child types"}</option>
          {STORAGE_ARRANGEMENT_TIERS.map((tier, index) => {
            const group = choices.filter((choice) => storageUnitTypeTier(choice.value) === index);
            return group.length > 0 && <optgroup key={tier.name} label={`Level ${index + 1} · ${tier.name}`}>
              {group.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
            </optgroup>;
          })}
          {choices.some((choice) => storageUnitTypeTier(choice.value) < 0) && <optgroup label="Existing custom type">
            {choices.filter((choice) => storageUnitTypeTier(choice.value) < 0).map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
          </optgroup>}
        </select>
        <p id={`${unitTypeId}-hint`} className="mt-1 font-normal text-zinc-500">{parent ? (choices.length ? `Only types allowed inside ${parent.label} are shown.` : "This type cannot contain standard storage units. Choose a different containing unit.") : "Choose the kind of space, furniture or container."}</p>
      </div>
      <StorageHierarchyGuide selectedType={selectedType} />
      <Field
        label="Storage type"
        name="storageType"
        defaultValue={values.storageType}
        placeholder="e.g. Dry storage"
        required
        list={storageTypeListId}
      />
      <datalist id={storageTypeListId}>
        {STORAGE_TYPE_SUGGESTIONS.map((type) => (
          <option key={type} value={type} />
        ))}
      </datalist>
      {includeParent && fixedParent && (
        <div className="rounded-lg bg-sage-50 p-3 text-sm sm:col-span-2">
          <input type="hidden" name="parentId" value={parentId} />
          <p className="text-xs text-zinc-500">Adding directly to</p>
          <p className="mt-1 break-words font-medium text-forest-800">{parent ? storagePath(parents, parent.id).map((part) => part.label).join(" / ") : "Selected storage unit unavailable"}</p>
        </div>
      )}
      {includeParent && !fixedParent && (
        <div className="text-xs font-medium text-zinc-700">
          <label htmlFor={parentSelectId}>Place this unit in</label>
          <select id={parentSelectId} name="parentId" value={parentId} onChange={(event) => {
            const nextId = event.target.value;
            const nextParent = parents.find((candidate) => candidate.id === nextId);
            setParentId(nextId);
            setUnitType((current) => storageArrangementAllowed(nextParent?.unitType, current) ? current : "");
          }} className={`${inputClasses} mt-1`}>
            <option value="">Top level — no containing unit</option>
            {parentChoices.map((parent) => (
              <option key={parent.id} value={parent.id}>
                {storagePath(parents, parent.id).map((unit) => unit.label).join(" / ")} — {parent.unitType}
              </option>
            ))}
          </select>
          <p className="mt-1 font-normal text-zinc-500">
            {selectedType
              ? `Only units that can hold a ${selectedType} unit type are shown.`
              : "Choose the existing unit that will directly contain the new one."}
          </p>
        </div>
      )}
      <label className="flex items-center gap-2 text-sm text-zinc-700 sm:col-span-2">
        <input
          type="checkbox"
          name="holdsSpecimens"
          defaultChecked={values.holdsSpecimens}
          className="h-4 w-4 rounded border-zinc-300 text-forest-700 focus:ring-forest-700"
        />
        Specimen lots can be placed directly in this unit
      </label>
    </div>
  );
}

function Field({
  label,
  name,
  defaultValue,
  placeholder,
  required = false,
  type = "text",
  min,
  list,
}: {
  label: string;
  name: string;
  defaultValue: string;
  placeholder?: string;
  required?: boolean;
  type?: "text" | "number";
  min?: string;
  list?: string;
}) {
  return (
    <label className="text-xs font-medium text-zinc-700">
      {label}
      {required && <RequiredMark />}
      <input
        name={name}
        type={type}
        min={min}
        list={list}
        step={type === "number" ? "1" : undefined}
        defaultValue={defaultValue}
        placeholder={placeholder}
        required={required}
        className={`${inputClasses} mt-1`}
      />
    </label>
  );
}

export function CreateStorageLocationForm({ units, parentId, fixedParent = false }: { units: StorageUnit[]; parentId: string; fixedParent?: boolean }) {
  const activeParents = units.filter((unit) => !unit.archivedAt);
  const [state, action, pending] = useActionState<StorageLocationFormState, FormData>(
    createStorageLocationAction,
    { values: emptyValues(parentId) },
  );

  return (
    <form action={action}>
      <p className="mb-3 text-xs text-zinc-500">
        Quantities are calculated from specimen lots. Check physical fit before placement.
      </p>
      <StorageFields key={JSON.stringify(state.values)} values={state.values} parents={activeParents} includeParent fixedParent={fixedParent} />
      <ConfirmButton
        label="Create storage unit"
        question="Create this storage unit?"
        confirmLabel="Create storage unit"
        pending={pending}
        pendingLabel="Creating location…"
        className="mt-4 rounded-lg bg-forest-700 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800 disabled:cursor-not-allowed disabled:opacity-60"
      />
      <FormMessage message={state.message} />
    </form>
  );
}

export function UpdateStorageLocationForm({ unit, units }: { unit: StorageUnit; units: StorageUnit[] }) {
  const action = updateStorageLocationAction.bind(null, unit.id);
  const [state, formAction, pending] = useActionState<StorageLocationFormState, FormData>(
    action,
    { values: valuesFromUnit(unit) },
  );

  return (
    <form action={formAction}>
      <input type="hidden" name="parentId" value={unit.parentId ?? ""} />
      <StorageFields key={JSON.stringify(state.values)} values={state.values} parents={units} includeParent={false} />
      <ConfirmButton
        label="Save changes"
        question="Save changes to this storage location?"
        confirmLabel="Save changes"
        pending={pending}
        pendingLabel="Saving location…"
        className="mt-4 rounded-lg bg-forest-700 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800 disabled:cursor-not-allowed disabled:opacity-60"
      />
      <FormMessage message={state.message} />
    </form>
  );
}

export function MoveStorageLocationForm({ unit, units }: { unit: StorageUnit; units: StorageUnit[] }) {
  const descendants = storageDescendantIds(units, unit.id);
  const paths = new Map(units.map((candidate) => [candidate.id, storagePath(units, candidate.id).map((part) => part.label).join(" / ")]));
  const parents = units.filter(
    (candidate) =>
      !candidate.archivedAt &&
      candidate.id !== unit.id &&
      candidate.id !== unit.parentId &&
      !descendants.has(candidate.id) &&
      storageArrangementAllowed(candidate.unitType, unit.unitType),
  );
  const action = moveStorageLocationAction.bind(null, unit.id);
  const [state, formAction, pending] = useActionState<StorageLocationMoveState, FormData>(
    action,
    { values: { newParentId: "", reason: "" } },
  );

  return (
    <form action={formAction}>
      <label className="text-xs font-medium text-zinc-700">
        Move this storage unit inside
        <select name="newParentId" defaultValue={state.values.newParentId} className={`${inputClasses} mt-1`}>
          <option value="">Top level (no parent)</option>
          {parents.map((parent) => (
            <option key={parent.id} value={parent.id}>
              {paths.get(parent.id)} — {parent.unitType}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-3 block text-xs font-medium text-zinc-700">
        Movement reason (optional)
        <textarea
          name="reason"
          defaultValue={state.values.reason}
          rows={3}
          className={`${inputClasses} mt-1 resize-y`}
        />
      </label>
      <ConfirmButton
        label="Move storage unit"
        question="Move this storage unit?"
        detail="This changes the hierarchy path for the unit and its contents. To transfer a specimen lot instead, open that lot from the contents list."
        confirmLabel="Move storage unit"
        pending={pending}
        pendingLabel="Moving location…"
        className="mt-4 rounded-lg border border-forest-700 bg-forest-700 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800 disabled:cursor-not-allowed disabled:opacity-60"
      />
      <FormMessage message={state.message} />
    </form>
  );
}

export function ArchiveStorageLocationForm({ unit }: { unit: StorageUnit }) {
  const action = archiveStorageLocationAction.bind(null, unit.id);
  const [state, formAction, pending] = useActionState<StorageLocationCommandState, FormData>(action, {});

  return (
    <div>
      <p className="text-sm text-zinc-600">
        Active children and specimen lots must be resolved first. There is currently no restore action.
      </p>
      <form action={formAction} className="mt-4">
        <ConfirmButton
          label="Archive location"
          confirmLabel="Yes, archive"
          question={`Archive ${unit.label}?`}
          detail="History is preserved, but this cannot currently be undone."
          tone="danger"
          pending={pending}
          pendingLabel="Archiving location…"
          className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
        />
      </form>
      <FormMessage message={state.message} />
    </div>
  );
}

/** The create form on its own, for the empty state when there is no location to select yet. */
export function StorageLocationManagement({ units }: { units: StorageUnit[] }) {
  return (
    <section className="rounded-xl border border-black/10 bg-white p-5" aria-labelledby="storage-management-heading">
      <h2 id="storage-management-heading" className="text-sm font-semibold text-zinc-900">
        Add storage unit
      </h2>
      <p className="mb-4 mt-0.5 text-xs text-zinc-500">Every change is recorded in the audit log.</p>
      <CreateStorageLocationForm units={units} parentId="" />
    </section>
  );
}
