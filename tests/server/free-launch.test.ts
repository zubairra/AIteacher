import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const resolveTeacherSessionRequest = vi.fn();
const ensureTeacherTrial = vi.fn();
const reserveLessonChalk = vi.fn();

vi.mock('@/lib/server/auth/session', () => ({
  resolveTeacherSessionRequest,
}));
vi.mock('@/lib/server/billing/store', () => ({
  ensureTeacherTrial,
  reserveLessonChalk,
}));

const teacher = { id: 'teacher-free', name: 'Teacher', email: 't@example.test' };
const OWNER_KEY = 'sk-or-free-launch-secret';

function lessonRequest() {
  return new NextRequest('http://localhost/api/generate/scene-outlines-stream', { method: 'POST' });
}

describe('free launch flag', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is on by default while billing is off and off when billing is on', async () => {
    vi.stubEnv('BILLING_ENABLED', '');
    vi.stubEnv('FREE_LAUNCH', '');
    const { isFreeLaunch } = await import('@/lib/server/free-launch');
    expect(isFreeLaunch()).toBe(true);
    vi.stubEnv('BILLING_ENABLED', 'true');
    expect(isFreeLaunch()).toBe(false);
    vi.stubEnv('FREE_LAUNCH', 'true');
    expect(isFreeLaunch()).toBe(true);
    vi.stubEnv('FREE_LAUNCH', 'false');
    expect(isFreeLaunch()).toBe(false);
  });
});

describe('free launch lesson cap', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.stubEnv('BILLING_ENABLED', 'true');
    vi.stubEnv('FREE_LAUNCH', 'true');
    vi.stubEnv('FREE_LAUNCH_LESSON_DAILY_CAP', '2');
    resolveTeacherSessionRequest.mockResolvedValue(teacher);
    reserveLessonChalk.mockResolvedValue('denied');
    const { resetFreeLessonUsage } = await import('@/lib/server/billing/free-mode');
    resetFreeLessonUsage();
  });

  afterEach(async () => {
    const { resetFreeLessonUsage } = await import('@/lib/server/billing/free-mode');
    resetFreeLessonUsage();
    vi.unstubAllEnvs();
  });

  it('skips chalks and stops at the free lesson cap', async () => {
    const { requireTeacherGeneration } = await import('@/lib/server/auth/generation-access');
    expect(await requireTeacherGeneration(lessonRequest(), { lesson: true })).toBeNull();
    expect(await requireTeacherGeneration(lessonRequest(), { lesson: true })).toBeNull();
    const blocked = await requireTeacherGeneration(lessonRequest(), { lesson: true });
    expect(blocked?.status).toBe(429);
    const body = await blocked!.json();
    expect(body.error).toMatch(/today's free lessons/i);
    expect(body.error).not.toMatch(/chalk|upgrade|api key/i);
    expect(reserveLessonChalk).not.toHaveBeenCalled();
    expect(ensureTeacherTrial).not.toHaveBeenCalled();
  });
});

describe('free launch message cap', () => {
  beforeEach(async () => {
    vi.stubEnv('FREE_LAUNCH', 'true');
    vi.stubEnv('FREE_LAUNCH_MESSAGE_DAILY_CAP', '2');
    const { resetFreeMessageUsage } = await import('@/lib/server/free-launch');
    resetFreeMessageUsage();
  });

  afterEach(async () => {
    const { resetFreeMessageUsage } = await import('@/lib/server/free-launch');
    resetFreeMessageUsage();
    vi.unstubAllEnvs();
  });

  it('counts messages per user and leaves another user alone', async () => {
    const { takeFreeMessageSlot } = await import('@/lib/server/free-launch');
    expect(takeFreeMessageSlot('student-a')).toBe(true);
    expect(takeFreeMessageSlot('student-a')).toBe(true);
    expect(takeFreeMessageSlot('student-a')).toBe(false);
    expect(takeFreeMessageSlot('student-b')).toBe(true);
  });
});

describe('free launch model', () => {
  const getModel = vi.fn((args: Record<string, unknown>) => ({
    model: { id: args.modelId },
    modelInfo: undefined,
  }));

  beforeEach(() => {
    vi.resetModules();
    getModel.mockClear();
    vi.stubEnv('BILLING_ENABLED', '');
    vi.stubEnv('FREE_LAUNCH', '');
    vi.stubEnv('OPENROUTER_API_KEY', OWNER_KEY);
    vi.stubEnv('OPENROUTER_MODELS', 'deepseek/deepseek-v4-pro');
    vi.stubEnv('FREE_LAUNCH_MODEL', 'deepseek/deepseek-v4-flash');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock('@/lib/ai/providers');
    vi.doUnmock('@/lib/server/auth/credential-vault');
    vi.doUnmock('@/lib/server/ssrf-guard');
  });

  it('uses the cheap server model instead of a pricier configured model', async () => {
    vi.doMock('@/lib/server/ssrf-guard', () => ({ validateUrlForSSRF: async () => null }));
    vi.doMock('@/lib/server/auth/credential-vault', () => ({
      resolveTeacherProviderCredential: async () => null,
    }));
    vi.doMock('@/lib/ai/providers', async (importOriginal) => {
      const actual = await importOriginal<typeof import('@/lib/ai/providers')>();
      return { ...actual, getModel };
    });
    const { resolveSignedInTeacherModel } = await import('@/lib/server/resolve-model');
    const resolved = await resolveSignedInTeacherModel('teacher-free');
    expect(resolved.modelId).toBe('deepseek/deepseek-v4-flash');
    expect(resolved.modelString).toBe('openrouter:deepseek/deepseek-v4-flash');
    expect(resolved.apiKey).toBe(OWNER_KEY);
    expect(
      JSON.stringify({ model: resolved.modelString, provider: resolved.providerId }),
    ).not.toContain(OWNER_KEY);
  });

  it('still uses a saved teacher key and that teacher model', async () => {
    vi.doMock('@/lib/server/ssrf-guard', () => ({ validateUrlForSSRF: async () => null }));
    vi.doMock('@/lib/server/auth/credential-vault', () => ({
      resolveTeacherProviderCredential: async () => ({
        providerId: 'openrouter',
        modelId: 'deepseek/deepseek-v4-pro',
        apiKey: 'sk-teacher-saved',
      }),
    }));
    vi.doMock('@/lib/ai/providers', async (importOriginal) => {
      const actual = await importOriginal<typeof import('@/lib/ai/providers')>();
      return { ...actual, getModel };
    });
    const { resolveSignedInTeacherModel } = await import('@/lib/server/resolve-model');
    const resolved = await resolveSignedInTeacherModel('teacher-free');
    expect(resolved.modelId).toBe('deepseek/deepseek-v4-pro');
    expect(resolved.apiKey).toBe('sk-teacher-saved');
    expect(resolved.apiKey).not.toBe(OWNER_KEY);
  });
});
