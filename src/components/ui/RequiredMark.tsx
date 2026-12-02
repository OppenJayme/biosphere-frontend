/**
 * Red asterisk after a required field's label (panel feedback, 2026-12-01). Putting it in the
 * label is also what tints the field faintly red while it is still blank: see the
 * `[data-required-mark]` rule in globals.css. Once hydrated, the mark records whether its field is
 * blank (`data-empty`); RequiredFieldWatcher keeps that up to date as the curator types.
 *
 * Inputs with the HTML `required` attribute are already announced as required, so the asterisk is
 * hidden from screen readers by default. Pass `srText` for fields that are not HTML-required but
 * are still needed for something, e.g. "needed to catalog" on a draft form.
 */

"use client";

import { useEffect, useRef } from "react";
import { markFieldsOfLabel } from "./RequiredFieldWatcher";

export function RequiredMark({ srText, title = "Required" }: { srText?: string; title?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  // After hydration (effects run once the subtree is hydrated), so React's HTML is untouched.
  useEffect(() => {
    const label = ref.current?.closest("label");
    if (label) markFieldsOfLabel(label);
  }, []);

  return (
    <span
      ref={ref}
      data-required-mark=""
      title={srText ? capitalize(srText) : title}
      className="ml-0.5 font-semibold text-red-600"
    >
      <span aria-hidden="true">*</span>
      {srText && <span className="sr-only"> ({srText})</span>}
    </span>
  );
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
