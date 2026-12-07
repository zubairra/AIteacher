import Link from 'next/link';
import { BookOpen } from 'lucide-react';

/** Slim OrbitTeach bar for full-screen classroom and generation views. */
export function OrbitTeachBar({ backHref, backLabel }: { backHref: string; backLabel: string }) {
  return (
    <header className="sticky top-0 z-50 flex min-h-12 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 text-slate-950">
      <Link
        href="/"
        className="inline-flex min-h-10 items-center gap-2 rounded-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
      >
        <span className="grid size-8 place-items-center rounded-lg bg-violet-600 text-white">
          <BookOpen className="size-4" aria-hidden="true" />
        </span>
        OrbitTeach
      </Link>
      <Link
        href={backHref}
        className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold text-violet-700 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
      >
        {backLabel}
      </Link>
    </header>
  );
}
