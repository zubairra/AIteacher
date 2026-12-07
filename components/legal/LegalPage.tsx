import Link from 'next/link';
import { BookOpen } from 'lucide-react';

import { SiteFooter } from '@/components/site/SiteFooter';

/** Highlighted owner placeholder, e.g. <Placeholder>[CONTACT EMAIL]</Placeholder>. */
export function Placeholder({ children }: { children: React.ReactNode }) {
  return (
    <mark className="rounded bg-amber-100 px-1 font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
      {children}
    </mark>
  );
}

export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8fb] text-slate-950 dark:bg-slate-950 dark:text-slate-50">
      <header className="border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex min-h-16 max-w-4xl items-center px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-600"
          >
            <span className="grid size-10 place-items-center rounded-xl bg-violet-600 text-white shadow-sm">
              <BookOpen className="size-5" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold">OrbitTeach</span>
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {intro ? (
          <div className="mt-3 text-base leading-7 text-slate-600 dark:text-slate-300">{intro}</div>
        ) : null}
        <div className="mt-8 space-y-4 text-base leading-7 text-slate-700 dark:text-slate-300 [&_a]:font-medium [&_a]:text-violet-700 [&_a]:underline dark:[&_a]:text-violet-300 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-slate-950 dark:[&_h2]:text-white [&_li]:ml-5 [&_li]:list-disc [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-slate-200 [&_pre]:bg-white [&_pre]:p-4 [&_pre]:text-xs [&_pre]:leading-5 dark:[&_pre]:border-slate-800 dark:[&_pre]:bg-slate-900">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}