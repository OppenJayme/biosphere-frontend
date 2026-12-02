import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { Geist, Playfair_Display } from "next/font/google";
import Link from "next/link";
import { InactivityGuard } from "@/components/auth/InactivityGuard";
import { DeveloperChrome } from "@/components/developer/DeveloperChrome";
import { AppToaster } from "@/components/ui/toast";
import { RequiredFieldWatcher } from "@/components/ui/RequiredFieldWatcher";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { signOut } from "@/features/auth/actions";
import { getDeveloperAccess } from "@/features/developer/session";
import "../globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const playfairDisplay = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Developer Interface",
    template: "%s | BioSphere Developer",
  },
  description: "Restricted BioSphere technical interface for curator provisioning and AR asset deployment.",
  robots: { index: false, follow: false },
};

// The sidebar holds only the Developer's own sections (DeveloperChrome); there are no links into
// curator modules (REQ-4.2-08).
export default async function DeveloperLayout({ children }: { children: ReactNode }) {
  const access = await getDeveloperAccess();
  if (access.state === "signed-out") redirect("/login?from=/developer");
  if (access.state === "not-developer") redirect("/dashboard");

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${playfairDisplay.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-workspace font-sans text-zinc-900">
        <InactivityGuard />
        <AppToaster />
        <RequiredFieldWatcher />
        <DeveloperChrome
          account={
            <>
              {access.state === "developer" && (
                <p className="text-right text-xs">
                  <span className="block font-semibold text-zinc-900">{access.profile.fullName}</span>
                  <span className="text-zinc-500">Developer</span>
                </p>
              )}
              <Link
                href="/developer/password"
                className="rounded-lg border border-zinc-400 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-700"
              >
                Change password
              </Link>
              <form action={signOut}>
                <ConfirmButton
                  label="Sign out"
                  question="Sign out of BioSphere?"
                  detail="You will need to sign in again to continue."
                  confirmLabel="Sign out"
                  pendingLabel="Signing out…"
                  className="rounded-lg border border-zinc-400 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-700"
                />
              </form>
            </>
          }
        >
          {access.state === "developer" ? (
            children
          ) : (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              Your account could not be verified with the BioSphere backend. Reload the page or try again later.
            </p>
          )}
        </DeveloperChrome>
      </body>
    </html>
  );
}
