import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { gradeActivity, normalizeAnswer } from '@/lib/student/activity';
import {
  BLANK_ANSWER_ERROR,
  EXAM_OPEN_ERROR,
  findOpenExam,
  replaceTutorMessage,
  submissionIsAllBlank,
} from '@/lib/student/exam';
import { segmentExamMath } from '@/lib/student/exam-math';
import { MemoryStudentStore, seedLesson } from '@/lib/student/memory-store';
import { firstFreeJoinCode } from '@/lib/student/nav';
import { grantIdFor } from '@/lib/server/student/grants';
import { redeemShareToken, shareTeacherLesson } from '@/lib/server/student/sharing';
import {
  examTurnBlock,
  gradeTutorMessage,
  submitTutorTurn,
  toPublicMessage,
} from '@/lib/server/student/tutor-turn';
import type { PublicMessage } from '@/lib/student/types';

function textOf(value: string): string {
  return segmentExamMath(value)
    .filter((segment) => segment.type === 'text')
    .map((segment) => segment.value)
    .join('');
}

function mathOf(value: string) {
  return segmentExamMath(value).filter((segment) => segment.type === 'math');
}

describe('exam math rendering', () => {
  it('renders arithmetic, fractions, algebra, and mixed text', () => {
    const arithmetic = mathOf('What is $2+2=4$?');
    expect(arithmetic).toHaveLength(1);
    expect(arithmetic[0]?.html).toContain('katex');
    expect(textOf('What is $2+2=4$?')).toBe('What is ?');

    const fraction = mathOf('Half is $\\frac{1}{2}$.');
    expect(fraction).toHaveLength(1);
    expect(fraction[0]?.html).toContain('katex');
    expect(fraction[0]?.displayMode).toBe(false);

    const algebra = mathOf('Solve $x^2 + 1 = 0$ for $x$.');
    expect(algebra.length).toBeGreaterThanOrEqual(1);
    expect(algebra.every((segment) => segment.html.includes('katex'))).toBe(true);

    const display = mathOf('$$\\frac{1}{2}$$');
    expect(display).toHaveLength(1);
    expect(display[0]?.displayMode).toBe(true);

    expect(mathOf('\\(a+b\\)')[0]?.displayMode).toBe(false);
    expect(mathOf('\\(a+b\\)')[0]?.html).toContain('katex');
    expect(mathOf('\\[a+b\\]')[0]?.displayMode).toBe(true);
  });

  it('leaves currency, unclosed delimiters, and broken formulas as text', () => {
    const currency = '$5 and $10';
    expect(segmentExamMath(currency)).toEqual([{ type: 'text', value: currency }]);
    expect(segmentExamMath('It costs $5 and $10 today.')).toEqual([
      { type: 'text', value: 'It costs $5 and $10 today.' },
    ]);
    expect(segmentExamMath('\\$5 and \\$10')).toEqual([{ type: 'text', value: '\\$5 and \\$10' }]);

    const unclosed = 'Solve $x = 5';
    expect(segmentExamMath(unclosed)).toEqual([{ type: 'text', value: unclosed }]);
    expect(segmentExamMath('$$\\frac{1}{2}')).toEqual([{ type: 'text', value: '$$\\frac{1}{2}' }]);

    const broken = '$\\frac{$';
    expect(segmentExamMath(broken)).toEqual([{ type: 'text', value: broken }]);
    expect(mathOf(broken)).toHaveLength(0);
  });
});

