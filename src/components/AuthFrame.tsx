import { Box, Center, Paper, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { Logo } from './Logo';

/** Sign-in, setup, invite, reset and onboarding: one calm column. */
export function AuthFrame({ title, subtitle, eyebrow, children }: { title: ReactNode; subtitle?: ReactNode; eyebrow?: ReactNode; children: ReactNode }) {
  return (
    <Center mih="100dvh" px={16} py={48}>
      <Box w="100%" maw={400}>
        <Box mb={32}>
          <Logo />
        </Box>
        <Paper p={{ base: 20, sm: 32 }}>
          <Stack gap={24}>
            <Box>
              {eyebrow && (
                <Text fz="xs" c="dimmed" mb={8}>
                  {eyebrow}
                </Text>
              )}
              <Title order={1} fz={20} lh="28px">
                {title}
              </Title>
              {subtitle && (
                <Text c="dimmed" fz="sm" mt={4}>
                  {subtitle}
                </Text>
              )}
            </Box>
            {children}
          </Stack>
        </Paper>
      </Box>
    </Center>
  );
}
