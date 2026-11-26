/**
 * Firestore rejects nested arrays (an array that directly contains another
 * array). Slide tables, drawing paths, and point lists routinely produce that
 * shape, which makes WriteBatch.set() throw and leaves the editor unsaved.
 *
 * Encode scene / stage / outline payloads as a versioned JSON string so the
 * stored document is a flat map of scalars, and decode on read. Documents that
 * already stored the object under `scene` or `stage` keep loading as-is.
 */

export const FIRESTORE_DOCUMENT_ENCODING_VERSION = 2;

/** Stay under Firestore's 1 MB document limit; matches the whiteboard page cap. */
export const MAX_FIRESTORE_JSON_CHARS = 800_000;

export interface EncodedSceneDocument {
  version: typeof FIRESTORE_DOCUMENT_ENCODING_VERSION;
  sceneJson: string;
  order: number;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseJsonField(raw: unknown, label: string): unknown {
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new Error(`Invalid ${label}`);
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`Invalid ${label}`);
  }
}

function stringifyField(value: unknown, label: string): string {
  const json = JSON.stringify(value);
  if (json.length >= MAX_FIRESTORE_JSON_CHARS) {
    throw new Error(`${label} is too large to save.`);
  }
  return json;
}

export function encodeSceneDocument(scene: unknown): EncodedSceneDocument {
  const record = asRecord(scene);
  const order =
    typeof record?.order === 'number' && Number.isFinite(record.order) ? record.order : 0;
  return {
    version: FIRESTORE_DOCUMENT_ENCODING_VERSION,
    sceneJson: stringifyField(scene, 'This page'),
    order,
  };
}

export function decodeSceneDocument(data: unknown): unknown {
  const record = asRecord(data);
  if (!record) throw new Error('Invalid scene document');
  if (typeof record.sceneJson === 'string') {
    const parsed = parseJsonField(record.sceneJson, 'scene document');
    if (!asRecord(parsed)) throw new Error('Invalid scene document');
    return parsed;
  }
  if (asRecord(record.scene)) return record.scene;
  throw new Error('Invalid scene document');
}

export function tryDecodeSceneDocument(data: unknown): unknown | null {
  try {
    return decodeSceneDocument(data);
  } catch {
    return null;
  }
}

export function encodeJsonField(value: unknown, label: string): string {
  return stringifyField(value, label);
}

export function decodeStageFromLessonData(data: unknown): unknown {
  const record = asRecord(data);
  if (!record) throw new Error('Invalid lesson document');
  if (typeof record.stageJson === 'string') {
    const parsed = parseJsonField(record.stageJson, 'lesson stage');
    if (!asRecord(parsed)) throw new Error('Invalid lesson document');
    return parsed;
  }
  if (asRecord(record.stage)) return record.stage;
  throw new Error('Invalid lesson document');
}

export function tryDecodeStageFromLessonData(data: unknown): unknown | null {
  try {
    return decodeStageFromLessonData(data);
  } catch {
    return null;
  }
}

export function decodeOutlineFromLessonData(data: unknown): unknown | undefined {
  const record = asRecord(data);
  if (!record) return undefined;
  if (Object.prototype.hasOwnProperty.call(record, 'outlineJson')) {
    if (record.outlineJson === null || record.outlineJson === undefined) return undefined;
    const parsed = parseJsonField(record.outlineJson, 'lesson outline');
    return parsed === null ? undefined : parsed;
  }
  if (record.outline !== null && record.outline !== undefined) return record.outline;
  return undefined;
}

export function encodeLessonDocumentPayload(input: {
  ownerUid: string;
  stage: unknown;
  outline: unknown;
  dslVersion?: string | null;
  summary: object;
}): Record<string, unknown> {
  return {
    version: FIRESTORE_DOCUMENT_ENCODING_VERSION,
    ownerUid: input.ownerUid,
    stageJson: stringifyField(input.stage, 'This lesson'),
    outlineJson:
      input.outline === null || input.outline === undefined
        ? null
        : stringifyField(input.outline, 'This lesson outline'),
    dslVersion: input.dslVersion ?? null,
    ...input.summary,
  };
}
