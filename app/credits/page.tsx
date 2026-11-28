import Link from 'next/link';

import { LegalPage } from '@/components/legal/LegalPage';
import { OPENMAIC_MIT_LICENSE, OPENMAIC_REPO_URL } from '@/lib/legal/site';

export const metadata = { title: 'Credits | OrbitTeach' };

export default function CreditsPage() {
  return (
    <LegalPage
      title="Credits and open-source acknowledgements"
      intro={<p>OrbitTeach stands on the work of the open-source community.</p>}
    >
      <h2>OpenMAIC</h2>
      <p>
        OrbitTeach is a fork of{' '}
        <a href={OPENMAIC_REPO_URL} target="_blank" rel="noreferrer">
          OpenMAIC
        </a>{' '}
        (Open Multi-Agent Interactive Classroom) by THU-MAIC. The lesson generation pipeline,
        slide renderer and editor, interactive classroom player, the Advanced Studio tools and
        the <code>@openmaic/*</code> packages come from OpenMAIC. OpenMAIC is released under the
        MIT License, Copyright (c) 2026 THU-MAIC. We are grateful to its authors and
        contributors. OrbitTeach is not affiliated with or endorsed by THU-MAIC.
      </p>

      <h2>What OrbitTeach adds</h2>
      <ul>
        <li>The OrbitTeach teacher workspace, branding and navigation.</li>
        <li>Firebase sign-in and Firestore lesson storage.</li>
        <li>The student AI tutor, lesson sharing and join codes.</li>
        <li>Encrypted storage for teacher-supplied AI provider keys.</li>
      </ul>

      <h2>Other open-source projects</h2>
      <ul>
        <li>PptxGenJS by Brent Ely (MIT), vendored for PowerPoint export.</li>
        <li>mathml2omml by Johannes Wilm (LGPL-3.0-or-later), vendored for equation export.</li>
        <li>Next.js, React, Tailwind CSS, Firebase SDKs, the Vercel AI SDK and many more.</li>
      </ul>
      <p>
        Full notices are on the <Link href="/licenses">Third-party licenses</Link> page.
      </p>

      <h2>OpenMAIC license</h2>
      <pre>{OPENMAIC_MIT_LICENSE}</pre>
    </LegalPage>
  );
}