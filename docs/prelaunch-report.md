# OrbitTeach prelaunch report

This report covers the student-tutor branch `cursor/student-tutor-f206` after the exam fixes in this change. Nothing here was deployed. Firestore rules were not published. Billing was not changed. The session cookie name `smartboard_firebase_session` and the credential prefix `smartboard-ai|` were left as they are.

Dates below are 29 November 2026. Commands were run in this environment with Node 22.23.4 and pnpm 10.28.0. There is no real AI key here. Tutor tests use an in-memory store and a mock model.

## Initial status

Recorded before any edit in this change.

| Check | Result |
| --- | --- |
| Typecheck | PASS. `NODE_OPTIONS=--max-old-space-size=4096 pnpm exec tsc --noEmit --pretty false --incremental false` exited 0 with no diagnostics. An earlier attempt run at the same time as lint was killed by the Node heap limit. That run produced no type errors. |
| Lint | PASS with warnings. `pnpm lint` exited 0. 0 errors, 20 warnings, all in files this change does not touch (unused vars, hook dependencies, anonymous default exports). |
| Unit tests | 6 failed, 8,975 passed, 105 skipped. 812 files: 2 failed, 798 passed, 12 skipped. `pnpm exec vitest run --maxWorkers=2`. Duration 230.40s. |
| Production build | PASS. `NODE_OPTIONS=--max-old-space-size=4096 pnpm build` exited 0. |

The six failures were already present:

- `tests/generation/scene-api-retry-boundary.test.ts` (5): the route returns a shorter error string than the test expects. Status and `errorCode` match. Examples: received "API key is invalid." where the test expects "Upstream authentication or authorization failed."; received "AI provider is temporarily unavailable." where the test expects "Upstream model provider is temporarily unavailable. Please try again."; received "Provider rate limit reached. Please try again shortly." where the test expects "Upstream rate limit reached. Please try again shortly."
- `tests/persistence/stage-access-fidelity.test.ts` (1): `visitor.loadDocument` resolved to `null` instead of the saved stage. This matches the known PGlite class of failures in `docs/testing-known-failures.md`. It was not changed here.

Firestore rules emulator tests are skipped unless `FIRESTORE_EMULATOR_HOST` is set. They did not run in the baseline.

## Feature inventory

### Implemented

- Teacher workspace in one shell: Dashboard, Create Lesson, Saved Lessons, lesson edit, Teach mode, Whiteboard, Settings, and Advanced Studio as a nav tab. Plans and School stay hidden unless billing is enabled.
- Google sign-in. The server sets the HTTP-only cookie `smartboard_firebase_session`.
- Lesson save and reload through the Firestore document codec. Scenes with nested arrays (tables, drawing paths) are stored as a versioned JSON string and still read if an older document stored the scene object directly.
- Share a lesson with a class code and a link. Joining is idempotent for the same student and the same lesson.
- Student home, join by code, join by share link, profile, progress, and the tutor on a granted lesson.
- Tutor modes: Explain, Step-by-Step, Practice, Revision, Exam. Practice, revision, and exams render as activities (multiple choice, short answer, flashcards). Grading uses a server-only answer key. Scores update progress.
- Daily tutor quota (student cap and global cap), a 45 second tutor timeout, and a 1,500 output-token cap.
- Terms, Privacy, Credits, and Third-party licenses, plus the shared footer. The OpenMAIC MIT notice is on the credits and licenses pages.
- Server checks for a student account, lesson grant ownership, and conversation ownership before a tutor turn or a grade.

### Incomplete

- Billing and school administration. The UI is flagged off. This change does not turn it on.
- A signed-in browser pass of create, edit, save, reload, share, join, and the live tutor. Those flows are covered by unit tests of the store and the turn engine, not by a browser session in this environment.
- Firestore rules on the emulator, and any production rules deploy.
- Historical empty tutor conversations already stored. New failures no longer leave one behind. Old ones are not deleted. See the cleanup proposal below.
- The skill browser still says the built-in skills ship with OpenMAIC, in the locale files. That is catalog copy, not the legal notice.
- The six unit failures above.

### Placeholder

- `lib/legal/site.ts` still has `[OWNER OR LEGAL ENTITY NAME]`, `[CONTACT EMAIL]`, `[EFFECTIVE DATE]`, `[GOVERNING JURISDICTION]`, and `[FIREBASE / GOOGLE CLOUD REGION]`. The legal pages render them highlighted.
- `ACCESS_CODE` is optional. When it is set, the gate is unchanged except the subtitle now says OrbitTeach.
- Advanced Studio still persists provider settings, including API keys, in browser `localStorage` under `settings-storage`. Tutor calls do not read that store. They resolve the teacher's key on the server.

