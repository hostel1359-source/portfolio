import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque } from 'next/font/google';
import './globals.css';

const display = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const description =
  'Manvesh builds AI agents that fix and test code, sandboxed job queues and low-level tools. Walk through the work, from dawn to night.';

export const metadata: Metadata = {
  metadataBase: new URL('https://manvesh.dev'),
  title: 'Manvesh, developer',
  description,
  keywords: ['developer', 'portfolio', 'Manvesh', 'mnvvshu', 'AI agents', 'MCP', 'TypeScript', 'Python', 'Go', 'Rust'],
  authors: [{ name: 'Manvesh', url: 'https://github.com/mnvvshu' }],
  openGraph: {
    title: 'Manvesh, developer',
    description,
    url: 'https://manvesh.dev',
    siteName: 'Manvesh',
    type: 'website',
    locale: 'en_US',
  },
  twitter: { card: 'summary_large_image', title: 'Manvesh, developer', description },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: '#f3b6bd', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={display.variable}>
      <body>{children}</body>
    </html>
  );
}