describe('answer normalization and partial credit', () => {
  it('matches math answers that differ only by spaces or dollar signs', () => {
    expect(normalizeAnswer('x = 5')).toBe(normalizeAnswer('x=5'));
    expect(normalizeAnswer('$x = 5$')).toBe('x=5');
    expect(normalizeAnswer('  X = 5  ')).toBe('x=5');
    const submission = gradeActivity(
      {
        kind: 'short',
        items: [
          { id: 'q1', prompt: 'Solve $x = 5$' },
          { id: 'q2', prompt: 'Half of 2' },
          { id: 'q3', prompt: 'Compute $2+2$' },
        ],
      },
      {
        items: {
          q1: { accept: ['x = 5'], explanation: 'The solution is $x = 5$.' },
          q2: { accept: ['1'], explanation: 'Half of 2 is 1.' },
          q3: { accept: ['4'], explanation: '2 + 2 = 4.' },
        },
      },
      { q1: '$x=5$', q2: '0', q3: '4' },
    );
    expect(submission.results.map((result) => result.correct)).toEqual([true, false, true]);
    expect(submission.correct).toBe(2);
    expect(submission.attempted).toBe(3);
  });

  it('treats an all-blank exam as not ready to score', () => {
    const activity = {
      kind: 'short' as const,
      items: [
        { id: 'q1', prompt: 'One' },
        { id: 'q2', prompt: 'Two' },
      ],
    };
    expect(submissionIsAllBlank(activity, {})).toBe(true);
    expect(submissionIsAllBlank(activity, { q1: '   ', q2: '' })).toBe(true);
    expect(submissionIsAllBlank(activity, { q1: 'x', q2: '' })).toBe(false);
  });
});

describe('class codes', () => {
  it('never returns a code that is already taken', () => {
    expect(firstFreeJoinCode(['AAAAAA', 'BBBBBB'], new Set(['AAAAAA']))).toBe('BBBBBB');
    expect(firstFreeJoinCode(['AAAAAA'], new Set(['AAAAAA']))).toBeNull();
    expect(firstFreeJoinCode([], new Set())).toBeNull();
  });
});

function examReply() {
  return JSON.stringify({
    prose: 'Answer each one.',
    followUps: [],
    concepts: ['algebra'],
    activity: {
      kind: 'short',
      items: [
        {
          id: 'q1',
          prompt: 'Solve $x = 5$',
          accept: ['x=5'],
          explanation: 'The solution is $x = 5$.',
        },
        {
          id: 'q2',
          prompt: 'What is $\\frac{1}{2} + \\frac{1}{2}$?',
          accept: ['1'],
          explanation: 'Two halves make 1.',
        },
        {
          id: 'q3',
          prompt: 'Compute $2+2$',
          accept: ['4'],
          explanation: '$2+2=4$.',
        },
      ],
    },
  });
}

function harness(options?: { exam?: boolean }) {
  const store = new MemoryStudentStore();
  seedLesson(store, 'teacher-a', 'lesson-1', {
    title: 'Algebra',
    subject: 'Maths',
    grade: 'Class 8',
    topic: 'Equations',
    stage: {
      name: 'Algebra',
      teacherLesson: { subject: 'Maths', grade: 'Class 8', topic: 'Equations' },
    },
    scenes: [
      {
        title: 'Intro',
        content: { type: 'slide', canvas: { elements: [{ content: 'x = 5 is a solution' }] } },
      },
    ],
  });
  let calls = 0;
  const model = {
    generate: async (input: { system: string }) => {
      calls += 1;
      if (options?.exam || input.system.includes('Mode: Exam')) return examReply();
      return 'Start with an example.\n<<<FOLLOWUPS>>>\n["Try another?"]';
    },
  };
  let used = 0;
  const reserve = async () => {
    used += 1;
    return {
      ok: true as const,
      release: async () => {
        used -= 1;
      },
    };
  };
  let n = 0;
  return {
    store,
    model,
    reserve,
    used: () => used,
    calls: () => calls,
    newId: (prefix: string) => {
      n += 1;
      return `${prefix}_${String(n).padStart(8, '0')}`;
    },
  };
}

async function granted(kit: ReturnType<typeof harness>) {
  const shared = await shareTeacherLesson(kit.store, {
    teacherUid: 'teacher-a',
    lessonId: 'lesson-1',
    now: 1,
    createToken: () => 'sharetokenvalue0000009',
  });
  expect(shared.ok).toBe(true);
  const grant = await redeemShareToken(kit.store, {
    studentUid: 'student-a',
    token: 'sharetokenvalue0000009',
    now: 2,
  });
  expect(grant?.id).toBe(grantIdFor('teacher-a', 'lesson-1'));
  return grant!.id;
}

