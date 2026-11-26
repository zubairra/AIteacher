import { readFile } from 'node:fs/promises';
import { describe, expect, test } from 'vitest';

import { firebaseLessonPath } from '@/lib/persistence/firestore-document-store';

describe('Firestore ownership boundaries', () => {
  test('scopes lesson paths by Firebase UID', () => {
    expect(firebaseLessonPath('teacher-a', 'lesson-1')).toBe('users/teacher-a/lessons/lesson-1');
    expect(firebaseLessonPath('teacher-b', 'lesson-1')).toBe('users/teacher-b/lessons/lesson-1');
    expect(firebaseLessonPath('teacher-a', 'lesson-1')).not.toBe(
      firebaseLessonPath('teacher-b', 'lesson-1'),
    );
  });

  test('rules bind user data to request.auth.uid and deny credential browser reads', async () => {
    const rules = await readFile('firestore.rules', 'utf8');
    expect(rules).toContain('request.auth.uid == uid');
    expect(rules).toMatch(/allow read: if signedInAs\(uid\);/);
    expect(rules).toContain('request.resource.data.ownerUid == uid');
    expect(rules).toMatch(
      /match \/providerCredentials\/\{providerId\}[\s\S]*?allow read, write: if false;/,
    );
    expect(rules).toMatch(/match \/settings\/\{settingId\}[\s\S]*?allow read, write: if false;/);
    expect(rules).toContain('match /whiteboards/{boardId}');
    expect(rules).toContain('request.resource.data.payload.size() < 800000');
    expect(rules).toContain('request.resource.data.sceneJson.size() < 800000');
    expect(rules).toContain('request.resource.data.stageJson.size() < 800000');
    expect(rules).toContain('request.resource.data.outlineJson.size() < 800000');
    expect(rules).toContain('match /billing/{docId}');
    expect(rules).toMatch(/match \/billing\/\{docId\}[\s\S]*?allow write: if false;/);
    expect(rules).toContain('match /billingEvents/{eventId}');
    expect(rules).toContain('match /billingIndex/{subscriptionId}');
    expect(rules).toContain('match /schools/{schoolId}');
    expect(rules).toContain('allow read, write: if false;');
    expect(rules).toContain('match /private/{docId}');
    expect(rules).toContain('match /tutorSessions/{sessionId}');
    expect(rules).toContain('match /keys/{messageId}');
    expect(rules).toContain('match /lessonGrants/{grantId}');
    expect(rules).toContain('match /joinCodes/{code}');
    expect(rules).toContain('match /generationUsage/{docId}');
    expect(rules).toMatch(/match \/tutorSessions\/\{sessionId\}[\s\S]*?allow write: if false;/);
  });
});
