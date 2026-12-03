"use client";

/**
 * The one-page catalog form (panel recommendation, 2026-11-28): basic details, taxonomy,
 * provenance and the first lot on one page, with a live checklist and two outcomes, "Save as
 * draft" or "Save and catalog", each a single click that saves everything in one request.
 * Fields, option lists and helper checks are the same as on the separate edit pages.
 */
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { saveSpecimenRecordAction, type RecordFormState } from "@/features/specimens/record-actions";
import { missingRequirementLabel, shortRequirementLabel } from "@/features/specimens/lifecycle";
import {
  REMEMBERED_FIELDS,
  REMEMBERED_STORAGE_KEY,
  RECORD_SECTION_LABELS,
  applyRemembered,
  readRecordFormValues,
  recordChecklist,
  type RecordContext,
  type RecordFormField,
  type RecordFormValues,
  type RecordSection,
  type RememberedField,
} from "@/features/specimens/record-form";
import {
  CLASSIFICATION_STATUS_OPTIONS,
  CONSERVATION_STATUS_OPTIONS,
  ECOLOGICAL_ROLE_OPTIONS,
  KINGDOM_OPTIONS,
  PRESERVATION_TYPE_OPTIONS,
  SPECIMEN_CATEGORY_OPTIONS,
  classSuggestions,
  phylumSuggestions,
  preservationMethodSuggestions,
} from "@/features/specimens/field-options";
import { SPECIMEN_GENDERS, type MuseumCollection } from "@/features/specimens/types";
import type { StorageUnitOption } from "@/features/specimen-lots/types";
import { museumToday } from "@/lib/museum-date";
import { AccessionNumberInput } from "./AccessionNumberInput";
import { AccessionNumberCheck } from "./AccessionNumberCheck";
import { ConditionField } from "./ConditionField";
import { OptionField } from "./OptionField";
import { StorageUnitSelect } from "@/components/locations/StorageUnitSelect";
import { ProvenanceSuggestions } from "./ProvenanceSuggestions";
import { TaxonLookup } from "./TaxonLookup";
import {
  applyTaxonSuggestion,
  type ProvenanceSuggestionInput,
  type TaxonSuggestion,
} from "@/features/specimens/suggestions";
import { SpecimenDuplicateCheck } from "./SpecimenDuplicateCheck";
import { UnsavedChangesGuard } from "@/components/ui/UnsavedChangesGuard";
import { RequiredMark } from "@/components/ui/RequiredMark";

const inputClasses =
  "mt-1.5 w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-forest-700 focus:outline-none focus:ring-1 focus:ring-forest-700 disabled:cursor-not-allowed disabled:bg-zinc-100";

const REMEMBERED_LABELS: Record<RememberedField, string> = {
  collectionId: "collection",
  storageUnitId: "storage location",
  preservationType: "preservation type",
  preservationMethod: "preservation method",
};

type SpecimenRecordFormProps = RecordContext & {
  specimenId?: string;
  collections: MuseumCollection[];
  storageUnits: StorageUnitOption[];
  initialValues: RecordFormValues;
  /** Completing a draft that already has lots: how many are active. */
  activeLotCount?: number;
};

function genderLabel(gender: (typeof SPECIMEN_GENDERS)[number]) {
  return gender
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function readRemembered(): Partial<Record<RememberedField, string>> {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(REMEMBERED_STORAGE_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Partial<Record<RememberedField, string>>) : {};
  } catch {
    return {};
  }
}

function writeRemembered(values: RecordFormValues) {
  try {
    const kept = Object.fromEntries(REMEMBERED_FIELDS.map((field) => [field, values[field].trim()]));
    window.localStorage.setItem(REMEMBERED_STORAGE_KEY, JSON.stringify(kept));
  } catch {
    // A private window or blocked storage just means nothing is remembered.
  }
}

function forgetRemembered() {
  try {
    window.localStorage.removeItem(REMEMBERED_STORAGE_KEY);
  } catch {
    // Nothing to forget.
  }
}

