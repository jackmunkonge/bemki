import { Text } from '@mantine/core';
import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

/** What went wrong and how to fix it, in an outlined box. */
export function Problem({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div role="alert" style={{ display: 'flex', gap: 12, padding: 16, border: '1px solid var(--bemki-error)', borderRadius: 12 }}>
      <TriangleAlert size={20} strokeWidth={1.5} color="var(--bemki-error)" style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ minWidth: 0 }}>
        <Text fw={600} lh="24px" c="var(--bemki-error)">
          {title}
        </Text>
        {children && (
          <Text fz="sm" lh="20px" c="dimmed" mt={4}>
            {children}
          </Text>
        )}
      </div>
    </div>
  );
}
