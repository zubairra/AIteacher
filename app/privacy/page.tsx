import Link from 'next/link';

import { LegalPage, Placeholder } from '@/components/legal/LegalPage';
import { LEGAL_DETAILS } from '@/lib/legal/site';

export const metadata = { title: 'Privacy Policy | OrbitTeach' };

/**
 * Drafted from what the code actually does (Firebase Auth + Firestore, AI
 * provider calls, encrypted teacher keys, no analytics SDKs). Owner review is
 * required before launch; bracketed values are placeholders.
 */
export default function PrivacyPage() {
  const d = LEGAL_DETAILS;
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <p>
          Draft for owner review. Effective date: <Placeholder>{d.effectiveDate}</Placeholder>.
          OrbitTeach is operated by <Placeholder>{d.ownerName}</Placeholder>.
        </p>
      }
    >
      <h2>1. What OrbitTeach is</h2>
      <p>
        OrbitTeach helps teachers prepare AI-assisted lessons and gives students a personal AI
        tutor grounded in lessons their teacher shares with them.
      </p>

      <h2>2. Information we collect</h2>
      <ul>
        <li>
          <strong>Account details.</strong> You sign in with Google through Firebase
          Authentication. We receive your name, email address, profile photo URL and a Firebase
          user ID, and we store whether your account is a teacher or student account.
        </li>
        <li>
          <strong>Age confirmation.</strong> Student accounts must confirm they are 13 or older.
          We record that confirmation.
        </li>
        <li>
          <strong>Teacher content.</strong> Lessons, outlines, slides, scenes, uploaded course
          materials and lesson settings you create are stored in Google Cloud Firestore.
        </li>
        <li>
          <strong>Sharing and membership.</strong> When a teacher shares a lesson we store a join
          code and link. When a student joins we store that membership.
        </li>
        <li>
          <strong>Tutor activity.</strong> Student tutor conversations, the tutor mode used,
          learning progress (such as concepts covered and active days) and daily usage counts
          are stored in Firestore so students can continue where they left off.
        </li>
        <li>
          <strong>AI provider keys.</strong> If a teacher saves their own AI provider API key, it
          is encrypted on the server (AES-GCM) before storage and is never sent back to the
          browser in full.
        </li>
        <li>
          <strong>Usage metrics.</strong> For each AI request the server records the model and
          token counts to control cost. Server logs may record errors; they are not designed to
          contain API keys or passwords.
        </li>
        <li>
          <strong>Data on your device.</strong> The app keeps drafts, preferences and a local
          copy of lessons in your browser (IndexedDB and local storage).
        </li>
      </ul>

      <h2>3. Cookies</h2>
      <p>
        We use a secure, HTTP-only session cookie to keep you signed in. If the operator enables
        an access code, a second cookie remembers that the code was entered. The codebase does
        not include advertising or third-party analytics trackers.
      </p>

      <h2>4. How we use information</h2>
      <ul>
        <li>To sign you in and keep teacher and student accounts separate.</li>
        <li>To generate, save and display lessons and tutor replies.</li>
        <li>To let teachers share lessons and students join them.</li>
        <li>To enforce daily usage limits and control AI costs.</li>
        <li>To diagnose errors and keep the service secure.</li>
      </ul>

      <h2>5. AI providers</h2>
      <p>
        To generate lessons and tutor replies, the relevant prompt, lesson content, uploaded
        material and student messages are sent to the AI provider configured for the account
        (for example OpenRouter, or a provider whose key a teacher supplies). Those providers
        process data under their own terms and privacy policies. Do not enter sensitive personal
        information into prompts or tutor chats.
      </p>

      <h2>6. Service providers</h2>
      <p>
        We rely on Google Firebase (Authentication and Firestore) and the AI providers described
        above. Data is stored in <Placeholder>{d.dataRegion}</Placeholder>.
      </p>

      <h2>7. Children</h2>
      <p>
        OrbitTeach does not open student accounts for anyone who does not confirm they are 13 or
        older. If you believe a child under 13 has created an account, contact us and we will
        delete it.
      </p>

      <h2>8. Retention and deletion</h2>
      <p>
        Content stays in your account until you or we delete it. There is currently no
        self-service account deletion; email <Placeholder>{d.contactEmail}</Placeholder> to
        request access to, correction of, or deletion of your data. Retention period after
        account closure: <Placeholder>[RETENTION PERIOD]</Placeholder>.
      </p>

      <h2>9. Security</h2>
      <p>
        Access to lessons and student data is checked on the server and by Firestore security
        rules. Provider keys and encryption secrets stay server-side. No system is perfectly
        secure.
      </p>

      <h2>10. Changes and contact</h2>
      <p>
        We will update this page when our practices change. Questions:{' '}
        <Placeholder>{d.contactEmail}</Placeholder>. See also our{' '}
        <Link href="/terms">Terms of Service</Link>.
      </p>
    </LegalPage>
  );
}