import { Box } from '@mantine/core';

export function SlideThumb({ url, size = 'md' }: { url: string; size?: 'md' | 'lg' }) {
  const w = size === 'lg' ? 160 : 64;
  return (
    <Box
      w={w}
      h={Math.round(w * 0.5625)}
      style={{ borderRadius: 6, border: '1px solid var(--bemki-line)', overflow: 'hidden', background: 'var(--bemki-sunken)', flexShrink: 0 }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    </Box>
  );
}

export function MoreThumb({ n }: { n: number }) {
  return (
    <Box
      w={44}
      h={36}
      style={{ borderRadius: 6, background: 'var(--bemki-sunken)', display: 'grid', placeItems: 'center', fontSize: 12, color: 'var(--bemki-ink-muted)', flexShrink: 0 }}
      className="tabular"
    >
      +{n}
    </Box>
  );
}
