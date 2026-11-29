import type { PublicActivity, PublicMessage } from './types';

export const EXAM_OPEN_ERROR = 'Answer in the exam card before sending another message.';
export const BLANK_ANSWER_ERROR = 'Write an answer before checking.';
export const EXAM_OPEN_HINT =
  'An exam is open. Answer it in the exam card. A chat message is not sent to Orbit.';

export type GradeOutcome = { ok: true; message: PublicMessage } | { ok: false; error: string };

interface ExamMessage {
  role: string;
  mode: string;
  activity?: unknown;
  submission?: unknown;
}

/** The latest assistant exam that has not been checked yet. */
export function findOpenExam<T extends ExamMessage>(messages: readonly T[]): T | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (
      message &&
      message.role === 'assistant' &&
      message.mode === 'exam' &&
      message.activity &&
      !message.submission
    ) {
      return message;
    }
  }
  return null;
}

/** True when every scored item was left empty. Flashcards are not scored this way. */
export function submissionIsAllBlank(
  activity: PublicActivity,
  answers: Record<string, string>,
): boolean {
  if (activity.kind === 'flashcards' || activity.items.length === 0) return false;
  return activity.items.every((item) => {
    const given = answers[item.id];
    return typeof given !== 'string' || given.trim() === '';
  });
}

/** Replace one chat message in client state. Leaves the list alone when the id is missing. */
export function replaceTutorMessage<T extends { id: string }>(
  messages: readonly T[],
  next: T,
): T[] {
  const index = messages.findIndex((item) => item.id === next.id);
  if (index < 0) return [...messages];
  const copy = [...messages];
  copy[index] = next;
  return copy;
}
