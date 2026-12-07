import { LegalPage, Placeholder } from '@/components/legal/LegalPage';
import { OPENMAIC_MIT_LICENSE } from '@/lib/legal/site';

export const metadata = { title: 'Third-party licenses | OrbitTeach' };

const VENDORED = [
  {
    name: 'OpenMAIC and @openmaic/* packages (dsl, editor, generation, importer, renderer, storage)',
    license: 'MIT',
    holder: 'Copyright (c) 2026 THU-MAIC',
    source: 'https://github.com/THU-MAIC/OpenMAIC',
  },
  {
    name: 'PptxGenJS (packages/pptxgenjs)',
    license: 'MIT',
    holder: 'Brent Ely',
    source: 'https://github.com/gitbrent/PptxGenJS',
  },
  {
    name: 'mathml2omml (packages/mathml2omml)',
    license: 'LGPL-3.0-or-later',
    holder: 'Johannes Wilm',
    source: 'https://github.com/fiduswriter/mathml2omml',
  },
  {
    name: 'Inter and Geist typefaces',
    license: 'SIL Open Font License 1.1',
    holder: 'Their respective authors',
    source: 'https://openfontlicense.org',
  },
] as const;

export default function LicensesPage() {
  return (
    <LegalPage
      title="Third-party licenses"
      intro={
        <p>
          OrbitTeach includes software written by others. Each component stays under its own
          license.
        </p>
      }
    >
      <h2>Vendored components</h2>
      <ul>
        {VENDORED.map((item) => (
          <li key={item.name}>
            <strong>{item.name}</strong>: {item.license}, {item.holder}.{' '}
            <a href={item.source} target="_blank" rel="noreferrer">
              Source
            </a>
          </li>
        ))}
      </ul>
      <p>
        mathml2omml is distributed under the GNU Lesser General Public License v3 or later. Its
        complete source, including any changes, is in the OrbitTeach repository under{' '}
        <code>packages/mathml2omml</code>, together with its license text.
      </p>

      <h2>npm dependencies</h2>
      <p>
        Packages installed from npm keep their license files in the distributed build. A full
        list can be produced with <code>pnpm licenses list --prod</code>.{' '}
        <Placeholder>[OWNER: attach the generated list here before launch]</Placeholder>
      </p>

      <h2>OpenMAIC MIT License</h2>
      <pre>{OPENMAIC_MIT_LICENSE}</pre>
    </LegalPage>
  );
}