describe('exam chat, grading, and empty conversations', () => {
  it('rejects a chat reply while an exam is open without using the model or quota', async () => {
    const kit = harness({ exam: true });
    const grantId = await granted(kit);
    const exam = await submitTutorTurn(
      { store: kit.store, model: kit.model, reserve: kit.reserve, now: () => 10, newId: kit.newId },
      {
        studentUid: 'student-a',
        studentName: 'Amina',
        grantId,
        mode: 'exam',
        text: 'Start the exam',
        clientMessageId: 'clientmsg01',
      },
    );
    expect(exam.ok).toBe(true);
    if (!exam.ok) return;
    const beforeCalls = kit.calls();
    const beforeQuota = kit.used();
    const blocked = await examTurnBlock(kit.store, 'student-a', exam.sessionId);
    expect(blocked?.status).toBe(409);
    expect(blocked?.code).toBe('EXAM_OPEN');
    expect(blocked?.error).toBe(EXAM_OPEN_ERROR);
    const typed = await submitTutorTurn(
      { store: kit.store, model: kit.model, reserve: kit.reserve, now: () => 11, newId: kit.newId },
      {
        studentUid: 'student-a',
        studentName: 'Amina',
        grantId,
        sessionId: exam.sessionId,
        mode: 'exam',
        text: 'x=5',
        clientMessageId: 'clientmsg02',
      },
    );
    expect(typed.ok).toBe(false);
    if (typed.ok) return;
    expect(typed.status).toBe(409);
    expect(typed.error).toBe(EXAM_OPEN_ERROR);
    expect(kit.calls()).toBe(beforeCalls);
    expect(kit.used()).toBe(beforeQuota);
    const messages = await kit.store.listMessages('student-a', exam.sessionId);
    expect(messages).toHaveLength(2);
    expect(findOpenExam(messages)?.id).toBe(exam.assistantMessage.id);
  });

  it('shows a graded exam in the open conversation and gives partial credit', async () => {
    const kit = harness({ exam: true });
    const grantId = await granted(kit);
    const exam = await submitTutorTurn(
      { store: kit.store, model: kit.model, reserve: kit.reserve, now: () => 20, newId: kit.newId },
      {
        studentUid: 'student-a',
        studentName: 'Amina',
        grantId,
        mode: 'exam',
        text: 'Start the exam',
        clientMessageId: 'clientmsg03',
      },
    );
    expect(exam.ok).toBe(true);
    if (!exam.ok) return;

    const blank = await gradeTutorMessage(
      { store: kit.store, now: () => 21 },
      {
        studentUid: 'student-a',
        sessionId: exam.sessionId,
        messageId: exam.assistantMessage.id,
        answers: { q1: '   ', q2: '', q3: ' ' },
      },
    );
    expect(blank.ok).toBe(false);
    if (blank.ok) return;
    expect(blank.status).toBe(400);
    expect(blank.error).toBe(BLANK_ANSWER_ERROR);
    const stillOpen = await kit.store.listMessages('student-a', exam.sessionId);
    expect(
      stillOpen.find((item) => item.id === exam.assistantMessage.id)?.submission,
    ).toBeUndefined();

    const graded = await gradeTutorMessage(
      { store: kit.store, now: () => 22 },
      {
        studentUid: 'student-a',
        sessionId: exam.sessionId,
        messageId: exam.assistantMessage.id,
        answers: { q1: 'x = 5', q2: '0', q3: '$4$' },
      },
    );
    expect(graded.ok).toBe(true);
    if (!graded.ok) return;
    expect(graded.message.submission?.correct).toBe(2);
    expect(graded.message.submission?.attempted).toBe(3);
    expect(graded.message.submission?.results[0]?.feedback).toContain('$x = 5$');

    const reopened = (await kit.store.listMessages('student-a', exam.sessionId)).map(
      toPublicMessage,
    );
    const visible = replaceTutorMessage(reopened, graded.message);
    const card = visible.find((item) => item.id === graded.message.id);
    expect(card?.submission?.correct).toBe(2);
    expect(card?.activity?.items[0]?.prompt).toContain('$x = 5$');
    expect(findOpenExam(visible)).toBeNull();
    expect(await kit.store.getSession('student-a', exam.sessionId)).not.toBeNull();
  });

  it('drops a brand-new conversation when the first turn fails, is capped, or is cancelled', async () => {
    const kit = harness();
    const grantId = await granted(kit);
    const failing = {
      generate: async () => {
        throw new Error('provider down');
      },
    };
    const failed = await submitTutorTurn(
      { store: kit.store, model: failing, reserve: kit.reserve, now: () => 30, newId: kit.newId },
      {
        studentUid: 'student-a',
        studentName: 'Amina',
        grantId,
        mode: 'explain',
        text: 'Hello',
        clientMessageId: 'clientmsg04',
      },
    );
    expect(failed.ok).toBe(false);
    expect(kit.used()).toBe(0);
    expect(await kit.store.listSessions('student-a')).toEqual([]);

    const capped = await submitTutorTurn(
      {
        store: kit.store,
        model: kit.model,
        reserve: async () => ({ ok: false, scope: 'student' }),
        now: () => 31,
        newId: kit.newId,
      },
      {
        studentUid: 'student-a',
        studentName: 'Amina',
        grantId,
        mode: 'explain',
        text: 'Hello again',
        clientMessageId: 'clientmsg05',
      },
    );
    expect(capped.ok).toBe(false);
    if (capped.ok) return;
    expect(capped.status).toBe(429);
    expect(kit.calls()).toBe(0);
    expect(await kit.store.listSessions('student-a')).toEqual([]);

    const signal = AbortSignal.abort();
    const cancelled = await submitTutorTurn(
      {
        store: kit.store,
        model: {
          generate: async () => {
            throw new Error('stopped');
          },
        },
        reserve: kit.reserve,
        now: () => 32,
        newId: kit.newId,
      },
      {
        studentUid: 'student-a',
        studentName: 'Amina',
        grantId,
        mode: 'explain',
        text: 'Stop this',
        clientMessageId: 'clientmsg06',
        signal,
      },
    );
    expect(cancelled.ok).toBe(false);
    if (cancelled.ok) return;
    expect(cancelled.status).toBe(499);
    expect(kit.used()).toBe(0);
    expect(await kit.store.listSessions('student-a')).toEqual([]);
  });

  it('keeps a conversation that already has a tutor reply when a later turn fails', async () => {
    const kit = harness();
    const grantId = await granted(kit);
    const first = await submitTutorTurn(
      { store: kit.store, model: kit.model, reserve: kit.reserve, now: () => 40, newId: kit.newId },
      {
        studentUid: 'student-a',
        studentName: 'Amina',
        grantId,
        mode: 'explain',
        text: 'Explain equations',
        clientMessageId: 'clientmsg07',
      },
    );
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const later = await submitTutorTurn(
      {
        store: kit.store,
        model: {
          generate: async () => {
            throw new Error('provider down');
          },
        },
        reserve: kit.reserve,
        now: () => 41,
        newId: kit.newId,
      },
      {
        studentUid: 'student-a',
        studentName: 'Amina',
        grantId,
        sessionId: first.sessionId,
        mode: 'explain',
        text: 'Say more',
        clientMessageId: 'clientmsg08',
      },
    );
    expect(later.ok).toBe(false);
    const kept = await kit.store.getSession('student-a', first.sessionId);
    expect(kept?.inflightClientMessageId).toBeNull();
    const messages = await kit.store.listMessages('student-a', first.sessionId);
    expect(messages.some((item) => item.role === 'assistant')).toBe(true);
    expect(kit.used()).toBe(1);
  });

  it('replaces the open exam in client state as soon as it is graded', () => {
    const open: PublicMessage = {
      id: 'msg_exam',
      role: 'assistant',
      text: 'Try this.',
      mode: 'exam',
      createdAt: 1,
      activity: { kind: 'short', items: [{ id: 'q1', prompt: 'Solve $x = 5$' }] },
    };
    const graded: PublicMessage = {
      ...open,
      submission: {
        finishedAt: 2,
        correct: 1,
        attempted: 1,
        results: [{ itemId: 'q1', correct: true, feedback: 'The solution is $x = 5$.' }],
      },
    };
    const next = replaceTutorMessage([open], graded);
    expect(next[0]?.submission?.correct).toBe(1);
    expect(next[0]?.activity?.items[0]?.prompt).toContain('$x = 5$');
    expect(findOpenExam(next)).toBeNull();
    const card = readFileSync('components/student/ActivityCard.tsx', 'utf8');
    const chat = readFileSync('components/student/TutorChat.tsx', 'utf8');
    expect(card).toContain('Checking...');
    expect(card).toContain('role="alert"');
    expect(chat).toContain('replaceTutorMessage');
    expect(chat).toContain('exam-open-hint');
  });
});
