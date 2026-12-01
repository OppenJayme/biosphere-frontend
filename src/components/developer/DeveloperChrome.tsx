/**
 * Frame of the restricted Developer interface: a sidebar like the curator workspace's, with only
 * the Developer's three sections (REQ-4.2-08): User Management, AR Management and Audit Logs.
 * There are deliberately no links into curator modules.
 */

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ComponentType, type ReactNode, type SVGProps } from "react";
import { LogoMark } from "@/components/layout/LogoMark";
import { NAV_ACCENTS, type NavAccent } from "@/components/curator/nav-accents";
import { ClipboardIcon, CloseIcon, CubeIcon, MenuIcon, UsersIcon } from "@/components/icons";

type NavItem = {
  label: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  accent: NavAccent;
};

export const DEVELOPER_NAV: NavItem[] = [
  { label: "User Management", href: "/developer", icon: UsersIcon, accent: NAV_ACCENTS.users },
  { label: "AR Management", href: "/developer/ar", icon: CubeIcon, accent: NAV_ACCENTS.exhibits },
  { label: "Audit Logs", href: "/developer/audit-logs", icon: ClipboardIcon, accent: NAV_ACCENTS.audit },
];

/** "/developer" is only User Management itself, not every page under it (such as the password page). */
export function isDeveloperNavActive(href: string, pathname: string) {
  return href === "/developer" ? pathname === "/developer" : pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarContent({ onNavigate, headerAction }: { onNavigate?: () => void; headerAction?: ReactNode }) {
  const pathname = usePathname();

  return (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-black/10 px-5 py-4">
        <Link href="/developer" onClick={onNavigate} className="flex items-center gap-3">
          <LogoMark className="h-8 w-8 shrink-0 text-forest-700" />
          <span className="flex flex-col leading-tight">
            <span className="text-[0.9375rem] font-semibold whitespace-nowrap text-forest-900">BioSphere</span>
            <span className="text-[0.6875rem] whitespace-nowrap text-zinc-500">Restricted Developer Interface</span>
          </span>
        </Link>
        {headerAction}
      </div>

      <nav aria-label="Developer" className="flex-1 overflow-y-auto px-3 py-3">
        <ul className="space-y-0.5">
          {DEVELOPER_NAV.map((item) => {
            const active = isDeveloperNavActive(item.href, pathname);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={`group flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-forest-600 ${
                    active
                      ? "bg-forest-100 font-semibold text-forest-900"
                      : "font-medium text-zinc-700 hover:bg-sage-100 hover:text-forest-800"
                  }`}
                >
                  <item.icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      active ? item.accent.selected : `text-zinc-500 ${item.accent.hover}`
                    }`}
                  />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex items-center gap-2.5 border-t border-black/10 px-5 py-3">
        <LogoMark className="h-8 w-8 shrink-0" />
        <span className="flex flex-col leading-tight">
          <span className="text-xs font-semibold whitespace-nowrap text-forest-900">USC Biological Museum</span>
          <span className="text-[0.6875rem] text-zinc-500">v1.0.0</span>
        </span>
      </div>
    </>
  );
}

export function DeveloperChrome({ account, children }: { account: ReactNode; children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-workspace">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-black/10 bg-white lg:flex">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-black/30"
          />
          <aside className="relative flex h-full w-64 flex-col bg-white shadow-xl">
            <SidebarContent
              onNavigate={() => setMobileOpen(false)}
              headerAction={
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="shrink-0 text-zinc-500"
                >
                  <CloseIcon className="h-5 w-5" />
                </button>
              }
            />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-black/10 bg-white px-5 py-3 lg:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="text-zinc-600 lg:hidden"
          >
            <MenuIcon className="h-6 w-6" />
          </button>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-3">{account}</div>
        </header>
        <main className="flex-1 p-5 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
