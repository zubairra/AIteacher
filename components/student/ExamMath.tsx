'use client';

import { segmentExamMath } from '@/lib/student/exam-math';

/** Render exam copy. Math HTML comes only from KaTeX; everything else is text. */
export function ExamMathText({ text }: { text: string }) {
  const segments = segmentExamMath(text);
  return (
    <>
      {segments.map((segment, index) =>
        segment.type === 'text' ? (
          <span key={index} className="whitespace-pre-wrap break-words">
            {segment.value}
          </span>
        ) : (
          <span
            key={index}
            className={
              segment.displayMode
                ? 'my-1 block max-w-full overflow-x-auto'
                : 'mx-0.5 inline-block max-w-full overflow-x-auto align-middle'
            }
            dangerouslySetInnerHTML={{ __html: segment.html }}
          />
        ),
      )}
    </>
  );
}
