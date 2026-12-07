import { isBillingEnabled } from '@/lib/config/feature-flags';
import { parseDailyCap } from '@/lib/student/quota';

/** Cheap OpenRouter model used when a signed-in user has not saved their own key. */
export const DEFAULT_FREE_LAUNCH_MODEL = 'deepseek/deepseek-v4-flash';

export const DEFAULT_FREE_LAUNCH_LESSON_CAP = 30;
export const DEFAULT_FREE_LAUNCH_MESSAGE_CAP = 80;

export const FREE_LAUNCH_LESSON_LIMIT_MESSAGE =
  "You've used today's free lessons. Try again tomorrow. Lessons you already saved can still be opened and taught.";

export const FREE_LAUNCH_MESSAGE_LIMIT_MESSAGE =
  "You've used today's free messages. Try again tomorrow. Saved lessons and conversations are still available.";

/**
 * Free launch is on unless FREE_LAUNCH is "false" or "0".
 * When the variable is unset, it is on only while billing is off.
 * FREE_LAUNCH=false restores plan and chalk checks when billing is on,
 * and the previous lesson cap when billing is off.
 */
export function isFreeLaunch(): boolean {
  const raw = process.env.FREE_LAUNCH?.trim();
  if (raw === 'false' || raw === '0') return false;
  if (raw === 'true' || raw === '1') return true;
  return !isBillingEnabled();
}

export function freeLaunchModelId(): string {
  const raw = process.env.FREE_LAUNCH_MODEL?.trim();
  return raw || DEFAULT_FREE_LAUNCH_MODEL;
}

export function freeLaunchLessonDailyCap(): number {
  return parseDailyCap(process.env.FREE_LAUNCH_LESSON_DAILY_CAP, DEFAULT_FREE_LAUNCH_LESSON_CAP);
}

export function freeLaunchMessageDailyCap(): number {
  return parseDailyCap(process.env.FREE_LAUNCH_MESSAGE_DAILY_CAP, DEFAULT_FREE_LAUNCH_MESSAGE_CAP);
}

/**
 * Server OpenRouter credential for free launch. Returns null when the key is
 * missing. Callers must not log the key or put it in an error string.
 */
const messageUsage = new Map<string, { day: string; count: number }>();

function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** True when this user still has a free-launch message for the UTC day. */
export function takeFreeMessageSlot(uid: string, now = Date.now()): boolean {
  const cap = freeLaunchMessageDailyCap();
  if (cap === 0) return true;
  const day = utcDay(now);
  if (messageUsage.size > 5000) {
    for (const [key, entry] of messageUsage) {
      if (entry.day !== day) messageUsage.delete(key);
    }
  }
  const current = messageUsage.get(uid);
  if (!current || current.day !== day) {
    messageUsage.set(uid, { day, count: 1 });
    return true;
  }
  if (current.count >= cap) return false;
  current.count += 1;
  return true;
}

export function resetFreeMessageUsage(): void {
  messageUsage.clear();
}

export function freeLaunchServerModel(): {
  modelString: string;
  apiKey: string;
  baseUrl: string;
} | null {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) return null;
  const baseUrl = process.env.OPENROUTER_BASE_URL?.trim() || 'https://openrouter.ai/api/v1';
  return {
    modelString: `openrouter:${freeLaunchModelId()}`,
    apiKey,
    baseUrl,
  };
}
