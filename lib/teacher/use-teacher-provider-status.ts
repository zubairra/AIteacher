'use client';

import { useEffect, useState } from 'react';

export type TeacherProviderStatus = 'unknown' | 'saved' | 'missing' | 'error';

/**
 * Reads whether this teacher has a server-saved provider key.
 * The pill shows only a masked suffix. The key itself stays on the server.
 */
export function useTeacherProviderStatus(): {
  status: TeacherProviderStatus;
  suffix: string | null;
} {
  const [status, setStatus] = useState<TeacherProviderStatus>('unknown');
  const [suffix, setSuffix] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/teacher/providers')
      .then(async (response) => {
        if (!response.ok) throw new Error('status');
        return (await response.json()) as {
          credentials?: { configured?: boolean; maskedSuffix?: string }[];
        };
      })
      .then((body) => {
        if (cancelled) return;
        const saved = body.credentials?.find((item) => item.configured && item.maskedSuffix);
        if (saved?.maskedSuffix) {
          setStatus('saved');
          setSuffix(saved.maskedSuffix);
          return;
        }
        setStatus('missing');
        setSuffix(null);
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { status, suffix };
}
