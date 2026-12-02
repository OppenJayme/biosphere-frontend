/**
 * Tells a curator their account was deactivated while a workspace is open. The backend already
 * refuses every request from an inactive account, but without this the pages just fail to load.
 * Checks on open, every minute, and whenever the tab regains focus. Once the server action reports
 * the account inactive it has already ended the session, so this shows a modal that cannot be
 * dismissed: its only way out is back to the sign-in page.
 */

"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LogoMark } from "@/components/layout/LogoMark";
import { checkAccountStillActive } from "@/features/auth/actions";

const CHECK_INTERVAL_MS = 60_000;
const SIGN_IN_URL = "/login?error=account_inactive";

export function DeactivatedAccountGuard() {
  const [deactivated, setDeactivated] = useState(false);
  const checking = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (deactivated) return;

    const check = () => {
      // Offline or hidden tabs check again when they come back.
      if (checking.current || !navigator.onLine || document.visibilityState === "hidden") return;
      checking.current = true;
      checkAccountStillActive()
        .then((result) => {
          if (result === "inactive") setDeactivated(true);
        })
        .catch(() => undefined)
        .finally(() => {
          checking.current = false;
        });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };

    check();
    const timer = window.setInterval(check, CHECK_INTERVAL_MS);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [deactivated]);

  // showModal() makes the rest of the page inert, so the workspace behind cannot be used.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (deactivated && dialog && !dialog.open) dialog.showModal();
  }, [deactivated]);

  if (!deactivated) return null;

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby={titleId}
      // Escape must not dismiss it: the session has already ended.
      onCancel={(event) => event.preventDefault()}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-black/10 bg-white p-0 text-center text-zinc-900 shadow-[0_24px_60px_-20px_rgb(20_42_31/0.45)] backdrop:bg-forest-900/60 backdrop:backdrop-blur-sm"
    >
      <div className="p-6">
        <LogoMark className="mx-auto h-14 w-14" />
        <h2 id={titleId} className="mt-4 font-serif text-xl font-semibold text-forest-900">
          Your account has been deactivated
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          You have been signed out of BioSphere. Please contact the Department.
        </p>
        {/* A full page load, so nothing from the ended session stays in memory. */}
        <a
          href={SIGN_IN_URL}
          autoFocus
          className="mt-6 inline-flex w-full items-center justify-center rounded-lg bg-forest-700 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-2"
        >
          Back to sign in
        </a>
      </div>
    </dialog>
  );
}
