import { describe, expect, test } from 'vitest';

import {
  FIRESTORE_DOCUMENT_ENCODING_VERSION,
  MAX_FIRESTORE_JSON_CHARS,
  decodeOutlineFromLessonData,
  decodeSceneDocument,
  decodeStageFromLessonData,
  encodeLessonDocumentPayload,
  encodeSceneDocument,
  tryDecodeSceneDocument,
  tryDecodeStageFromLessonData,
} from '@/lib/persistence/firestore-document-codec';

function containsNestedArray(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((item) => Array.isArray(item) || containsNestedArray(item));
  }
  if (value !== null && typeof value === 'object') {
    return Object.values(value).some(containsNestedArray);
  }
  return false;
}

const sceneWithNestedArrays = {
  id: 'scene-table',
  stageId: 'stage-1',
  title: 'Water cycle',
  order: 2,
  type: 'slide',
  content: {
    type: 'slide',
    canvas: {
      id: 'canvas-1',
      elements: [
        {
          type: 'table',
          id: 'table-1',
          data: {
            cells: [
              [{ text: 'A' }, { text: 'B' }],
              [{ text: 'C' }, { text: 'D' }],
            ],
          },
        },
        {
          type: 'shape',
          id: 'path-1',
          path: [
            [0, 0],
            [10, 5],
            [20, 0],
          ],
        },
      ],
    },
  },
  whiteboards: [
    {
      id: 'wb-1',
      points: [
        [1, 2],
        [3, 4],
      ],
    },
  ],
};

const stageWithNestedArrays = {
  id: 'stage-1',
  name: 'Climate',
  createdAt: 1,
  updatedAt: 2,
  whiteboard: [
    {
      id: 'board-1',
      strokes: [
        [
          [0, 0],
          [4, 8],
        ],
      ],
    },
  ],
};

describe('firestore document codec', () => {
  test('encodes nested-array scene content as a versioned JSON string', () => {
    expect(containsNestedArray(sceneWithNestedArrays)).toBe(true);

    const encoded = encodeSceneDocument(sceneWithNestedArrays);

    expect(encoded.version).toBe(FIRESTORE_DOCUMENT_ENCODING_VERSION);
    expect(encoded.order).toBe(2);
    expect(typeof encoded.sceneJson).toBe('string');
    expect(containsNestedArray(encoded)).toBe(false);
    expect(decodeSceneDocument(encoded)).toEqual(sceneWithNestedArrays);
  });

  test('loads scenes already saved as a raw scene object', () => {
    expect(decodeSceneDocument({ scene: sceneWithNestedArrays })).toEqual(sceneWithNestedArrays);
    expect(tryDecodeSceneDocument({ scene: sceneWithNestedArrays })).toEqual(sceneWithNestedArrays);
  });

  test('tryDecode returns null for malformed scene documents', () => {
    expect(tryDecodeSceneDocument(null)).toBeNull();
    expect(tryDecodeSceneDocument({ sceneJson: '{' })).toBeNull();
    expect(tryDecodeSceneDocument({ sceneJson: '[]' })).toBeNull();
    expect(tryDecodeSceneDocument({ version: 2 })).toBeNull();
  });

  test('encodes lesson stage and outline, and reads both new and legacy docs', () => {
    const outline = { pages: [[{ title: 'Intro' }, { title: 'Quiz' }]] };
    expect(containsNestedArray(stageWithNestedArrays)).toBe(true);
    expect(containsNestedArray(outline)).toBe(true);

    const encoded = encodeLessonDocumentPayload({
      ownerUid: 'teacher-a',
      stage: stageWithNestedArrays,
      outline,
      dslVersion: 'v1',
      summary: { id: 'stage-1', name: 'Climate', sceneCount: 3, createdAt: 1, updatedAt: 2 },
    });

    expect(encoded.version).toBe(FIRESTORE_DOCUMENT_ENCODING_VERSION);
    expect(encoded.ownerUid).toBe('teacher-a');
    expect(containsNestedArray(encoded)).toBe(false);
    expect(decodeStageFromLessonData(encoded)).toEqual(stageWithNestedArrays);
    expect(decodeOutlineFromLessonData(encoded)).toEqual(outline);

    expect(
      decodeStageFromLessonData({
        version: 1,
        ownerUid: 'teacher-a',
        stage: stageWithNestedArrays,
      }),
    ).toEqual(stageWithNestedArrays);
    expect(
      decodeOutlineFromLessonData({
        version: 1,
        outline,
      }),
    ).toEqual(outline);
    expect(decodeOutlineFromLessonData({ outline: null })).toBeUndefined();
    expect(decodeOutlineFromLessonData({ outlineJson: null })).toBeUndefined();
    expect(tryDecodeStageFromLessonData({ name: 'fallback only' })).toBeNull();
  });

  test('rejects payloads that would exceed the Firestore string cap', () => {
    const oversized = { id: 'huge', order: 0, blob: 'x'.repeat(MAX_FIRESTORE_JSON_CHARS) };
    expect(() => encodeSceneDocument(oversized)).toThrow(/too large/i);
  });
});
