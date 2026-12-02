"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import {
  createProvenanceAction,
  updateProvenanceAction,
} from "@/features/specimens/provenance-actions";
import {
  type ProvenanceFormField,
  type ProvenanceFormMode,
  type ProvenanceFormState,
  type ProvenanceFormValues,
} from "@/features/specimens/provenance-form";
import { museumToday } from "@/lib/museum-date";
import {
  PRESERVATION_TYPE_OPTIONS,
  preservationMethodSuggestions,
} from "@/features/specimens/field-options";
import { OptionField } from "./OptionField";
import { ProvenanceSuggestions } from "./ProvenanceSuggestions";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { UnsavedChangesGuard } from "@/components/ui/UnsavedChangesGuard";
import { RequiredMark } from "@/components/ui/RequiredMark";

type SpecimenProvenanceFormProps = {
  specimenId: string;
  mode: ProvenanceFormMode;
  initialValues: ProvenanceFormValues;
};

const textFields: Array<{
  name: Exclude<ProvenanceFormField, "collectionDate">;
  label: string;
  placeholder: string;
}> = [
  {
    name: "collector",
    label: "Collector",
    placeholder: "Enter the recorded collector",
  },
  { name: "donor", label: "Donor", placeholder: "Enter the recorded donor" },
  {
    name: "collectionLocation",
    label: "Collection location",
    placeholder: "Enter the recorded collection location",
  },
  {
    name: "preservationType",
    label: "Preservation type",
    placeholder: "Enter the curator-confirmed preservation type",
  },
  {
    name: "preservationMethod",
    label: "Preservation method",
    placeholder: "Enter the curator-confirmed preservation method",
  },
];

const inputClasses =
  "mt-1.5 w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-forest-700 focus:outline-none focus:ring-1 focus:ring-forest-700";

function FieldError({ field, errors }: { field: ProvenanceFormField; errors?: string[] }) {
  if (!errors?.length) return null;

  return (
    <p id={`${field}-error`} className="mt-1 text-xs font-medium text-red-700">
      {errors[0]}
    </p>
  );
}

export function SpecimenProvenanceForm({
  specimenId,
  mode,
  initialValues,
}: SpecimenProvenanceFormProps) {
  const action: (state: ProvenanceFormState, formData: FormData) => Promise<ProvenanceFormState> =
    mode === "create"
      ? createProvenanceAction.bind(null, specimenId)
      : updateProvenanceAction.bind(null, specimenId);
  const [state, formAction, pending] = useActionState(action, {
    values: initialValues,
  });
  const formRef = useRef<HTMLFormElement>(null);
  // Narrows the method suggestions to the chosen preservation type.
  const [preservationType, setPreservationType] = useState(state.values.preservationType);

  return (
    <form ref={formRef} action={formAction} className="space-y-6">
      <UnsavedChangesGuard formRef={formRef} pending={pending} />
      <div className="rounded-xl border border-black/10 bg-white p-5 sm:p-6">
        <div className="mb-5 border-b border-black/5 pb-4">
          <h2 className="text-base font-semibold text-zinc-900">
            Provenance and preservation
          </h2>
          <p className="mt-1 text-sm text-zinc-600">
            Record only confirmed museum information. Preservation values remain curator-managed
            rather than being restricted to an unapproved fixed list.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {textFields.slice(0, 2).map((field) => {
            const errors = state.errors?.[field.name];
            return (
              <div key={field.name}>
                <label htmlFor={field.name} className="block text-xs font-medium text-zinc-700">
                  {field.label}
                </label>
                <input
                  id={field.name}
                  name={field.name}
                  type="text"
                  maxLength={255}
                  defaultValue={state.values[field.name]}
                  placeholder={field.placeholder}
                  list={`${field.name}-suggestions`}
                  aria-invalid={Boolean(errors?.length)}
                  aria-describedby={errors?.length ? `${field.name}-error` : undefined}
                  className={inputClasses}
                />
                {(field.name === "collector" || field.name === "donor") && (
                  <ProvenanceSuggestions inputId={field.name} listId={`${field.name}-suggestions`} field={field.name} />
                )}
                <FieldError field={field.name} errors={errors} />
              </div>
            );
          })}

          <div>
            <label htmlFor="collectionDate" className="block text-xs font-medium text-zinc-700">
              Collection date
              <RequiredMark srText="needed to catalog" />
            </label>
            <input
              id="collectionDate"
              name="collectionDate"
              type="date"
              max={museumToday()}
              defaultValue={state.values.collectionDate}
              aria-invalid={Boolean(state.errors?.collectionDate?.length)}
              aria-describedby={
                state.errors?.collectionDate?.length ? "collectionDate-error" : undefined
              }
              className={inputClasses}
            />
            <FieldError field="collectionDate" errors={state.errors?.collectionDate} />
          </div>

          {textFields.slice(2).map((field) => {
            const errors = state.errors?.[field.name];
            if (field.name === "preservationType") {
              return (
                <div key={field.name}>
                  <label htmlFor={field.name} className="block text-xs font-medium text-zinc-700">
                    {field.label}
                    <RequiredMark srText="needed to catalog" />
                  </label>
                  <OptionField
                    id={field.name}
                    name={field.name}
                    list={PRESERVATION_TYPE_OPTIONS}
                    label="preservation type"
                    maxLength={255}
                    defaultValue={state.values[field.name]}
                    invalid={Boolean(errors?.length)}
                    describedBy={errors?.length ? `${field.name}-error` : undefined}
                    className={inputClasses}
                    onValueChange={setPreservationType}
                  />
                  <FieldError field={field.name} errors={errors} />
                </div>
              );
            }
            const methodField = field.name === "preservationMethod";
            return (
              <div key={field.name}>
                <label htmlFor={field.name} className="block text-xs font-medium text-zinc-700">
                  {field.label}
                  {methodField && <RequiredMark srText="needed to catalog" />}
                </label>
                <input
                  id={field.name}
                  name={field.name}
                  type="text"
                  maxLength={255}
                  defaultValue={state.values[field.name]}
                  placeholder={methodField ? "Pick a suggestion or type the method" : field.placeholder}
                  list={
                    methodField
                      ? "preservation-method-suggestions"
                      : field.name === "collectionLocation"
                        ? "collectionLocation-suggestions"
                        : undefined
                  }
                  aria-invalid={Boolean(errors?.length)}
                  aria-describedby={errors?.length ? `${field.name}-error` : undefined}
                  className={inputClasses}
                />
                {field.name === "collectionLocation" && (
                  <ProvenanceSuggestions
                    inputId="collectionLocation"
                    listId="collectionLocation-suggestions"
                    field="collectionLocation"
                  />
                )}
                {methodField && (
                  <datalist id="preservation-method-suggestions">
                    {preservationMethodSuggestions(preservationType).map((method) => (
                      <option key={method} value={method} />
                    ))}
                  </datalist>
                )}
                <FieldError field={field.name} errors={errors} />
              </div>
            );
          })}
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
          label={mode === "create" ? "Create provenance record" : "Save provenance changes"}
          question={mode === "create" ? "Create this provenance record?" : "Save these provenance changes?"}
          confirmLabel={mode === "create" ? "Create record" : "Save changes"}
          pending={pending}
          pendingLabel="Saving provenance…"
          className="rounded-lg bg-forest-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-800 disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>
    </form>
  );
}
