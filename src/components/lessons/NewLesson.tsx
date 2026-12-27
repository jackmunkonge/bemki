'use client';
import { Button } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { ChevronDown, Plus } from 'lucide-react';
import { useState, useTransition } from 'react';
import { openLesson } from '@/app/actions/lessons';
import { Sheet, SheetActions } from '@/components/Sheet';
import { toast } from '@/components/toast';
import { useI18n } from '@/lib/i18n/client';

/** Asks for the class date, set to the next class, then opens that day's lesson, new or not. */
export function NewLessonButton({ date, nextClass }: { date: string; nextClass: string | null }) {
  const { t } = useI18n();
  const [opened, setOpened] = useState(false);
  const close = () => setOpened(false);
  return (
    <>
      <Button leftSection={<Plus size={16} strokeWidth={1.5} />} onClick={() => setOpened(true)}>
        {t('lessons.newLesson')}
      </Button>
      <Sheet opened={opened} onClose={close} title={t('lessons.newLesson')} description={t('lessons.newLessonDesc')} width={420}>
        <Form date={date} nextClass={nextClass} onClose={close} />
      </Sheet>
    </>
  );
}

function Form({ date: initial, nextClass, onClose }: { date: string; nextClass: string | null; onClose: () => void }) {
  const { t } = useI18n();
  const [date, setDate] = useState(initial);
  const [pending, start] = useTransition();
  const open = () =>
    start(async () => {
      try {
        await openLesson(date);
      } catch (e) {
        if ((e as { digest?: string })?.digest?.startsWith('NEXT_REDIRECT')) throw e;
        toast(t('common.somethingWrong'), { label: t('common.tryAgain'), onClick: open });
      }
    });
  return (
    <>
      <DatePickerInput
        label={t('lessons.classDate')}
        description={date === nextClass ? t('lessons.yourNextClass') : undefined}
        value={date}
        onChange={(d) => d && setDate(d)}
        valueFormat="ddd D MMM"
        rightSection={<ChevronDown size={16} strokeWidth={1.5} />}
        rightSectionPointerEvents="none"
        data-autofocus
      />
      <SheetActions>
        <Button variant="subtle" color="gray" c="var(--bemki-ink)" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button onClick={open} loading={pending}>
          {t('lessons.create')}
        </Button>
      </SheetActions>
    </>
  );
}
