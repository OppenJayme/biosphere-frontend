/**
 * Keeps `data-empty` on required fields in step with their value, so the required-field tint in
 * globals.css shows only while a required field is still blank (panel feedback, 2026-12-01).
 *
 * CSS alone can't tell whether a date input or a select is empty. Each <RequiredMark> marks its own
 * field once it has hydrated (marking earlier, while a streamed page is still hydrating, would make
 * React's server and client HTML disagree). This watcher then follows every edit: one listener on
 * the document for input, change and form reset. It renders nothing and changes no values. Until
 * a field is marked it carries no `data-empty`, so nothing is tinted rather than everything.
 */

"use client";

import { useEffect } from "react";

const FIELDS = "input, select, textarea";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isField(target: EventTarget | null): target is Field {
  return (
    target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement
  );
}

/** Sets or clears `data-empty` on one field. */
export function markEmpty(field: Field) {
  field.toggleAttribute("data-empty", field.value.trim() === "");
}

/** Marks the fields that belong to a label: inside it, or beside it in the label's wrapper. */
export function markFieldsOfLabel(label: HTMLLabelElement) {
  const own = label.querySelectorAll<Field>(FIELDS);
  const fields = own.length > 0 ? own : (label.parentElement?.querySelectorAll<Field>(FIELDS) ?? []);
  fields.forEach(markEmpty);
}

export function RequiredFieldWatcher() {
  useEffect(() => {
    // An edit always comes after hydration, so marking the edited field is safe. Marking an optional
    // field does nothing visible: the tint only applies under a label with a RequiredMark.
    const onChange = (event: Event) => {
      if (isField(event.target)) markEmpty(event.target);
    };
    // A reset event fires before the browser restores the default values.
    const onReset = (event: Event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      window.setTimeout(() => {
        form.querySelectorAll<HTMLLabelElement>("label:has([data-required-mark])").forEach(markFieldsOfLabel);
      });
    };

    document.addEventListener("input", onChange, true);
    document.addEventListener("change", onChange, true);
    document.addEventListener("reset", onReset, true);
    return () => {
      document.removeEventListener("input", onChange, true);
      document.removeEventListener("change", onChange, true);
      document.removeEventListener("reset", onReset, true);
    };
  }, []);

  return null;
}
