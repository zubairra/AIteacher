# OrbitTeach unification report

This is the section 16 report for merging the Advanced Studio (the upstream OpenMAIC home) into the OrbitTeach teacher and student product. The work is on `cursor/student-tutor-f206`. Nothing was deployed. Firestore rules were not published. Billing behaviour was not changed. The cookie name `smartboard_firebase_session` and the credential prefix `smartboard-ai|` were left as they are. No admin SDK JSON file was read, printed, or moved.

## 1. Problems found

The GitHub app was already one Next.js project with two product surfaces.

- **OrbitTeach** is the teacher shell (dashboard, create lesson, saved lessons, whiteboard, settings), the student tutor (five modes, join codes, progress), and Firebase auth plus Firestore.
- **Advanced Studio** was the OpenMAIC home at `/advanced`: "Set up model", Interactive Mode, Enter Classroom, a second recent-classroom list, folders, and a link into `/workspace` and `/workbench`. That home did not look like the teacher workspace. `/workspace` and `/workbench` are a second chat.
- The footer put an OpenMAIC credit on every teacher and, after this change's student footer, would have put it on every student screen. The MIT notice belongs on the legal pages.
- **Share with students** was a pale outline button whose visible label was only "Share", so it read as an inactive control. The share API itself already creates a class code when the lesson exists for that teacher.
- A student session cookie could open the review, teach, and classroom layouts, because those layouts only checked that a session existed.
- Teacher billing, provider, school, and classroom chat routes did not answer 403 when the account role was student. Generation routes already did.
- Practice and exam activities trusted the model's `kind` string. A multiple-choice item marked `short` would not be treated as a choice question, and an `mcq` with no options would still be labelled multiple choice.
- Recent student conversations opened the lesson but not that conversation (`lessonPath` had no `session` query).
- Lesson creation already uploaded materials and opened model settings, but it did not pass Interactive Mode into the generator.

## 2. Features successfully integrated

- **Interactive Mode** is a control on Create Lesson. The same generator receives `requirements.interactiveMode`.
- **Course materials, model settings, and the saved-key pill** stay on Create Lesson. The pill shows only a masked suffix from `GET /api/teacher/providers`. The key stays on the server.
- **Import classroom** is a button on the teacher dashboard. It uses the existing classroom ZIP importer and refreshes the lesson list.
- **Teach and Edit** are on each lesson card. Teacher-led lessons edit at `/lessons/[id]/edit` and teach at `/lessons/[id]/teach`. Other saved classrooms open `/classroom/[id]`.
- **Classroom and generation preview** keep their players and sit under an OrbitTeach bar with a way back. Students are sent to `/learn`.
- **Share with students** is a solid violet button with that full label. It still calls `POST /api/teacher/lessons/[id]/share`, which returns the class code and join link.
- **One conversation system** for students. A recent conversation links to `?session=`. The tutor ignores a session id that is not on that lesson. The five tutor modes, the exam card, quotas, and history are unchanged.
- **Multiple-choice mapping** follows the items: options mean MCQ; an MCQ with no options is a short answer.

## 3. Features removed, and why

- The **Advanced Studio** nav tab and the "Open Advanced Studio" launcher. They were a second home.
- The **Advanced Studio page UI**. `/advanced` now redirects to `/lessons/new`. The generation libraries it called are still what Create Lesson uses.
- **`/workspace` and `/workbench`** redirect to `/lessons/new`. They were a second chat. The workbench source is still in the repo; it is not a product entry.
- The **OpenMAIC sentence in the footer**. Credits, licenses, and terms still carry the MIT notice.
- The **"Advanced Studio lesson"** label on cards. Interactive lessons are labelled "Interactive lesson".

Not deleted: the slide editor, classroom player, generation pipeline, importer, or legal OpenMAIC text.

## 4. Important files

