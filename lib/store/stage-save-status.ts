export type StageSaveStatusState = 'idle' | 'saving' | 'error';

export interface StageSaveStatus {
  state: StageSaveStatusState;
  stageId: string | null;
  message?: string;
}

const listeners = new Set<(status: StageSaveStatus) => void>();

let current: StageSaveStatus = { state: 'idle', stageId: null };

export function getStageSaveStatus(): StageSaveStatus {
  return current;
}

export function subscribeStageSaveStatus(listener: (status: StageSaveStatus) => void): () => void {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}

export function reportStageSaveStatus(status: StageSaveStatus): void {
  current = status;
  for (const listener of listeners) listener(current);
}
