import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/dropzone/styles.css';
import './globals.css';
import { ColorSchemeScript, mantineHtmlProps } from '@mantine/core';
import type { Metadata, Viewport } from 'next';
import { Nunito_Sans } from 'next/font/google';
import { getI18n } from '@/lib/i18n/server';
import { classScope } from '@/lib/services/classes';
import { currentUser } from '@/lib/session';
import { tints, tokens } from '@/theme/tokens';
import { Providers } from './providers';

const nunito = Nunito_Sans({ subsets: ['latin', 'latin-ext'], weight: ['400', '600'], variable: '--font-nunito-sans' });

export const metadata: Metadata = {
  title: { default: 'Bemki', template: '%s · Bemki' },
  description: 'Lesson content to Anki cards, homework and class times',
  applicationName: 'Bemki',
  appleWebApp: { capable: true, title: 'Bemki', statusBarStyle: 'default' },
  robots: { index: false, follow: false },
};

/** The class on screen, which tints the student view. Null for teachers and signed-out pages. */
async function currentTint() {
  const user = await currentUser();
  return user ? ((await classScope(user)).current?.code ?? null) : null;
}

export async function generateViewport(): Promise<Viewport> {
  const tint = await currentTint();
  return { themeColor: tint ? tints[tint].paper : tokens.paper, width: 'device-width', initialScale: 1 };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  const { locale, messages } = await getI18n(user?.locale);
  const mode = user?.role === 'teacher' ? 'teacher' : 'student';
  return (
    <html lang={locale} data-class={(await currentTint()) ?? undefined} {...mantineHtmlProps} className={nunito.variable}>
      <head>
        <ColorSchemeScript forceColorScheme="light" />
      </head>
      <body>
        <Providers mode={mode} locale={locale} messages={messages}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