- `components/teacher/TeacherShell.tsx` — nav no longer has Advanced Studio.
- `app/(teacher)/advanced/page.tsx` — redirect.
- `middleware.ts` — `/advanced`, `/workspace`, and `/workbench` redirect to Create Lesson.
- `app/(teacher)/lessons/new/page.tsx`, `components/teacher/CreateLessonForm.tsx`, `lib/teacher/generation-session.ts` — Interactive Mode.
- `lib/teacher/use-teacher-provider-status.ts` — saved-key pill.
- `components/teacher/TeacherDashboard.tsx` — share, teach, edit, import.
- `components/teacher/ShareLessonButton.tsx` — visible enabled control.
- `app/classroom/layout.tsx`, `app/generation-preview/layout.tsx`, `components/teacher/OrbitTeachBar.tsx`.
- `app/(review)/layout.tsx`, `app/(teach)/layout.tsx` — students go to `/learn`.
- `app/api/teacher/providers/route.ts`, `billing/route.ts`, `school/route.ts`, `app/api/chat/route.ts`, `app/api/chat/pi/route.ts` — student 403.
- `components/site/SiteFooter.tsx`, `components/student/StudentShell.tsx`.
- `lib/student/nav.ts`, `components/student/StudentHome.tsx`, `components/student/TutorChat.tsx`, `app/(student)/learn/lessons/[grantId]/page.tsx`.
- `lib/student/interpret.ts` — MCQ mapping.

## 5. Firebase and database

No collection, document shape, or rules change. Lessons, grants, tutor sessions, and class codes stay on the existing Firestore paths. Interactive Mode is a field on the generation request and, when the generator saves it, on the stage document that already had `interactiveMode`. Nested scene arrays still go through the versioned JSON codec. No migration was run. Rules were not deployed.

## 6. Security

- Review, teach, classroom, and generation preview reject a student role and send that account to `/learn`.
- Students receive HTTP 403 on teacher provider, billing, and school routes, and on `/api/chat` and `/api/chat/pi` when the session is a student. Generation routes already returned 403.
- The saved-key pill never receives the key, only `maskedSuffix`.
- Sharing still checks the teacher role, same-origin, and that the lesson belongs to that teacher.
- Rules were not weakened.

## 7. Tests performed and actual results

Commands run in this environment after the edits (Node 22, pnpm 10.28.0):

| Command | Result |
| --- | --- |
| `pnpm exec tsc --noEmit --incremental false` with a 4GB heap | Exit 0. No diagnostics. |
| `pnpm lint` | Exit 0. 0 errors, 19 warnings. The warnings are the previous unused-variable and hook-dependency warnings. The old Advanced page had been one of them; it is gone. |
| `pnpm exec vitest run --maxWorkers=2` | Final run: 6 failed, 8,990 passed, 105 skipped. 814 files: 2 failed, 800 passed, 12 skipped. Duration 245.05s. The six failures are the pre-existing scene-route copy mismatches and the PGlite stage read. No new failure. An earlier full run had a seventh failure in `tests/teacher/lesson-list.test.ts` until that file expected `interactiveMode: false`. That file was re-run: 2 passed. |
| `NODE_OPTIONS=--max-old-space-size=4096 pnpm build` | Exit 0. `/advanced` is a redirect. Classroom and generation preview still build. |
| Firestore emulator, project `demo-smartboard` | `emulators:exec --only firestore` then `tests/auth/firestore-rules.emulator.test.ts`: 9 passed. Exit 0. No production project was contacted. |

Browser: a signed-in teacher and student pass on the emulators was not completed. This environment has no Firebase web config or admin credentials loaded, and Google sign-in cannot be completed against the emulator without those. Screenshots of a signed-in session were not taken. That pass is not claimed.

## 8. Remaining bugs

- The six pre-existing unit failures (five scene API error strings, one PGlite `loadDocument` returning null).
- The share button still depends on the lesson existing in that teacher's Firestore library. A card whose id is not a saved lesson returns "Lesson not found." It does not look disabled.
- Folder grouping from the old Advanced home is device-local Dexie data. It was not rebuilt as another library screen.

## 9. Features not completed

- A click-through of create, generate, teach, share, and join with two emulator accounts. Blocked on missing Firebase web and admin configuration in this environment.
- A folder browser. Building one would have been a second library UI. Import, Interactive Mode, edit, and teach cover the classroom files without that screen.
- The workbench agent chat is not wired into the student or teacher chat. It remains source code behind the redirect so there is still one chat product.

## 10. Confirmation

There is one OrbitTeach application on this branch. Create Lesson, the editor, Teach mode, the classroom player, and the student tutor are the workflows. There is no Advanced nav entry, no Advanced launcher, and no second dashboard or chat in the navigation. Authentication is still the Firebase session cookie. Lessons and tutor data are still the same Firestore documents. OpenMAIC's MIT notice remains on Credits, Licenses, and Terms.