## Bugs found, fixed, and outstanding

### Fixed in this change

**A. Exam math showed raw `$`.** `ActivityCard` printed the question, the options, the flashcard faces, and the feedback as plain text. `segmentExamMath` now splits `$...$`, `$$...$$`, `\(...\)`, and `\[...\]`. KaTeX renders the formula. Single-dollar spans use `isSingleDollarMath` from `lib/workbench/markdown-math.ts`, the same check that keeps currency out of Markdown math. `$5 and $10` stays text. An unclosed delimiter, or a formula KaTeX rejects, stays as the original characters. Tests cover arithmetic, a fraction, algebra, mixed text, currency, an escaped dollar, an unclosed span, and a broken `\frac`.

**B. The score appeared only after a reload.** Check now returns the saved message and `replaceTutorMessage` writes it into the open conversation immediately. The card also keeps that submission locally so the feedback is on screen as soon as the response arrives. The button shows `Checking...`, sets `aria-busy`, and ignores a second click while the request is in flight. A failed check, including a blank one, is an alert inside the exam card.

**C. Typing an answer in the chat returned 502.** While an ungraded exam is in the conversation, `POST /api/student/lessons/[grantId]/turns` returns HTTP 409 with "Answer in the exam card before sending another message." That happens before the model is resolved, before the quota reservation, and before a new chat line is stored. Explain and Step no longer hide that rejection inside a 200 stream. The composer shows the same instruction above the box. Short answers ignore spaces and `$`, so `x=5`, `x = 5`, and `$x = 5$` match. An all-blank check is rejected and does not save a score, so the exam is not locked at 0. A partly blank paper is still scored: blank items count as not yet correct, and the rest keep the existing match rules.

**D. A failed first turn left an empty conversation.** The session is still created before the model call, so a retry can be idempotent. If that new conversation has no tutor reply when the turn fails, is cancelled, or is over the daily cap, the session, its messages, and any grading keys for it are deleted. A conversation that already has a tutor reply is kept, and only the in-flight flag is cleared. Older empty sessions already in Firestore are not scanned or deleted.

**Class codes.** Allocating a class code used to generate one last candidate and write it without checking it. A collision would overwrite another class's `joinCodes` document. The new code is written only after a read shows it is free. If five candidates are taken, the transaction throws and writes nothing. `firstFreeJoinCode` never returns a taken code.

**Access-code gate.** The subtitle under "Enter Access Code" said OpenMAIC. It now says OrbitTeach. The gate behaviour is unchanged.

### Outstanding

- The six unit failures listed above. They were not introduced here and were not "fixed" by editing the expected copy or the PGlite test.
- The plain Vitest run still skips the rules file when `FIRESTORE_EMULATOR_HOST` is unset. A separate emulator run, recorded below, passed those 9 tests.
- No signed-in browser session of the teacher editor or the student tutor. The exam card was checked as a headless Chrome fixture that uses the real helper and the app's KaTeX stylesheet. See Browser results.
- Skill-catalog strings that still name OpenMAIC.
- Empty conversations created before this fix. Proposal below. Do not run it as part of a deploy without a backup.

### Empty conversation cleanup proposal

Do not run this against production until the backup from step 1 has been reviewed. It is reversible only if that backup is kept.

A session is empty when `users/{uid}/tutorSessions/{sessionId}` has no message document whose `role` is `assistant`. Sessions that have a tutor reply must be left alone, including their user messages.

1. Dry run only. For each user, list `tutorSessions`. For each session, list `messages`. If no message has `role == "assistant"`, copy the session document, every message document, and every `keys` document into a JSON file. Record `uid`, `sessionId`, `grantId`, `createdAt`, and the message count. Delete nothing in this step.
2. Read the file. Confirm every row has zero assistant messages.
3. Delete only the paths listed in that file: the session document, its `messages` documents, and its `keys` documents.
4. To undo, write those JSON documents back to the same paths. Do not delete anything that was not in the backup. Do not delete a session that gained an assistant message after the backup was taken. Take a fresh dry run first if time has passed.

The application change is narrower: it deletes only the conversation the failed turn just created, and only when that conversation still has no assistant message.

## Security and performance

Reviewed, not deployed.

