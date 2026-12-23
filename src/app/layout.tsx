import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/dropzone/styles.css';
import './globals.css';
import { ColorSchemeScript, mantineHtmlProps } from '@mantine/core';
import type { Metadata, Viewport } from 'next';
import { Nunito_Sans } from 'next/font/google';
import { getI18n } from '@/lib/i18n/server';
import { currentUser } from '@/lib/session';
import { Providers } from './providers';

const nunito = Nunito_Sans({ subsets: ['latin', 'latin-ext'], weight: ['400', '600'], variable: '--font-nunito-sans' });

export const metadata: Metadata = {
  title: { default: 'Bemki', template: '%s · Bemki' },
  description: 'Lesson content to Anki cards, homework and class times',
  applicationName: 'Bemki',
  appleWebApp: { capable: true, title: 'Bemki', statusBarStyle: 'default' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#FAF7F2',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  const { locale, messages } = await getI18n(user?.locale);
  const mode = user?.role === 'teacher' ? 'teacher' : 'student';
  return (
    <html lang={locale} {...mantineHtmlProps} className={nunito.variable}>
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
