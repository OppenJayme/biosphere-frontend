/**
 * Warns before leaving a form with unsaved edits (panel feedback, 2026-12-01) and asks whether to
 * save them, leave without saving, or keep editing.
 *
 * "Unsaved" means the form's current values differ from what it showed when it opened, so typing
 * a change and undoing it is not an edit. It covers every way out of the page:
 * - links (back links, Cancel, the sidebar): the click is held until the curator answers;
 * - a route dialog's × or Escape (RouteModal asks `confirmLeave`);
 * - the browser's Back button: while there are edits, one extra history entry for this same page
 *   catches Back, so the question can be asked before anything changes;
 * - refresh, closing the tab or typing a URL: the browser's own "Leave site?" prompt (browsers do
 *   not allow a custom one there).
 *
 * Saving submits the form as usual; its server action redirects on success, and on an error the
 * curator stays on the form with the message.
 */

"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type RefObject } from "react";

type Guard = { isDirty: () => boolean; ask: (leave: () => void) => void };

// One form is guarded at a time; it registers itself while mounted.
let activeGuard: Guard | null = null;

/** Runs `leave` now, or after the curator agrees when the guarded form has unsaved edits. */
export function confirmLeave(leave: () => void) {
  if (activeGuard?.isDirty()) activeGuard.ask(leave);
  else leave();
}

/** Text values only: file inputs cannot be compared and are not part of these forms. */
function snapshot(form: HTMLFormElement | null) {
  if (!form) return null;
  return JSON.stringify(
    [...new FormData(form)].filter(([name, value]) => typeof value === "string" && name !== "intent" && !name.startsWith("$")),
  );
}

/** A same-origin page link that a plain click would follow inside this app. */
function followedLink(event: MouseEvent): URL | null {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return null;
  }
  const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(anchor instanceof HTMLAnchorElement) || anchor.hasAttribute("download")) return null;
  if (anchor.target && anchor.target !== "_self") return null;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  // A jump within this page (#section-…) is not leaving it.
  if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return null;
  return url;
}

const GUARD_STATE_KEY = "__biosphereUnsavedGuard";