- Firestore rules bind `users/{uid}` to `request.auth.uid`. Clients cannot write billing, provider credentials, settings, tutor sessions, tutor messages, or answer keys. Answer keys are server-only. A catch-all denies every other path.
- Tutor and grade routes require a student session, a same-origin mutation, and a grant that belongs to that student. A conversation is loaded only for that student and that grant. Another student's id returns 404.
- Sharing a lesson reads the teacher's own lesson document. Join codes are server-written. The collision fix above stops a new class from taking a code that is already stored.
- Tutor model resolution stays on the server. The browser does not send the OpenRouter key on the student turn. Advanced Studio's `localStorage` keys are a separate, older path and need an owner decision before they move.
- `callLLM` does not start another paid attempt after an abort or a non-retryable provider error. The AI SDK's own retry (default 2) also stops on abort and on errors that are not retryable. The tutor route aborts at 45 seconds and sets `maxOutputTokens` to 1,500. A chat message sent while an exam is open does not call the model and does not reserve a daily slot.
- No new dependency. Exam math uses the KaTeX package the app already loads, and the stylesheet already imported in `app/layout.tsx`.
- No load test was run. There is no measured change to lesson save or to tutor latency beyond skipping the model call when an exam is open.

## Browser results

Headless Chrome captured a fixture built from `segmentExamMath` and `katex/dist/katex.min.css`. This is the exam card, the open-exam hint, the blank-answer alert, `Checking...`, and a graded line. It is not the signed-in Next.js page. Viewports were 375, 768, and 1440 pixels wide.

| Width | What showed |
| --- | --- |
| 375 | The card fits the width. The hint wraps to two lines. `$x = 5$`, `$\frac{1}{2}$`, and `$2+2=4$` render as math. `$5 and $10` and the unclosed `$x = 5` stay text. The currency sentence wraps inside the card. `Checking...` and the red alert are visible. The graded line shows rendered math and "Score 2 of 3 scored". |
| 768 | Same content, in one column, with empty space below. No horizontal scroll of the card. |
| 1440 | The card stays at the same max width and sits centered. Math, currency, the alert, and the score match the narrower shots. |

Not checked in a browser: teacher create, edit, save, reload, share, class code, join by code, join by link, invalid code, duplicate code, or a live tutor reply. Those need a Firebase project and a signed-in test account. Duplicate and invalid codes are covered by the join-code unit tests and `normalizeJoinCode`, not by a click-through.

Screenshots from this run: `exam-375.png`, `exam-768.png`, `exam-1440.png` (kept with the agent artifacts, not committed).

## Test and build results

Only commands that were actually run.

**Before the edits**

- Typecheck: PASS (sequential, 4GB heap).
- `pnpm lint`: exit 0, 0 errors, 20 warnings.
- `pnpm exec vitest run --maxWorkers=2`: 6 failed, 8,975 passed, 105 skipped.
- `pnpm build`: exit 0.

**After the edits**

- Typecheck, same command: PASS, no diagnostics.
- `pnpm lint` after the edits: exit 0, 0 errors, the same 20 warnings.
- `pnpm exec vitest run tests/student/exam-regressions.test.ts tests/student/tutor-engine.test.ts`: 2 files, 28 tests, all passed. This includes the new exam file after the fixture writer was removed from it.
- Full `pnpm exec vitest run --maxWorkers=2`: 6 failed, 8,985 passed, 105 skipped. 813 files: 2 failed, 799 passed, 12 skipped. Duration 217.04s. The ten new tests are the difference from the baseline (8,975 passed). The same six failures remain. No new failure.
- `NODE_OPTIONS=--max-old-space-size=4096 pnpm build` after the edits: exit 0.

The new tests cover math rendering, currency versus formulas, partial credit (2 of 3), spacing and `$` normalisation, an all-blank reject that leaves the exam open, a 409 while an exam is open with no extra model call and no extra quota use, replacing the graded message in client state, reopening the stored conversation with the score still on the message, dropping a new conversation when the provider throws, when the daily cap blocks the turn, and when the caller aborts, and keeping a conversation that already has a tutor reply.

Firestore emulator, after the edits: `npx -y firebase-tools@latest emulators:exec --only firestore --project demo-smartboard "pnpm exec vitest run tests/auth/firestore-rules.emulator.test.ts"` exited 0. The emulator used demo project `demo-smartboard` and did not touch a real project. `tests/auth/firestore-rules.emulator.test.ts`: 1 file, 9 tests, all passed. It was skipped in the plain Vitest run because `FIRESTORE_EMULATOR_HOST` is unset there.

## Launch-readiness checklist

