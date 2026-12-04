import { redirect } from 'next/navigation';

import { OrbitTeachBar } from '@/components/teacher/OrbitTeachBar';
import { requireTeacherPageSession } from '@/lib/server/auth/session';
import { readAccountRole } from '@/lib/server/student/account';

export const dynamic = 'force-dynamic';

export default async function GenerationPreviewLayout({ children }: { children: React.ReactNode }) {
  const user = await requireTeacherPageSession();
  if ((await readAccountRole(user.id)) === 'student') redirect('/learn');
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <OrbitTeachBar backHref="/lessons/new" backLabel="Back to lesson details" />
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}
