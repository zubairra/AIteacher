import Link from 'next/link';

import { OPENMAIC_REPO_URL } from '@/lib/legal/site';
import { cn } from '@/lib/utils';

export const LEGAL_LINKS = [
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/credits', label: 'Credits' },
  { href: '/licenses', label: 'Third-party licenses' },
] as const;

/** Shared OrbitTeach footer: legal links plus the OpenMAIC acknowledgement. */
export function SiteFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        'border-t border-slate-200 bg-white/80 dark:border-slate-800 dark:bg-slate-950/80',
        className,
      )}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 dark:text-slate-400">
        <p>
          OrbitTeach. Built on{' '}
          <a
            href={OPENMAIC_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="font-medium underline underline-offset-2 hover:text-slate-900 dark:hover:text-white"
          >
            OpenMAIC
          </a>{' '}
          (MIT License).
        </p>
        <nav aria-label="Legal">
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {LEGAL_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-8 items-center rounded hover:text-slate-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 dark:hover:text-white"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}