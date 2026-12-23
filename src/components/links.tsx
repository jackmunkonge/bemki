'use client';
import { Anchor, Button, UnstyledButton, type AnchorProps, type ButtonProps, type UnstyledButtonProps } from '@mantine/core';
import Link from 'next/link';
import type { ReactNode } from 'react';

// Mantine components rendered as Next links. Server components can't pass
// `component={Link}` across the client boundary, so they use these instead.
export function LinkButton({ href, children, ...props }: ButtonProps & { href: string; children?: ReactNode }) {
  return (
    <Button component={Link} href={href} {...props}>
      {children}
    </Button>
  );
}

export function LinkAnchor({ href, children, ...props }: AnchorProps & { href: string; children?: ReactNode }) {
  return (
    <Anchor component={Link} href={href} {...props}>
      {children}
    </Anchor>
  );
}

export function LinkRow({ href, children, ...props }: UnstyledButtonProps & { href: string; children?: ReactNode; className?: string }) {
  return (
    <UnstyledButton component={Link} href={href} {...props}>
      {children}
    </UnstyledButton>
  );
}
