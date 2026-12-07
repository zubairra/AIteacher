import { redirect } from 'next/navigation';

import { requireTeacherPageSession } from '@/lib/server/auth/session';
import { readAccountRole } from '@/lib/server/student/account';

export default async function ReviewLayout({ children }: { children: React.ReactNode }) {
  const user = await requireTeacherPageSession();
  if ((await readAccountRole(user.id)) === 'student') redirect('/learn');
  return children;
}
