import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { ShareLessonButton } from '@/components/teacher/ShareLessonButton';
import { interpretTutorOutput } from '@/lib/student/interpret';
import { lessonPath } from '@/lib/student/nav';
import { createTeacherGenerationSession } from '@/lib/teacher/generation-session';

describe('one OrbitTeach product', () => {
  it('opens a saved conversation from the lesson path', () => {
    expect(lessonPath('a'.repeat(32))).toBe(`/learn/lessons/${'a'.repeat(32)}`);
    expect(lessonPath('a'.repeat(32), 'ses_abcdefgh')).toBe(
      `/learn/lessons/${'a'.repeat(32)}?session=ses_abcdefgh`,
    );
    expect(lessonPath('a'.repeat(32), 'not-a-session')).toBe(`/learn/lessons/${'a'.repeat(32)}`);
  });

  it('shows an enabled Share with students control', () => {
    const html = renderToStaticMarkup(createElement(ShareLessonButton, { lessonId: 'lesson-1' }));
    expect(html).toContain('Share with students');
    expect(html).not.toMatch(/\sdisabled(?:=|>|\s)/);
    expect(html).toContain('bg-violet-600');
  });

  it('carries Interactive Mode into the normal lesson generator', async () => {
    const session = await createTeacherGenerationSession(
      {
        subject: 'Maths',
        grade: 'Class 8',
        topic: 'Equations',
        durationMinutes: 40,
        curriculum: 'Not specified',
        teachingStyle: 'balanced',
      },
      [],
      { interactiveMode: true },
    );
    expect(session.requirements.interactiveMode).toBe(true);
    expect(session.requirements.generationMode).toBe('teacher-led');
  });

  it('maps multiple-choice items even when the model calls them short', () => {
    const interpreted = interpretTutorOutput(
      'practice',
      JSON.stringify({
        prose: 'Try this.',
        activity: {
          kind: 'short',
          items: [
            {
              id: 'q1',
              prompt: 'Which is even?',
              options: [
                { id: 'A', text: '3' },
                { id: 'B', text: '4' },
              ],
              accept: ['B'],
              explanation: '4 is even.',
            },
          ],
        },
      }),
      'Numbers',
    );
    expect(interpreted.ok).toBe(true);
    if (!interpreted.ok) return;
    expect(interpreted.activity?.kind).toBe('mcq');
    expect(interpreted.activity?.items[0]?.options?.[1]?.text).toBe('4');
  });

  it('does not present a short-answer question as multiple choice when it has no options', () => {
    const interpreted = interpretTutorOutput(
      'practice',
      JSON.stringify({
        prose: 'Try this.',
        activity: {
          kind: 'mcq',
          items: [{ id: 'q1', prompt: 'Name an even number.', accept: ['2'], explanation: '2.' }],
        },
      }),
      'Numbers',
    );
    expect(interpreted.ok).toBe(true);
    if (!interpreted.ok) return;
    expect(interpreted.activity?.kind).toBe('short');
  });
});
