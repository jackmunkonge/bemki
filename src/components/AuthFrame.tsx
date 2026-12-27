import { Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { accentVars } from '@/theme/theme';
import type { Mode } from '@/theme/tokens';
import classes from './auth.module.css';
import { Logo } from './Logo';
import { PileCard } from './pile/PileCard';
import pile from './pile/pile.module.css';

// Fixed samples, never real content.
const SAMPLES = [
  { front: 'saudade', back: 'a longing for what is gone', code: 'pt-br' },
  { front: 'umutende', back: 'peace', code: 'bemba' },
  { front: 'devagar', back: 'slowly', code: 'pt-br' },
] as const;

/** Sign-in, setup, invite, reset and onboarding: the form, with a tray of cards beside it from tablet up. */
export function AuthFrame({ title, subtitle, eyebrow, mode = 'student', children }: { title: ReactNode; subtitle?: ReactNode; eyebrow?: string; mode?: Mode; children: ReactNode }) {
  return (
    <main className={classes.page} style={accentVars(mode)} data-auth>
      <div className={classes.logo}>
        <Logo />
      </div>
      <div className={classes.tray} aria-hidden>
        <div className={`${pile.pile} ${classes.pile}`}>
          {SAMPLES.map((s, pos) => (
            <div key={s.front} className={pile.card} data-pos={pos} style={{ cursor: 'default' }}>
              <PileCard {...s} />
            </div>
          ))}
        </div>
      </div>
      {/* Each step of an invite fades in over the last */}
      <div className={`${classes.form} bemki-fade`} key={eyebrow}>
        <div className={classes.head}>
          {eyebrow && (
            <Text fz="sm" lh="20px" c="dimmed" mb={4}>
              {eyebrow}
            </Text>
          )}
          <Title order={1} fz={{ base: 20, sm: 28 }} lh={{ base: '28px', sm: '36px' }}>
            {title}
          </Title>
          {subtitle && (
            <Text c="dimmed" fz="sm" lh="20px" mt={4}>
              {subtitle}
            </Text>
          )}
        </div>
        {children}
      </div>
    </main>
  );
}
