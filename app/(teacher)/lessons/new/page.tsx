import Link from 'next/link';
import { Sparkles } from 'lucide-react';

import { CreateLessonForm } from '@/components/teacher/CreateLessonForm';
import { UpgradeScreen } from '@/components/teacher/UpgradeScreen';
import { isBillingEnabled } from '@/lib/config/feature-flags';
import { requireTeacherPageSession } from '@/lib/server/auth/session';
import { loadTeacherBillingView } from '@/lib/server/billing/store';

export default async function CreateLessonPage() {
  const user = await requireTeacherPageSession();
  let state: 'open' | 'blocked' | 'unavailable' = 'open';
  if (isBillingEnabled()) {
    state = 'unavailable';
    try {
      state = (await loadTeacherBillingView(user.id)).canStartLesson ? 'open' : 'blocked';
    } catch {
      state = 'unavailable';
    }
  }
  if (state === 'blocked') {
    return (
      <div className="px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <UpgradeScreen />
      </div>
    );
  }
  if (state === 'unavailable') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-base leading-7 text-slate-700">
        Billing status could not be checked. Try again in a moment. Existing lessons are still
        available from Saved lessons.
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-violet-600 dark:text-violet-300">
          Create lesson
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          What are you teaching?
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600 dark:text-slate-300">
          Give the AI a clear lesson brief. It will prepare classroom material for you to review and
          teach.
        </p>
      </div>
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <CreateLessonForm />
      </div>
      <details className="group mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600">
          <Sparkles className="size-5 text-violet-600" aria-hidden="true" />
          More options: Advanced Studio
        </summary>
        <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
          Need multi-agent interactive classrooms, course-material uploads, folders, or classroom
          import? Advanced Studio is part of this workspace and saves to the same lesson library.
        </p>
        <Link
          href="/advanced"
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-violet-200 px-4 text-sm font-semibold text-violet-700 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 dark:border-violet-800 dark:text-violet-200 dark:hover:bg-violet-950/50"
        >
          Open Advanced Studio
        </Link>
      </details>
    </div>
  );
}
