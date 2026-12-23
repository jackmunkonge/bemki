import { Center, Stack, Text } from '@mantine/core';
import { LinkButton } from '@/components/links';
import { Logo } from '@/components/Logo';
import { getI18n } from '@/lib/i18n/server';

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <Center mih="70dvh" px={16}>
      <Stack align="center" gap={20}>
        <Logo />
        <Text c="dimmed">{t('errors.notFound')}</Text>
        <LinkButton href="/" variant="light">
          {t('errors.goHome')}
        </LinkButton>
      </Stack>
    </Center>
  );
}
