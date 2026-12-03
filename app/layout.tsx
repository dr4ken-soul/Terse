import type { Metadata } from 'next';
import { Archivo, IBM_Plex_Mono, Inter } from 'next/font/google';
import './globals.css';
import { AppProvider } from '@/components/providers/AppProvider';
import { CanvasBackdrop } from '@/components/ui/CanvasBackdrop';
import { Shell } from '@/components/layout/Shell';
import { Footer } from '@/components/layout/Footer';

const archivo = Archivo({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-archivo',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-ibm-plex-mono',
  display: 'swap',
});

const LEAD_DESCRIPTION =
  'A circuit with twice the gates it needs costs twice as much to ship. Terse finds the smaller one.';

export const metadata: Metadata = {
  title: 'Terse',
  description: LEAD_DESCRIPTION,
  openGraph: {
    title: 'Terse',
    description: LEAD_DESCRIPTION,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${inter.variable} ${ibmPlexMono.variable}`}
    >
      <body className="relative min-h-dvh bg-[var(--bg)] text-[var(--ink)] antialiased">
        <AppProvider>
          <CanvasBackdrop />
          <Shell>{children}</Shell>
          <Footer />
        </AppProvider>
      </body>
    </html>
  );
}
