import Link from "next/link";
import type { ComponentType, SVGProps } from "react";
import { CalendarIcon, CheckIcon, CubeIcon, MailIcon, PawIcon } from "@/components/icons";
import type { AttentionItem } from "@/features/dashboard/types";

type Tone = { icon: ComponentType<SVGProps<SVGSVGElement>>; card: string; iconColor: string };

// Each task wears the colour and icon of the sidebar destination it leads to (see nav-accents.ts),
// on a light tint so the dark text stays easy to read (curator feedback, 2026-11-29). Full class
// names so Tailwind finds them.
const TONES: Record<string, Tone> = {
  inquiries: { icon: MailIcon, card: "border-blue-200 bg-blue-50", iconColor: "text-blue-600" },
  visits: { icon: CalendarIcon, card: "border-violet-200 bg-violet-50", iconColor: "text-violet-600" },
  uncataloged: { icon: PawIcon, card: "border-amber-200 bg-amber-50", iconColor: "text-amber-700" },
  duplicates: { icon: PawIcon, card: "border-amber-200 bg-amber-50", iconColor: "text-amber-700" },
  qr: { icon: CubeIcon, card: "border-teal-200 bg-teal-50", iconColor: "text-teal-700" },
};
const FALLBACK_TONE: Tone = { icon: CheckIcon, card: "border-zinc-200 bg-zinc-50", iconColor: "text-zinc-600" };

/** "Needs your attention": one sentence and one button per waiting task. */
export function AttentionList({ items }: { items: AttentionItem[] }) {
  if (items.length === 0) {
    return (
      <p className="flex items-center gap-2 py-4 text-sm text-zinc-600">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest-100 text-forest-700">
          <CheckIcon className="h-3.5 w-3.5" />
        </span>
        Nothing is waiting for you right now.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {items.map((item) => {
        const tone = TONES[item.key] ?? FALLBACK_TONE;
        const Icon = tone.icon;
        return (
          <li
            key={item.key}
            className={`flex items-center justify-between gap-4 rounded-lg border px-3 py-2.5 ${tone.card}`}
          >
            <p className="flex min-w-0 items-center gap-2.5 text-sm text-zinc-900">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white">
                <Icon aria-hidden className={`h-4 w-4 ${tone.iconColor}`} />
              </span>
              {item.text}
            </p>
            <Link
              href={item.href}
              className="shrink-0 rounded-lg border border-forest-700 bg-forest-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-forest-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700"
            >
              {item.action}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
