import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement('a', { ...props, href }, children),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/advanced',
  useRouter: () => ({ replace: () => undefined, refresh: () => undefined }),
}));

import { SiteFooter } from '@/components/site/SiteFooter';
import { TeacherShell } from '@/components/teacher/TeacherShell';
import { OPENMAIC_MIT_LICENSE } from '@/lib/legal/site';
import { STUDENT_NAV } from '@/lib/student/nav';
import { isRetryableLlmError } from '@/lib/ai/llm';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('one OrbitTeach workspace', () => {
  it('shows Advanced Studio as a tab in the OrbitTeach shell with legal links', () => {
    const html = renderToStaticMarkup(
      // eslint-disable-next-line react/no-children-prop
      createElement(TeacherShell, {
        teacherName: 'Teacher A',
        teacherEmail: 'a@example.test',
        billingEnabled: false,
        children: 'Studio',
      }),
    );
    expect(html).toContain('OrbitTeach');
    expect(html).not.toContain('SmartBoard');
    expect(html).toContain('href="/advanced"');
    expect(html).toContain('Advanced Studio');
    for (const href of ['/terms', '/privacy', '/credits', '/licenses']) {
      expect(html).toContain(`href="${href}"`);
    }
  });

  it('credits OpenMAIC in the footer', () => {
    const html = renderToStaticMarkup(createElement(SiteFooter));
    expect(html).toContain('OpenMAIC');
    expect(html).toContain('MIT License');
  });

  it('keeps the license page text identical to the repository LICENSE', () => {
    const file = readFileSync(join(process.cwd(), 'LICENSE'), 'utf8').replace(/\r\n/g, '\n');
    expect(OPENMAIC_MIT_LICENSE.trim()).toBe(file.trim());
  });

  it('gives students a Join lesson entry', () => {
    expect(STUDENT_NAV.map((item) => item.href)).toContain('/learn/join');
  });
});

describe('isRetryableLlmError', () => {
  it('does not retry aborts or permanent client errors', () => {
    expect(isRetryableLlmError(Object.assign(new Error('x'), { name: 'AbortError' }))).toBe(false);
    expect(isRetryableLlmError({ statusCode: 401 })).toBe(false);
    expect(isRetryableLlmError({ statusCode: 400 })).toBe(false);
    expect(isRetryableLlmError({ isRetryable: false, statusCode: 500 })).toBe(false);
  });

  it('retries transient failures', () => {
    expect(isRetryableLlmError({ statusCode: 429 })).toBe(true);
    expect(isRetryableLlmError({ statusCode: 503 })).toBe(true);
    expect(isRetryableLlmError(new Error('socket hang up'))).toBe(true);
  });
});