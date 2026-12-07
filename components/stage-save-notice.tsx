'use client';

import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useI18n } from '@/lib/hooks/use-i18n';
import { subscribeStageSaveStatus } from '@/lib/store/stage-save-status';

const TOAST_ID = 'stage-save';
const SAVING_TOAST_DELAY_MS = 700;

/**
 * Shows a save toast while stage persistence is in flight, and replaces it
 * with an error if the write fails — instead of leaving a spinner up forever.
 */
export function StageSaveNotice() {
  const { t } = useI18n();
  const delayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sawErrorRef = useRef(false);

  useEffect(() => {
    const text = (key: string, fallback: string) => {
      const value = t(key);
      return !value || value === key ? fallback : value;
    };

    const clearDelay = () => {
      if (delayRef.current) {
        clearTimeout(delayRef.current);
        delayRef.current = null;
      }
    };

    return subscribeStageSaveStatus((status) => {
      if (status.state === 'saving') {
        if (delayRef.current) return;
        delayRef.current = setTimeout(() => {
          delayRef.current = null;
          toast.loading(text('workspace.savingChanges', 'Saving changes…'), {
            id: TOAST_ID,
            duration: Infinity,
          });
        }, SAVING_TOAST_DELAY_MS);
        return;
      }

      clearDelay();

      if (status.state === 'error') {
        sawErrorRef.current = true;
        toast.error(text('workspace.autoSaveFailed', "Couldn't save your changes. We'll retry."), {
          id: TOAST_ID,
          duration: 8000,
        });
        return;
      }

      if (sawErrorRef.current) {
        sawErrorRef.current = false;
        toast.success(text('workspace.autoSaved', 'Saved'), { id: TOAST_ID, duration: 2500 });
        return;
      }

      toast.dismiss(TOAST_ID);
    });
  }, [t]);

  return null;
}
