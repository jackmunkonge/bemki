import { AppFrame } from '@/components/AppFrame';
import { classScope } from '@/lib/services/classes';
import { cardsWaitingByCourse, navCounts } from '@/lib/services/counts';
import { todayISO } from '@/lib/dates';
import { homeworkReminders, notificationItems } from '@/lib/services/notifications';
import { timeZone } from '@/lib/time-zone';
import { requireUser } from '@/lib/session';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  await homeworkReminders(user, todayISO(await timeZone()));
  const scope = await classScope(user);
  const { classes, current, courseIds } = scope;
  const [counts, waiting, notifications] = await Promise.all([navCounts(user, courseIds), current ? cardsWaitingByCourse(classes.map((c) => c.id)) : {}, notificationItems(user, 3, scope)]);
  return (
    <AppFrame user={{ name: user.name, role: user.role, isAdmin: user.isAdmin }} counts={counts} notifications={notifications} classMenu={current && { options: classes, current: current.code, waiting }}>
      {children}
    </AppFrame>
  );
}