export function SpecimenRecordForm({
  mode,
  hasActiveLot,
  specimenId,
  collections,
  storageUnits,
  initialValues,
  activeLotCount = 0,
}: SpecimenRecordFormProps) {
  // A draft without an accession number gets the next one on save, like a new record. Judged from
  // the record as loaded, not from what is typed, so clearing a number shows the usual rule.
  const [assignsAccessionNumber] = useState(() => mode === "create" || !initialValues.accessionNumber.trim());
  const context: RecordContext = { mode, hasActiveLot, assignsAccessionNumber };
  // Fixed for the life of the form. The page re-renders in the background (data refreshes), which
  // hands in new prop objects; nothing here may treat that as a reason to reset what was typed.
  const [initialState] = useState<RecordFormState>(() => ({ values: initialValues }));
  const startupValues = useRef(initialValues);
  const [state, formAction, pending] = useActionState(
    saveSpecimenRecordAction.bind(null, { mode, hasActiveLot, specimenId }),
    initialState,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [defaults, setDefaults] = useState(initialValues);
  const [formKey, setFormKey] = useState(0);
  // Bumped when the form fills fields in itself (remembered values), which are not edits.
  const [baselineKey, setBaselineKey] = useState(0);
  const [live, setLive] = useState(initialValues);
  const [remembered, setRemembered] = useState<RememberedField[]>([]);
  const [intent, setIntent] = useState<"draft" | "catalog" | null>(null);
  // Shown when Save and catalog is pressed before the checklist is complete.
  const [catalogGuide, setCatalogGuide] = useState<string | null>(null);
  // What a picked species filled in, so the curator can check it.
  const [taxonNotice, setTaxonNotice] = useState<string | null>(null);

  // Fill blank fields from the last specimen saved on this device (new records only). Once, on
  // mount: the server render cannot see this device's storage, and a later run would overwrite
  // what the curator has typed since.
  const rememberedApplied = useRef(false);
  useEffect(() => {
    if (mode !== "create" || rememberedApplied.current) return;
    rememberedApplied.current = true;
    const { values, applied } = applyRemembered(startupValues.current, readRemembered(), {
      collectionIds: new Set(collections.map((collection) => collection.id)),
      storageUnitIds: new Set(storageUnits.map((unit) => unit.id)),
    });
    if (applied.length === 0) return;
    setDefaults(values);
    setLive(values);
    setRemembered(applied);
    setFormKey((key) => key + 1);
    setBaselineKey((key) => key + 1);
  }, [mode, collections, storageUnits]);

  // A "Fix →" link opens this page at a section (#section-…). The page streams in after its
  // loading screen, so the browser's own jump finds nothing; scroll once the form exists.
  useEffect(() => {
    const target = window.location.hash.slice(1);
    if (target.startsWith("section-")) document.getElementById(target)?.scrollIntoView({ block: "start" });
  }, []);

  // After a refused save, show what the curator entered (React resets the fields on submit).
  // Only a new action result does this: `state` changes identity only when the action returns.
  useEffect(() => {
    if (state === initialState) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDefaults(state.values);
    setLive(state.values);
    setFormKey((key) => key + 1);
  }, [state, initialState]);

  const checks = recordChecklist(live, context);
  const done = checks.filter((check) => check.passed).length;
  const ready = done === checks.length;
  const missingBySection = new Set(checks.filter((check) => !check.passed).map((check) => check.section));

  /**
   * Save and catalog stays clickable (curator feedback, 2026-11-29: a greyed-out button gave no
   * reason). Before the checklist is complete it saves nothing; it says what is missing and takes
   * the curator to the first missing field instead.
   */
  function catalogOrGuide(event: MouseEvent<HTMLButtonElement>) {
    if (ready) {
      setCatalogGuide(null);
      setIntent("catalog");
      return;
    }
    event.preventDefault();
    const missing = checks.filter((check) => !check.passed);
    const [first] = missing;
    setCatalogGuide(
      `Not cataloged yet: ${missing.length} ${missing.length === 1 ? "item is" : "items are"} still missing. Start with “${shortRequirementLabel(first.label)}”.`,
    );
    const section = document.getElementById(`section-${first.section}`);
    section?.scrollIntoView({ block: "start", behavior: "smooth" });
    const fields = section ? [...section.querySelectorAll<HTMLInputElement>("input:not([type=hidden]), select, textarea")] : [];
    (fields.find((field) => !field.value.trim()) ?? fields[0])?.focus({ preventScroll: true });
  }

  function refreshLive() {
    if (formRef.current) setLive(readRecordFormValues(new FormData(formRef.current)));
  }

  /** Fills both names and the blank taxonomy fields from a species already in the catalog. */
  function applyTaxon(pick: TaxonSuggestion) {
    if (!formRef.current) return;
    const { values, filled, kept } = applyTaxonSuggestion(readRecordFormValues(new FormData(formRef.current)), pick);
    setDefaults(values);
    setLive(values);
    setFormKey((key) => key + 1);
    const name = pick.commonName ?? pick.scientificName ?? "the picked species";
    setTaxonNotice(
      [
        filled.length > 0 ? `Filled in from ${name}: ${filled.join(", ")}.` : `Names set from ${name}.`,
        kept.length > 0 ? `Kept what you entered for ${kept.join(", ")}.` : "",
        "Check the values against the specimen before saving.",
      ]
        .filter(Boolean)
        .join(" "),
    );
  }

  function clearRemembered() {
    forgetRemembered();
    const cleared = { ...defaults };
    for (const field of remembered) cleared[field] = initialValues[field];
    setDefaults(cleared);
    setLive(cleared);
    setRemembered([]);
    setFormKey((key) => key + 1);
    setBaselineKey((key) => key + 1);
  }

  const errorsFor = (field: RecordFormField) => state.errors?.[field];
  const field = (name: RecordFormField) => ({
    defaultValue: defaults[name],
    invalid: Boolean(errorsFor(name)?.length),
    describedBy: errorsFor(name)?.length ? `${name}-error` : undefined,
  });

  return (
    <>
    <UnsavedChangesGuard
      formRef={formRef}
      pending={pending}
      baselineKey={baselineKey}
      saveLabel="Save as draft"
      save={() => formRef.current?.querySelector<HTMLButtonElement>('button[name="intent"][value="draft"]')?.click()}
    />
    <form
      key={formKey}
      ref={formRef}
      action={formAction}
      onInput={refreshLive}
      onChange={refreshLive}
      onSubmit={() => {
        if (formRef.current) writeRemembered(readRecordFormValues(new FormData(formRef.current)));
      }}
      className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]"
    >
      <div className="min-w-0 space-y-5">
        {remembered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-950">
            <p>
              Filled in from your last specimen on this device:{" "}
              {remembered.map((name) => REMEMBERED_LABELS[name]).join(", ")}.
            </p>
            <button type="button" onClick={clearRemembered} className="text-xs font-semibold text-sky-900 hover:underline">
              Clear them
            </button>
          </div>
        )}

        <Section id="basic" missing={missingBySection.has("basic")} description="Who and what the specimen is.">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Labeled name="collectionId" label="Collection" required errors={errorsFor("collectionId")}>
              <select id="collectionId" name="collectionId" defaultValue={defaults.collectionId} {...aria(field("collectionId"))} className={inputClasses}>
                <option value="">Not assigned</option>
                {collections.map((collection) => (
                  <option key={collection.id} value={collection.id}>
                    {collection.collectionName}
                  </option>
                ))}
              </select>
            </Labeled>

            <Labeled
              name="accessionNumber"
              label="Accession number"
              required
              errors={errorsFor("accessionNumber")}
              hint={
                assignsAccessionNumber
                  ? "Enter the museum’s number, or choose Assign automatically to fill in the next one (USC-BM-YYYY-NNNN)."
                  : "Stays with the record. It can be corrected but not cleared."
              }
            >
              <AccessionNumberInput
                id="accessionNumber"
                maxLength={100}
                defaultValue={defaults.accessionNumber}
                canAssign={assignsAccessionNumber}
                savedNumber={initialValues.accessionNumber}
                placeholder="e.g. USC-BM-2026-0001"
                {...aria(field("accessionNumber"))}
                className={inputClasses}
              />
              {!errorsFor("accessionNumber")?.length && (
                <AccessionNumberCheck formRef={formRef} excludeSpecimenId={mode === "complete" ? specimenId : undefined} />
              )}
            </Labeled>

            <Labeled name="commonName" label="Common name" required errors={errorsFor("commonName")}>
              <input id="commonName" name="commonName" type="text" maxLength={255} defaultValue={defaults.commonName} placeholder="e.g. Philippine eagle" {...aria(field("commonName"))} className={inputClasses} />
              <TaxonLookup formRef={formRef} fieldName="commonName" onPick={applyTaxon} />
            </Labeled>

            <Labeled name="scientificName" label="Scientific name" errors={errorsFor("scientificName")}>
              <input id="scientificName" name="scientificName" type="text" maxLength={255} defaultValue={defaults.scientificName} placeholder="e.g. Pithecophaga jefferyi" {...aria(field("scientificName"))} className={inputClasses} />
              <TaxonLookup formRef={formRef} fieldName="scientificName" onPick={applyTaxon} />
            </Labeled>
            {taxonNotice && (
              <p role="status" className="rounded-lg border border-forest-100 bg-forest-50 px-3 py-2 text-xs text-forest-900 sm:col-span-2">
                {taxonNotice}
              </p>
            )}

            <Labeled name="specimenCategory" label="Specimen category" errors={errorsFor("specimenCategory")}>
              <OptionField id="specimenCategory" name="specimenCategory" list={SPECIMEN_CATEGORY_OPTIONS} label="specimen category" maxLength={100} {...field("specimenCategory")} className={inputClasses} onValueChange={refreshLive} />
            </Labeled>

            <Labeled name="gender" label="Specimen gender" errors={errorsFor("gender")}>
              <select id="gender" name="gender" defaultValue={defaults.gender} {...aria(field("gender"))} className={inputClasses}>
                <option value="">Not recorded</option>
                {SPECIMEN_GENDERS.map((gender) => (
                  <option key={gender} value={gender}>
                    {genderLabel(gender)}
                  </option>
                ))}
              </select>
            </Labeled>

            <Labeled name="classificationStatus" label="Classification status" wide errors={errorsFor("classificationStatus")}>
              <OptionField id="classificationStatus" name="classificationStatus" list={CLASSIFICATION_STATUS_OPTIONS} label="classification status" maxLength={100} {...field("classificationStatus")} className={inputClasses} />
            </Labeled>

            <Labeled name="remarks" label="Remarks" wide errors={errorsFor("remarks")}>
              <textarea id="remarks" name="remarks" rows={3} defaultValue={defaults.remarks} placeholder="Record relevant notes without adding unverified assumptions" {...aria(field("remarks"))} className={`${inputClasses} resize-y`} />
            </Labeled>
          </div>
          <div className="mt-4">
            <SpecimenDuplicateCheck formRef={formRef} excludeSpecimenId={mode === "complete" ? specimenId : undefined} />
          </div>
        </Section>

        <Section id="taxonomy" missing={missingBySection.has("taxonomy")} description="Only curator-confirmed values. Partial classification is fine.">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Labeled name="kingdom" label="Kingdom" required errors={errorsFor("kingdom")}>
              <OptionField id="kingdom" name="kingdom" list={KINGDOM_OPTIONS} label="kingdom" maxLength={100} {...field("kingdom")} className={inputClasses} onValueChange={refreshLive} />
            </Labeled>
            <SuggestedText name="phylum" label="Phylum" placeholder="e.g. Chordata" suggestions={phylumSuggestions(live.kingdom)} defaults={defaults} errors={errorsFor("phylum")} />
            <SuggestedText name="class" label="Class" placeholder="e.g. Aves" suggestions={classSuggestions(live.phylum)} defaults={defaults} errors={errorsFor("class")} />
            <SuggestedText name="orderName" label="Order" placeholder="e.g. Accipitriformes" defaults={defaults} errors={errorsFor("orderName")} />
            <SuggestedText name="family" label="Family" placeholder="e.g. Accipitridae" defaults={defaults} errors={errorsFor("family")} />
            <SuggestedText name="genus" label="Genus" placeholder="e.g. Pithecophaga" defaults={defaults} errors={errorsFor("genus")} />
            <SuggestedText name="species" label="Species" placeholder="e.g. jefferyi" defaults={defaults} errors={errorsFor("species")} />
            <Labeled name="ecologicalRole" label="Ecological role" errors={errorsFor("ecologicalRole")}>
              <OptionField id="ecologicalRole" name="ecologicalRole" list={ECOLOGICAL_ROLE_OPTIONS} label="ecological role" maxLength={100} {...field("ecologicalRole")} className={inputClasses} />
            </Labeled>
            <Labeled name="conservationStatus" label="Conservation status" errors={errorsFor("conservationStatus")}>
              <OptionField id="conservationStatus" name="conservationStatus" list={CONSERVATION_STATUS_OPTIONS} label="conservation status" maxLength={100} {...field("conservationStatus")} className={inputClasses} />
            </Labeled>
            <SuggestedText name="habitat" label="Habitat" placeholder="Enter the recorded habitat" maxLength={250} wide defaults={defaults} errors={errorsFor("habitat")} />
          </div>
        </Section>

        <Section id="provenance" missing={missingBySection.has("provenance")} description="Where it came from and how it is preserved.">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Labeled name="collectionDate" label="Collection date" required errors={errorsFor("collectionDate")}>
              <input id="collectionDate" name="collectionDate" type="date" max={museumToday()} defaultValue={defaults.collectionDate} {...aria(field("collectionDate"))} className={inputClasses} />
            </Labeled>
            <SuggestedText name="collectionLocation" remote="collectionLocation" label="Collection location" placeholder="Enter the recorded collection location" maxLength={255} defaults={defaults} errors={errorsFor("collectionLocation")} />
            <Labeled name="preservationType" label="Preservation type" required errors={errorsFor("preservationType")}>
              <OptionField id="preservationType" name="preservationType" list={PRESERVATION_TYPE_OPTIONS} label="preservation type" maxLength={255} {...field("preservationType")} className={inputClasses} onValueChange={refreshLive} />
            </Labeled>
            <SuggestedText
              name="preservationMethod"
              label="Preservation method"
              required
              placeholder="Pick a suggestion or type the method"
              maxLength={255}
              suggestions={preservationMethodSuggestions(live.preservationType)}
              defaults={defaults}
              errors={errorsFor("preservationMethod")}
            />
            <SuggestedText name="collector" remote="collector" label="Collector" placeholder="Enter the recorded collector" maxLength={255} defaults={defaults} errors={errorsFor("collector")} />
            <SuggestedText name="donor" remote="donor" label="Donor" placeholder="Enter the recorded donor" maxLength={255} defaults={defaults} errors={errorsFor("donor")} />
          </div>
        </Section>

        <Section
          id="storage"
          missing={missingBySection.has("storage")}
          description={
            hasActiveLot
              ? undefined
              : "Where the physical specimen is kept. Leave blank to add it later; it is needed to catalog."
          }
        >
          {hasActiveLot ? (
            <p className="text-sm text-zinc-700">
              This specimen already has {activeLotCount} active lot{activeLotCount === 1 ? "" : "s"}. Moves and quantity
              changes stay on the specimen&apos;s lots page.
            </p>
          ) : storageUnits.length === 0 ? (
            <p className="text-sm text-amber-900">
              No storage location can hold specimens yet. Add one under Locations, then come back to finish this record.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Labeled name="storageUnitId" label="Storage location" required wide errors={errorsFor("storageUnitId")}>
                <StorageUnitSelect
                  id="storageUnitId"
                  name="storageUnitId"
                  options={storageUnits}
                  defaultValue={defaults.storageUnitId}
                  preservationType={live.preservationType}
                  placeholder="Select an active storage location"
                  invalid={field("storageUnitId").invalid}
                  describedBy={field("storageUnitId").describedBy}
                  className={inputClasses}
                />
              </Labeled>
              <Labeled name="conditionClass" label="Condition" required errors={errorsFor("conditionClass")}>
                <ConditionField id="conditionClass" name="conditionClass" defaultValue={defaults.conditionClass} emptyLabel="Select a condition" invalid={field("conditionClass").invalid} describedBy={field("conditionClass").describedBy} className={inputClasses} onValueChange={refreshLive} />
              </Labeled>
              <Labeled name="quantity" label="Quantity" required errors={errorsFor("quantity")}>
                <input id="quantity" name="quantity" type="number" inputMode="numeric" min={1} step={1} defaultValue={defaults.quantity} {...aria(field("quantity"))} className={inputClasses} />
              </Labeled>
              <Labeled name="storageNotes" label="Storage notes" wide errors={errorsFor("storageNotes")}>
                <textarea id="storageNotes" name="storageNotes" rows={2} defaultValue={defaults.storageNotes} placeholder="Optional placement or handling notes" {...aria(field("storageNotes"))} className={`${inputClasses} resize-y`} />
              </Labeled>
            </div>
          )}
        </Section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20">
        <div className="rounded-xl border border-black/10 bg-white p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-base font-semibold text-zinc-900">Ready to catalog?</h2>
            <span className="text-xs font-medium text-zinc-500 tabular-nums">
              {done} of {checks.length}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100" aria-hidden>
            <div className="h-full rounded-full bg-forest-700 transition-[width]" style={{ width: `${(done / checks.length) * 100}%` }} />
          </div>
          <ul id="record-checklist" className="mt-4 space-y-2" aria-label="Catalog requirements">
            {checks.map((check) => (
              <li key={check.key} className="flex items-start gap-2.5 text-sm">
                <span
                  aria-hidden
                  className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full text-[0.625rem] font-bold ${
                    check.passed ? "bg-forest-100 text-forest-800" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {check.passed ? "✓" : "!"}
                </span>
                <span className="min-w-0 flex-1">
                  {check.passed ? (
                    <span className="text-zinc-600">{check.label}</span>
                  ) : (
                    <a href={`#section-${check.section}`} className="font-medium text-amber-950 hover:underline">
                      {missingRequirementLabel(check.label)}
                    </a>
                  )}
                  <span className="sr-only">{check.passed ? " (met)" : " (missing)"}</span>
                  {check.note && <span className="block text-xs text-zinc-500">{check.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {state.message && (
          <div id="record-alert" role="alert" className="scroll-mt-24 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <p className="font-medium">{state.message}</p>
            {state.missingRequirements && (
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                {state.missingRequirements.map((label) => (
                  <li key={label}>{missingRequirementLabel(label)}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="space-y-2">
          {/* On phones the sticky bar below carries the save buttons instead. */}
          <div className="hidden space-y-2 lg:block">
            <button
              type="submit"
              name="intent"
              value="catalog"
              disabled={pending}
              aria-describedby="catalog-button-hint"
              onClick={catalogOrGuide}
              className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${
                ready
                  ? "bg-forest-700 text-white hover:bg-forest-800"
                  : "border border-forest-700 bg-forest-50 text-forest-900 hover:bg-forest-100"
              }`}
            >
              {pending && intent === "catalog" ? "Saving and cataloging…" : "Save and catalog"}
            </button>
            <button
              type="submit"
              name="intent"
              value="draft"
              disabled={pending}
              onClick={() => setIntent("draft")}
              className="w-full rounded-lg border border-zinc-400 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending && intent === "draft" ? "Saving draft…" : "Save as draft"}
            </button>
          </div>
          <p id="catalog-button-hint" className="text-xs text-zinc-500">
            {ready
              ? "Everything required is filled in. Cataloging can be reopened later if something needs fixing."
              : "Save as draft keeps what you have as Uncataloged. Save and catalog shows what is still missing."}
          </p>
          {catalogGuide && !ready && (
            <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
              {catalogGuide}
            </p>
          )}
          <Link href={mode === "complete" && specimenId ? `/specimens/${specimenId}` : "/specimens"} className="block pt-1 text-center text-xs font-semibold text-zinc-600 hover:underline">
            Cancel
          </Link>
        </div>
      </aside>

      {/* Phones: the checklist sits below the form, so a bar stays at the bottom of the screen
          with the progress, a jump to what is missing, and both save buttons. */}
      {/* -mx-5/px-5 match the curator <main>'s p-5 below lg, so the bar runs edge to edge. */}
      <div className="sticky bottom-0 z-20 -mx-5 -mb-5 border-t border-black/10 bg-white/95 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-medium text-zinc-900 tabular-nums">
            {ready ? "Ready to catalog" : `${done} of ${checks.length} ready`}
          </span>
          {state.message ? (
            <a href="#record-alert" className="text-xs font-semibold text-red-700 hover:underline">
              Not saved. See why
            </a>
          ) : (
            !ready && (
              <a href="#record-checklist" className="text-xs font-semibold text-amber-900 hover:underline">
                What&apos;s missing
              </a>
            )
          )}
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-zinc-100" aria-hidden>
          <div className="h-full rounded-full bg-forest-700 transition-[width]" style={{ width: `${(done / checks.length) * 100}%` }} />
        </div>
        {catalogGuide && !ready && <p className="mt-2 text-xs font-medium text-amber-950">{catalogGuide}</p>}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="submit"
            name="intent"
            value="draft"
            disabled={pending}
            onClick={() => setIntent("draft")}
            className="rounded-lg border border-zinc-400 bg-white px-3 py-2.5 text-sm font-semibold text-zinc-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending && intent === "draft" ? "Saving…" : "Save as draft"}
          </button>
          <button
            type="submit"
            name="intent"
            value="catalog"
            disabled={pending}
            aria-describedby="catalog-button-hint"
            onClick={catalogOrGuide}
            className={`rounded-lg px-3 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${
              ready ? "bg-forest-700 text-white" : "border border-forest-700 bg-forest-50 text-forest-900"
            }`}
          >
            {pending && intent === "catalog" ? "Cataloging…" : "Save and catalog"}
          </button>
        </div>
      </div>
    </form>
    </>
  );
}

function aria({ invalid, describedBy }: { invalid: boolean; describedBy?: string }) {
  return { "aria-invalid": invalid, "aria-describedby": describedBy };
}

function Section({
  id,
  missing,
  description,
  children,
}: {
  id: RecordSection;
  missing: boolean;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section id={`section-${id}`} aria-labelledby={`section-${id}-heading`} className="scroll-mt-24 rounded-xl border border-black/10 bg-white p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-2 border-b border-black/5 pb-4">
        <div>
          <h2 id={`section-${id}-heading`} className="text-base font-semibold text-zinc-900">
            {RECORD_SECTION_LABELS[id]}
          </h2>
          {description && <p className="mt-1 text-sm text-zinc-600">{description}</p>}
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
            missing ? "bg-amber-50 text-amber-900" : "bg-forest-50 text-forest-800"
          }`}
        >
          {missing ? "Needed to catalog" : "Complete"}
        </span>
      </div>
      {children}
    </section>
  );
}

function Labeled({
  name,
  label,
  required = false,
  wide = false,
  hint,
  errors,
  children,
}: {
  name: RecordFormField;
  label: string;
  required?: boolean;
  wide?: boolean;
  hint?: string;
  errors?: string[];
  children: ReactNode;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={name} className="block text-xs font-medium text-zinc-700">
        {label}
        {required && <RequiredMark srText="needed to catalog" />}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
      {errors?.length ? (
        <p id={`${name}-error`} className="mt-1 text-xs font-medium text-red-700">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

function SuggestedText({
  name,
  label,
  placeholder,
  suggestions,
  remote,
  maxLength = 100,
  required = false,
  wide = false,
  defaults,
  errors,
}: {
  name: RecordFormField;
  label: string;
  placeholder: string;
  suggestions?: readonly string[];
  /** Suggest values already used on other records (collector, donor, location). */
  remote?: ProvenanceSuggestionInput;
  maxLength?: number;
  required?: boolean;
  wide?: boolean;
  defaults: RecordFormValues;
  errors?: string[];
}) {
  const listId = suggestions?.length || remote ? `${name}-suggestions` : undefined;
  return (
    <Labeled name={name} label={label} required={required} wide={wide} errors={errors}>
      <input
        id={name}
        name={name}
        type="text"
        maxLength={maxLength}
        defaultValue={defaults[name]}
        placeholder={placeholder}
        list={listId}
        aria-invalid={Boolean(errors?.length)}
        aria-describedby={errors?.length ? `${name}-error` : undefined}
        className={inputClasses}
      />
      {remote && listId && <ProvenanceSuggestions inputId={name} listId={listId} field={remote} />}
      {!remote && listId && (
        <datalist id={listId}>
          {suggestions!.map((value) => (
            <option key={value} value={value} />
          ))}
        </datalist>
      )}
    </Labeled>
  );
}
