import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import './globals.css';

const display = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-display',
  display: 'swap',
});

const description =
  'Manvesh builds AI agents that fix and test code, sandboxed job queues and low-level tools. Walk through the work, from dawn to night.';

export const metadata: Metadata = {
  metadataBase: new URL('https://manvesh.dev'),
  title: 'Manvesh',
  description,
  keywords: ['developer', 'portfolio', 'Manvesh', 'mnvvshu', 'AI agents', 'MCP', 'TypeScript', 'Python', 'Go', 'Rust'],
  authors: [{ name: 'Manvesh', url: 'https://github.com/mnvvshu' }],
  openGraph: {
    title: 'Manvesh',
    description,
    url: 'https://manvesh.dev',
    siteName: 'Manvesh',
    type: 'website',
    locale: 'en_US',
  },
  twitter: { card: 'summary_large_image', title: 'Manvesh', description },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: '#0c0f14', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={display.variable}>
      <body>{children}</body>
    </html>
  );
}
