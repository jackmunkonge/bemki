'use client';
import { Button, Stack } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { Calendar } from 'lucide-react';
import { useState, useTransition } from 'react';
import { openLesson } from '@/app/actions/lessons';
import { useI18n } from '@/lib/i18n/client';

export function NewLessonForm({ initialDate }: { initialDate: string }) {
  const { t, locale } = useI18n();
  const [date, setDate] = useState<string | null>(initialDate);
  const [pending, start] = useTransition();
  return (
    <Stack gap={20}>
      <DatePickerInput
        label={t('lessons.classDate')}
        value={date}
        onChange={(v) => setDate(v)}
        valueFormat="ddd D MMM YYYY"
        locale={locale === 'pt-BR' ? 'pt-br' : 'en'}
        leftSection={<Calendar size={16} strokeWidth={1.5} />}
      />
      <Button onClick={() => date && start(() => openLesson(date))} loading={pending} disabled={!date}>
        {t('lessons.create')}
      </Button>
    </Stack>
  );
}
