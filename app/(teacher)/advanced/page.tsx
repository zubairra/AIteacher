import { redirect } from 'next/navigation';

/** Old Advanced Studio address. Lesson creation now lives in the teacher workspace. */
export default function AdvancedStudioRedirect() {
  redirect('/lessons/new');
}
