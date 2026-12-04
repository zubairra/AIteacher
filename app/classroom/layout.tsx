import { redirect } from 'next/navigation';

import { OrbitTeachBar } from '@/components/teacher/OrbitTeachBar';
import { requireTeacherPageSession } from '@/lib/server/auth/session';
import { readAccountRole } from '@/lib/server/student/account';

export default async function ClassroomLayout({ children }: { children: React.ReactNode }) {
  const user = await requireTeacherPageSession();
  if ((await readAccountRole(user.id)) === 'student') redirect('/learn');
  return (
    <div className="flex min-h-screen flex-col bg-slate-950">
      <OrbitTeachBar backHref="/" backLabel="Back to lessons" />
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}
