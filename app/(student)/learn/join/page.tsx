import { redirect } from 'next/navigation';

import { JoinClassForm } from '@/components/student/JoinClassForm';
import { getTeacherPageSession } from '@/lib/server/auth/session';
import { normalizeJoinCode } from '@/lib/student/nav';

export default async function JoinClassPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const raw = (await searchParams).code ?? '';
  const code = normalizeJoinCode(raw) ?? '';
  // Signed-out students go to sign-in first and come straight back with the code.
  if (!(await getTeacherPageSession())) {
    const next = code ? `/learn/join?code=${code}` : '/learn/join';
    redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  }
  return <JoinClassForm initialCode={code} />;
}