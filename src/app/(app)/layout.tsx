import { AppFrame } from '@/components/AppFrame';
import { navCounts } from '@/lib/services/counts';
import { notificationItems } from '@/lib/services/notifications';
import { requireUser } from '@/lib/session';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [counts, notifications] = await Promise.all([navCounts(user), notificationItems(user, 6)]);
  return (
    <AppFrame user={{ name: user.name, role: user.role, isAdmin: user.isAdmin }} counts={counts} notifications={notifications}>
      {children}
    </AppFrame>
  );
}
