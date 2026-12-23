import { Group, Text } from '@mantine/core';

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <Group gap={8} wrap="nowrap">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="" width={size} height={Math.round(size * 0.875)} />
      <Text fw={600} fz={17} c="var(--bemki-ink)">
        Bemki
      </Text>
    </Group>
  );
}
