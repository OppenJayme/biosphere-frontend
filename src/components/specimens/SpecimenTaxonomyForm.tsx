"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import {
  createTaxonomyAction,
  updateTaxonomyAction,
} from "@/features/specimens/taxonomy-actions";
import {
  type TaxonomyFormField,
  type TaxonomyFormMode,
  type TaxonomyFormState,
  type TaxonomyFormValues,
} from "@/features/specimens/taxonomy-form";
import {
  CONSERVATION_STATUS_OPTIONS,
  ECOLOGICAL_ROLE_OPTIONS,
  KINGDOM_OPTIONS,
  classSuggestions,
  phylumSuggestions,
  type FieldOptionList,
} from "@/features/specimens/field-options";
import { OptionField } from "./OptionField";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { UnsavedChangesGuard } from "@/components/ui/UnsavedChangesGuard";
import { RequiredMark } from "@/components/ui/RequiredMark";

type SpecimenTaxonomyFormProps = {
  specimenId: string;
  mode: TaxonomyFormMode;
  initialValues: TaxonomyFormValues;
};

const fields: Array<{
  name: TaxonomyFormField;
  label: string;
  maxLength: number;
  placeholder: string;
  wide?: boolean;
  /** Picked from a list instead of typed (field-options.ts). */
  options?: FieldOptionList;
}> = [
  {
    name: "kingdom",
    label: "Kingdom",
    maxLength: 100,
    placeholder: "e.g. Animalia",
    options: KINGDOM_OPTIONS,
  },
  { name: "phylum", label: "Phylum", maxLength: 100, placeholder: "e.g. Chordata" },
  { name: "class", label: "Class", maxLength: 100, placeholder: "e.g. Aves" },
  { name: "orderName", label: "Order", maxLength: 100, placeholder: "e.g. Accipitriformes" },
  { name: "family", label: "Family", maxLength: 100, placeholder: "e.g. Accipitridae" },
  { name: "genus", label: "Genus", maxLength: 100, placeholder: "e.g. Pithecophaga" },
  { name: "species", label: "Species", maxLength: 100, placeholder: "e.g. jefferyi" },
  {
    name: "ecologicalRole",
    label: "Ecological role",
    maxLength: 100,
    placeholder: "e.g. Apex predator",
    options: ECOLOGICAL_ROLE_OPTIONS,
  },
  {
    name: "conservationStatus",
    label: "Conservation status",
    maxLength: 100,
    placeholder: "Enter curator-confirmed status",
    options: CONSERVATION_STATUS_OPTIONS,
  },
  {
    name: "habitat",
    label: "Habitat",
    maxLength: 250,
    placeholder: "Enter the recorded habitat",
    wide: true,
  },
];

const inputClasses =
  "mt-1.5 w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-forest-700 focus:outline-none focus:ring-1 focus:ring-forest-700";

export function SpecimenTaxonomyForm({
  specimenId,
  mode,
  initialValues,
}: SpecimenTaxonomyFormProps) {
  const action: (
    state: TaxonomyFormState,
    formData: FormData,
  ) => Promise<TaxonomyFormState> =
    mode === "create"
      ? createTaxonomyAction.bind(null, specimenId)
      : updateTaxonomyAction.bind(null, specimenId);
  const [state, formAction, pending] = useActionState(action, { values: initialValues });
  const formRef = useRef<HTMLFormElement>(null);
  // Phylum suggestions follow the kingdom, and class suggestions follow the phylum. Both stay
  // typed fields, so any value can still be entered.
  const [kingdom, setKingdom] = useState(initialValues.kingdom);
  const [phylum, setPhylum] = useState(initialValues.phylum);
  const suggestions: Partial<Record<TaxonomyFormField, readonly string[]>> = {
    phylum: phylumSuggestions(kingdom),
    class: classSuggestions(phylum),
  };

  return (
    <form ref={formRef} action={formAction} className="space-y-6">
      <UnsavedChangesGuard formRef={formRef} pending={pending} />
      <div className="rounded-xl border border-black/10 bg-white p-5 sm:p-6">
        <div className="mb-5 border-b border-black/5 pb-4">
          <h2 className="text-base font-semibold text-zinc-900">
            Taxonomic classification
          </h2>
          <p className="mt-1 text-sm text-zinc-600">
            Record only curator-confirmed values. Partial classification is allowed, and no field
            is guessed from another field.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {fields.map((field) => {
            const errorId = `${field.name}-error`;
            const errors = state.errors?.[field.name];

            return (
              <div key={field.name} className={field.wide ? "sm:col-span-2" : undefined}>
                <label htmlFor={field.name} className="block text-xs font-medium text-zinc-700">
                  {field.label}
                  {field.name === "kingdom" && <RequiredMark srText="needed to catalog" />}
                </label>
                {field.options ? (
                  <OptionField
                    id={field.name}
                    name={field.name}
                    list={field.options}
                    label={field.label.toLowerCase()}
                    maxLength={field.maxLength}
                    defaultValue={state.values[field.name]}
                    invalid={Boolean(errors?.length)}
                    describedBy={errors?.length ? errorId : undefined}
                    className={inputClasses}
                    onValueChange={field.name === "kingdom" ? setKingdom : undefined}
                  />
                ) : (
                  <>
                    <input
                      id={field.name}
                      name={field.name}
                      type="text"
                      maxLength={field.maxLength}
                      defaultValue={state.values[field.name]}
                      placeholder={field.placeholder}
                      aria-invalid={Boolean(errors?.length)}
                      aria-describedby={errors?.length ? errorId : undefined}
                      className={inputClasses}
                      list={suggestions[field.name] ? `${field.name}-suggestions` : undefined}
                      onChange={
                        field.name === "phylum" ? (event) => setPhylum(event.target.value) : undefined
                      }
                    />
                    {suggestions[field.name] ? (
                      <datalist id={`${field.name}-suggestions`}>
                        {suggestions[field.name]!.map((value) => (
                          <option key={value} value={value} />
                        ))}
                      </datalist>
                    ) : null}
                  </>
                )}
                {errors?.length ? (
                  <p id={errorId} className="mt-1 text-xs font-medium text-red-700">
                    {errors[0]}
                  </p>
                ) : null}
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
          label={mode === "create" ? "Create taxonomy record" : "Save taxonomy changes"}
          question={mode === "create" ? "Create this taxonomy record?" : "Save these taxonomy changes?"}
          confirmLabel={mode === "create" ? "Create record" : "Save changes"}
          pending={pending}
          pendingLabel="Saving taxonomy…"
          className="rounded-lg bg-forest-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-800 disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>
    </form>
  );
}
