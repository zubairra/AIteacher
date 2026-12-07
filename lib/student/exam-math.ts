import { renderLatexToHtml } from '@/lib/quiz/math-text';
import { isSingleDollarMath, singleDollarMathSource } from '@/lib/workbench/markdown-math';

export type ExamMathSegment =
  | { type: 'text'; value: string }
  | { type: 'math'; html: string; displayMode: boolean };

interface Opener {
  open: string;
  close: string;
  display: boolean;
  single: boolean;
}

const OPENERS: Opener[] = [
  { open: '$$', close: '$$', display: true, single: false },
  { open: '\\[', close: '\\]', display: true, single: false },
  { open: '\\(', close: '\\)', display: false, single: false },
  { open: '$', close: '$', display: false, single: true },
];

/**
 * Split exam text into literal runs and KaTeX HTML.
 * Single-dollar spans use the Markdown math/currency check. Unclosed delimiters
 * and formulas KaTeX rejects stay as the original characters.
 */
export function segmentExamMath(value: string): ExamMathSegment[] {
  if (!value) return [{ type: 'text', value: '' }];
  const segments: ExamMathSegment[] = [];
  let cursor = 0;

  while (cursor < value.length) {
    const opening = findNextOpener(value, cursor);
    if (!opening) {
      segments.push({ type: 'text', value: value.slice(cursor) });
      break;
    }
    if (opening.index > cursor) {
      segments.push({ type: 'text', value: value.slice(cursor, opening.index) });
    }

    const mathStart = opening.index + opening.opener.open.length;
    const closeIndex = findUnescaped(value, opening.opener.close, mathStart);
    if (closeIndex === -1) {
      segments.push({ type: 'text', value: value.slice(opening.index) });
      break;
    }

    const rawInner = value.slice(mathStart, closeIndex);
    const end = closeIndex + opening.opener.close.length;
    const nextCharacter = end < value.length ? value.charAt(end) : '';
    if (opening.opener.single && !isSingleDollarMath(rawInner, nextCharacter)) {
      segments.push({ type: 'text', value: opening.opener.open });
      cursor = opening.index + opening.opener.open.length;
      continue;
    }

    const latex = opening.opener.single ? singleDollarMathSource(rawInner).trim() : rawInner.trim();
    const html = latex ? renderLatexToHtml(latex, opening.opener.display) : null;
    if (!html) {
      segments.push({ type: 'text', value: value.slice(opening.index, end) });
      cursor = end;
      continue;
    }
    segments.push({ type: 'math', html, displayMode: opening.opener.display });
    cursor = end;
  }

  return mergeText(segments);
}

function findNextOpener(value: string, start: number): { index: number; opener: Opener } | null {
  let best: { index: number; opener: Opener } | null = null;
  for (const opener of OPENERS) {
    const index = findUnescaped(value, opener.open, start);
    if (index === -1) continue;
    if (
      !best ||
      index < best.index ||
      (index === best.index && opener.open.length > best.opener.open.length)
    ) {
      best = { index, opener };
    }
  }
  return best;
}

function findUnescaped(value: string, search: string, start: number): number {
  let index = value.indexOf(search, start);
  while (index !== -1) {
    if (!isEscaped(value, index)) return index;
    index = value.indexOf(search, index + search.length);
  }
  return -1;
}

function isEscaped(value: string, index: number): boolean {
  let slashes = 0;
  for (let i = index - 1; i >= 0 && value[i] === '\\'; i -= 1) slashes += 1;
  return slashes % 2 === 1;
}

function mergeText(segments: ExamMathSegment[]): ExamMathSegment[] {
  const merged: ExamMathSegment[] = [];
  for (const segment of segments) {
    const last = merged[merged.length - 1];
    if (segment.type === 'text' && last?.type === 'text') last.value += segment.value;
    else if (segment.type === 'text' && segment.value === '') continue;
    else merged.push(segment);
  }
  return merged.length > 0 ? merged : [{ type: 'text', value: '' }];
}
