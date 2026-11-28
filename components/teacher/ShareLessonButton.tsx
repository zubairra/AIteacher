'use client';

import { useState } from 'react';
import { Check, Copy, Loader2, Share2 } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type ShareResult = { joinCode: string; path: string; title: string };

/**
 * Creates (or reuses) a class code for one lesson through
 * POST /api/teacher/lessons/[id]/share and shows the code and link in a dialog.
 */
export function ShareLessonButton({ lessonId }: { lessonId: string }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [share, setShare] = useState<ShareResult | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  async function shareLesson() {
    setOpen(true);
    if (pending || share) return;
    setPending(true);
    setError(null);
    setCopied(null);
    try {
      const response = await fetch(`/api/teacher/lessons/${encodeURIComponent(lessonId)}/share`, {
        method: 'POST',
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok) {
        setError(
          response.status === 401
            ? 'Your session has expired. Sign in again to share this lesson.'
            : body?.error || 'This lesson could not be shared. Try again.',
        );
        return;
      }
      setShare({ joinCode: body.joinCode, path: body.path, title: body.title });
    } catch {
      setError('This lesson could not be shared. Check your connection and try again.');
    } finally {
      setPending(false);
    }
  }

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
    } catch {
      setCopied(null);
      setError('Copying is blocked in this browser. Select the text and copy it instead.');
    }
  }

  const link =
    share && typeof window !== 'undefined' ? `${window.location.origin}${share.path}` : share?.path;

  return (
    <>
      <button
        type="button"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-violet-200 bg-white px-3 text-sm font-semibold text-violet-700 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 dark:border-violet-800 dark:bg-transparent dark:text-violet-200 dark:hover:bg-violet-950/50"
        onClick={() => void shareLesson()}
        aria-haspopup="dialog"
      >
        <Share2 className="size-4" aria-hidden="true" />
        Share
        <span className="sr-only"> with students</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Share with students</DialogTitle>
            <DialogDescription>
              Students sign in with a student account, then enter the class code at Join lesson
              or open the link.
            </DialogDescription>
          </DialogHeader>
          {pending ? (
            <p className="flex items-center gap-2 text-sm text-slate-600" role="status">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Creating a class code…
            </p>
          ) : null}
          {error ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-red-700 dark:text-red-300" role="alert">
                {error}
              </p>
              {!share ? (
                <button
                  type="button"
                  className="min-h-10 rounded-lg bg-violet-600 px-4 text-sm font-semibold text-white hover:bg-violet-700"
                  onClick={() => {
                    setError(null);
                    void shareLesson();
                  }}
                >
                  Try again
                </button>
              ) : null}
            </div>
          ) : null}
          {share && link ? (
            <div className="space-y-4" role="status">
              <p className="font-semibold">{share.title}</p>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                  Class code
                </p>
                <p className="mt-1 font-mono text-3xl font-bold tracking-[0.3em]">
                  {share.joinCode}
                </p>
              </div>
              <p className="break-all rounded-lg bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                {link}
              </p>
              <div className="flex flex-wrap gap-2">
                <CopyButton
                  label="Copy code"
                  done={copied === 'code'}
                  onClick={() => void copy(share.joinCode, 'code')}
                />
                <CopyButton
                  label="Copy link"
                  done={copied === 'link'}
                  onClick={() => void copy(link, 'link')}
                />
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function CopyButton({
  label,
  done,
  onClick,
}: {
  label: string;
  done: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-sm font-semibold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 dark:border-slate-700 dark:hover:bg-slate-800"
    >
      {done ? (
        <Check className="size-4 text-green-600" aria-hidden="true" />
      ) : (
        <Copy className="size-4" aria-hidden="true" />
      )}
      {done ? 'Copied' : label}
    </button>
  );
}