export function UnsavedChangesGuard({
  formRef,
  pending,
  baselineKey = 0,
  save,
  saveLabel = "Save changes",
}: {
  formRef: RefObject<HTMLFormElement | null>;
  /** The form's action is running. When it ends with the form still here, the save was refused. */
  pending: boolean;
  /** Change it when the form itself fills in values that are not edits, to take a new baseline. */
  baselineKey?: number;
  /** Submits the edits; defaults to submitting the form. */
  save?: () => void;
  saveLabel?: string;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const initial = useRef<string | null>(null);
  const submitting = useRef(false);
  // Whether the extra history entry that catches Back is in place.
  const trapSet = useRef(false);
  // Set while this component itself moves through history, so its own popstate is not a question.
  const selfNavigating = useRef<null | (() => void)>(null);
  const pendingLeave = useRef<null | (() => void)>(null);
  const [asking, setAsking] = useState(false);

  const isDirty = useCallback(() => {
    if (submitting.current || initial.current === null) return false;
    const current = snapshot(formRef.current);
    return current !== null && current !== initial.current;
  }, [formRef]);

  const setTrap = useCallback(() => {
    if (trapSet.current) return;
    trapSet.current = true;
    window.history.pushState({ ...(window.history.state ?? {}), [GUARD_STATE_KEY]: true }, "", window.location.href);
  }, []);

  // Removes the Back trap first (it is this same page), then leaves.
  const leaveVia = useCallback((leave: () => void) => {
    submitting.current = true; // nothing more to protect
    if (trapSet.current) {
      trapSet.current = false;
      selfNavigating.current = leave;
      window.history.back();
    } else {
      leave();
    }
  }, []);

  const ask = useCallback((leave: () => void) => {
    pendingLeave.current = leave;
    setAsking(true);
  }, []);

  useEffect(() => {
    if (asking && dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
  }, [asking]);

  // The values the form opened with, taken after the fields have their initial values (and again
  // when the form says it filled some in itself).
  useEffect(() => {
    initial.current = snapshot(formRef.current);
  }, [formRef, baselineKey]);

  // A successful save redirects away; if the form is still here once the action ends, the save
  // was refused and the edits are still unsaved.
  useEffect(() => {
    if (!pending) submitting.current = false;
  }, [pending]);

  useEffect(() => {
    const guard: Guard = { isDirty, ask: (leave) => ask(() => leaveVia(leave)) };
    activeGuard = guard;

    // Listening on the document keeps working when the form remounts (some forms re-key it).
    const onEdit = (event: Event) => {
      const form = formRef.current;
      if (!form || !(event.target instanceof Node) || !form.contains(event.target)) return;
      if (isDirty()) setTrap();
    };
    const onSubmit = (event: Event) => {
      const form = formRef.current;
      if (event.target !== form || !form) return;
      if (!trapSet.current) {
        submitting.current = true;
        return;
      }
      // Remove the Back trap before saving, or a successful save would leave a duplicate of this
      // page in the history. The form is submitted again, by the same button, once it is gone.
      event.preventDefault();
      event.stopPropagation();
      const submitter = (event as SubmitEvent).submitter;
      leaveVia(() => {
        submitting.current = false;
        form.requestSubmit(submitter?.isConnected && submitter.closest("form") === form ? submitter : undefined);
      });
    };

    const onClick = (event: MouseEvent) => {
      const url = followedLink(event);
      if (!url || !isDirty()) return;
      // Hold the navigation: the capture listener on window runs before Next's own Link handler.
      event.preventDefault();
      event.stopPropagation();
      ask(() => leaveVia(() => router.push(url.pathname + url.search + url.hash)));
    };

    const onPopState = () => {
      if (selfNavigating.current) {
        const next = selfNavigating.current;
        selfNavigating.current = null;
        next();
        return;
      }
      if (!trapSet.current) return;
      // Back just used the trap entry; the page did not change.
      trapSet.current = false;
      if (!isDirty()) {
        // The edits were undone meanwhile, so this Back should simply go back.
        submitting.current = true;
        window.history.back();
        return;
      }
      ask(() => {
        submitting.current = true;
        window.history.back();
      });
    };

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isDirty()) return;
      event.preventDefault();
      event.returnValue = "";
    };

    document.addEventListener("input", onEdit, true);
    document.addEventListener("change", onEdit, true);
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      if (activeGuard === guard) activeGuard = null;
      document.removeEventListener("input", onEdit, true);
      document.removeEventListener("change", onEdit, true);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [ask, formRef, isDirty, leaveVia, router, setTrap]);

  function close() {
    dialogRef.current?.close();
    setAsking(false);
    pendingLeave.current = null;
  }

  function keepEditing() {
    close();
    // Back used up the trap while asking; put it back while the edits remain.
    if (isDirty()) setTrap();
  }

  function leaveWithoutSaving() {
    const leave = pendingLeave.current;
    close();
    leave?.();
  }

  function saveEdits() {
    close();
    // Back used up the trap while asking; the save's own redirect takes the curator on.
    if (save) save();
    else formRef.current?.requestSubmit();
  }

  if (!asking) return null;
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        keepEditing();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-black/10 bg-white p-6 text-left text-zinc-900 shadow-[0_24px_60px_-20px_rgb(20_42_31/0.45)] backdrop:bg-forest-900/50 backdrop:backdrop-blur-sm"
    >
      <h2 id={titleId} className="font-serif text-xl font-semibold text-forest-900">
        Save your changes?
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-zinc-600">
        You changed this form and haven&apos;t saved yet. If you leave without saving, those changes are lost.
      </p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={keepEditing}
          className="rounded-lg px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-forest-700"
        >
          Keep editing
        </button>
        <button
          type="button"
          onClick={leaveWithoutSaving}
          className="rounded-lg border border-red-700 bg-red-50 px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-red-700"
        >
          Leave without saving
        </button>
        <button
          type="button"
          autoFocus
          onClick={saveEdits}
          className="rounded-lg bg-forest-700 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700"
        >
          {saveLabel}
        </button>
      </div>
    </dialog>
  );
}
