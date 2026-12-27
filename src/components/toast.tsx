'use client';
import { Group, Text, UnstyledButton } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import type { ReactNode } from 'react';

/**
 * The one toast: dark, 4 seconds (longer while hovered or focused), with at most
 * one action such as Undo or Try again. A new toast replaces the old one.
 */
export function toast(message: ReactNode, action?: { label: string; onClick: () => void }) {
  const id = crypto.randomUUID();
  notifications.clean();
  notifications.show({
    id,
    autoClose: 4000,
    withCloseButton: false,
    message: (
      <Group justify="space-between" gap={16} wrap="nowrap">
        <Text fz="sm" lh="20px" c="inherit" lineClamp={3} style={{ overflowWrap: 'anywhere' }}>
          {message}
        </Text>
        {action && (
          <UnstyledButton
            className="toast-action"
            onClick={() => {
              notifications.hide(id);
              action.onClick();
            }}
          >
            {action.label}
          </UnstyledButton>
        )}
      </Group>
    ),
  });
}