| Item | Status |
| --- | --- |
| Typecheck | PASS |
| Lint after the edits (0 errors; same 20 warnings) | PASS |
| Unit tests other than the six known failures | PASS |
| Six known unit failures | FAIL |
| Production build before the edits | PASS |
| Production build after the edits | PASS |
| Exam math rendering | FIXED |
| Exam score without a reload, Checking state, in-card errors, no double submit | FIXED |
| Chat blocked while an exam is open (409, no model call, no quota) | FIXED |
| Math answer normalisation | FIXED |
| All-blank exam does not lock at 0 | FIXED |
| Partial credit | PASS |
| New empty conversation removed when the first turn fails, is capped, or is cancelled | FIXED |
| Existing conversation kept when a later turn fails | PASS |
| Reopening a graded conversation shows the stored score | PASS |
| Firestore nested-array scene encoding and old `scene` documents | PASS |
| Class code allocation does not overwrite a taken code | FIXED |
| Firestore rules text (ownership, no client writes to keys, credentials, billing) | PASS |
| Firestore rules on the emulator (`demo-smartboard`, 9 tests) | PASS |
| Rules deployed | OWNER ACTION REQUIRED |
| Server-side lesson, grant, and conversation checks | PASS |
| Teacher create, edit, save, reload, share in a browser | NOT TESTED |
| Student join by code and by link in a browser | NOT TESTED |
| Invalid and duplicate join codes | PASS |
| Tutor timeout, bounded retry, no retry after cancel or a permanent error, token cap | PASS |
| Tutor keys stay on the server | PASS |
| Advanced Studio keys in localStorage | OWNER ACTION REQUIRED |
| Terms, Privacy, Credits, Licenses, OpenMAIC MIT notice | PASS |
| Legal placeholders | OWNER ACTION REQUIRED |
| ACCESS_CODE value | OWNER ACTION REQUIRED |
| Access-code subtitle says OrbitTeach | FIXED |
| OpenRouter key rotation | OWNER ACTION REQUIRED |
| Admin SDK JSON out of the PC folder | OWNER ACTION REQUIRED |
| Default and Advanced remain one workspace | PASS |
| Billing left unchanged and off | PASS |
| Cookie name and `smartboard-ai\|` prefix unchanged | PASS |
| No secrets committed | PASS |
| App or rules deployed | PASS (not deployed; do not launch from this change) |
| Signed-in responsive pass of the whole app | NOT TESTED |
| Exam card at 375, 768, and 1440 | PASS |
| Load or latency test | NOT TESTED |

## Future-feature integration checklist

Use this when a later change adds a feature. Do not treat it as permission to turn the feature on now.

- Keep Default and Advanced Studio in the same teacher shell. A new teacher page uses that shell, the shared footer, and the existing session cookie.
- Student features go through the student role check, a grant the student owns, and the server store. Do not write tutor messages or answer keys from the browser.
- New tutor modes must say what happens when an exam is still open. The 409 stays unless the new mode is itself the way the student answers.
- New graded activities reuse `normalizeAnswer` and reject an all-blank submit before saving.
- Any new model call goes through `callLLM` or `streamLLM`, keeps the abort signal, and sets an output-token cap. Do not add a retry after cancel or after a 4xx that cannot succeed.
- Provider keys for the tutor stay in the server credential store. Do not copy them into `localStorage`.
- A new Firestore shape that contains a nested array uses the versioned JSON codec. Add a fixture taken from a real scene, and keep the reader able to load the previous shape.
- New class or share identifiers must be checked for collisions before write, inside the same transaction.
- Legal copy that names a supplier stays on Credits and Licenses. Do not remove the OpenMAIC MIT notice.
- Run the unit file for the feature, then `tsc`, lint, and `pnpm build`. Run the rules emulator before any rules deploy. Do not deploy rules or the app from a feature branch until the owner asks.

## Owner actions

1. Replace the bracketed placeholders in `lib/legal/site.ts` (legal name, contact email, effective date, governing jurisdiction, and the Firebase region).
2. Choose whether `ACCESS_CODE` is set in production. The gate is optional. The subtitle now says OrbitTeach.
3. Rotate the OpenRouter key. This environment does not have it, and it was not printed or committed.
4. Move the Firebase admin SDK JSON out of the PC folder. The repo ignores `*-firebase-adminsdk-*.json`. Do not commit that file.
5. Deploy Firestore rules later, in a separate reviewed step, after the emulator suite has been run against project `demo-smartboard`. This change does not deploy them.
6. Decide what to do with Advanced Studio provider keys in `localStorage` (`settings-storage`). Leaving them means a teacher key sits in the browser. Moving them means a product change, not a silent one. The student tutor does not use that store.
7. After launch traffic exists, review the empty-conversation backup proposal above before deleting any old session.
