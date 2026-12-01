import type { ReactNode } from "react";

export const fieldClasses =
  "mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand aria-invalid:border-red-600 aria-invalid:focus:ring-red-600";

/** The id a field's error message uses, for the input's aria-describedby. */
export function fieldErrorId(htmlFor: string) {
  return `${htmlFor}-error`;
}

/** Spread onto an input to link it to its Field error message. */
export function fieldErrorProps(htmlFor: string, error: string | undefined) {
  return error ? { "aria-invalid": true as const, "aria-describedby": fieldErrorId(htmlFor) } : {};
}

export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="mt-1.5 text-xs font-medium text-red-700">
      {children}
    </p>
  );
}

/**
 * Opts a field into the required-field highlight in globals.css: put it on an element that holds
 * both the control and its RequiredMark (a label or wrapper). While the control is empty it has a
 * red border and the asterisk shows; once filled, both go away. A text input or textarea needs a
 * placeholder (" " is enough) for CSS to see that it is empty.
 */
export const REQUIRED_FIELD_CLASS = "field-required";

/** The red asterisk after a required field's label. Hidden from screen readers, which already
 * announce the control's `required` or `aria-required`. Inside a REQUIRED_FIELD_CLASS element it
 * only shows while the field is empty. */
export function RequiredMark() {
  return (
    <span aria-hidden="true" className="required-mark ml-0.5 font-semibold text-red-600">
      *
    </span>
  );
}

export function Field({
  label,
  htmlFor,
  optional = false,
  required = false,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  /** Marks the label "(optional)" so required fields don't each need an asterisk. */
  optional?: boolean;
  /** Adds a red asterisk and the required-field highlight (see REQUIRED_FIELD_CLASS). */
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className={required ? REQUIRED_FIELD_CLASS : undefined}>
      <label htmlFor={htmlFor} className="block text-xs font-medium text-ink-muted">
        {label}
        {required && <RequiredMark />}
        {optional && <span className="font-normal text-ink-muted/80"> (optional)</span>}
      </label>
      {children}
      {error && <FieldError id={fieldErrorId(htmlFor)}>{error}</FieldError>}
    </div>
  );
}

export function FieldGroupLabel({ children }: { children: ReactNode }) {
  return (
    <p className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-brand">{children}</p>
  );
}
