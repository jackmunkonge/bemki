'use client';
import { Anchor, Paper, Text } from '@mantine/core';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { approveCards, unapproveCards } from '@/app/actions/cards';
import { LinkButton } from '@/components/links';
import { CardPile } from '@/components/pile/CardPile';
import { PileCard } from '@/components/pile/PileCard';
import { PileControls, PileTouchControls } from '@/components/pile/PileControls';
import pileClasses from '@/components/pile/pile.module.css';
import { usePile } from '@/components/pile/usePile';
import { Roll } from '@/components/Roll';
import type { CourseCode, NoteType } from '@/db/schema';
import { cardFace } from '@/lib/anki/cards';
import { useI18n } from '@/lib/i18n/client';
import classes from './dashboard.module.css';

export type TrayCard = { id: string; front: string; back: string; noteType: NoteType; code: CourseCode };

/** The dashboard's one rich element: the cards waiting, to approve or skip on the spot. */
export function ReviewTray({ cards, total, canExport }: { cards: TrayCard[]; total: number; canExport: boolean }) {
  const { t } = useI18n();
  const pile = usePile({
    cards,
    total,
    accept: async (c: TrayCard) => ((await approveCards([c.id])).skipped ? t('tray.clozeMissing') : undefined),
    undo: async (c) => ((await unapproveCards([c.id])).restored ? undefined : t('inbox.restored')),
    acceptedMessage: (c) => t('tray.approved', { front: cardFace(c).front }),
  });
  const buttons = { onAccept: pile.accept, onSkip: pile.skip, canAccept: !!pile.top, canSkip: pile.pile.length > 1 };

  // Nothing was waiting when the page opened, so there is no count to give.
  const nothing = total === 0 && pile.count === 0;

  return (
    <Paper component="section" className={classes.hero} data-empty={nothing || undefined}>
      <div className={classes.heroText}>
        <Text fz="sm" lh="20px" c="dimmed" visibleFrom="sm">
          {t('dashboard.waitingForApproval')}
        </Text>
        <div className={classes.heroCount}>
          <span className={classes.figure}>
            <Roll value={pile.count} />
          </span>
          <Text lh="24px" c="dimmed">
            {t('dashboard.cardsToCheck', { count: pile.count })}
          </Text>
          {pile.count > 0 && (
            <Anchor component={Link} href="/inbox" hiddenFrom="sm" className={classes.reviewLink}>
              {t('dashboard.reviewAll')}
            </Anchor>
          )}
        </div>
        {pile.count > 0 && (
          <LinkButton href="/inbox" variant="light" visibleFrom="sm" rightSection={<ArrowRight size={16} strokeWidth={1.5} />}>
            {t('dashboard.reviewAllCount', { count: pile.count })}
          </LinkButton>
        )}
      </div>
      <div className={pileClasses.tray}>
        {pile.count > 0 || pile.exits.length > 0 ? (
          <>
            <CardPile pile={pile} label={t('tray.pile')} render={(c) => <PileCard {...c} />} />
            <div className={classes.inTray}>
              <PileControls {...buttons} />
            </div>
          </>
        ) : (
          <div className={`${classes.trayEmpty} bemki-fade`}>
            <Text c="dimmed">{t('dashboard.trayEmpty')}</Text>
            {canExport && (
              <Anchor component={Link} href="/export">
                {t('dashboard.trayExport')}
              </Anchor>
            )}
          </div>
        )}
      </div>
      {pile.count > 0 && (
        <div className={classes.underTray}>
          <PileTouchControls {...buttons} />
        </div>
      )}
    </Paper>
  );
}
