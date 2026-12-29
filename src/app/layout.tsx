import type { Metadata } from 'next';
import {
  Space_Grotesk,
  JetBrains_Mono,
  Gloria_Hallelujah,
  Caveat,
  Instrument_Serif,
  Silkscreen,
} from 'next/font/google';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

const gloriaHallelujah = Gloria_Hallelujah({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-gloria',
  display: 'swap',
});

const caveat = Caveat({
  subsets: ['latin'],
  variable: '--font-caveat',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  weight: '400',
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--font-instrument-serif',
  display: 'swap',
});

const silkscreen = Silkscreen({
  weight: ['400', '700'],
  subsets: ['latin'],
  variable: '--font-silkscreen',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Manvesh — Developer Portfolio',
  description:
    'Developer building autonomous AI engineering systems, MCP servers, distributed sandboxes, and low-level system utilities.',
  keywords: [
    'developer',
    'portfolio',
    'Manvesh',
    'mnvvshu',
    'AI agents',
    'MCP',
    'TypeScript',
    'Python',
    'Go',
    'Rust',
  ],
  authors: [{ name: 'Manvesh', url: 'https://github.com/mnvvshu' }],
  openGraph: {
    title: 'Manvesh — Developer Portfolio',
    description:
      'Passionate developer building AI systems, blockchain tools, and high-performance applications.',
    url: 'https://manvesh.dev',
    siteName: 'Manvesh Portfolio',
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Manvesh — Developer Portfolio',
    description:
      'Passionate developer building AI systems, blockchain tools, and high-performance applications.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} ${gloriaHallelujah.variable} ${caveat.variable} ${instrumentSerif.variable} ${silkscreen.variable}`}
    >
      <head>
        <meta name="theme-color" content="#efe7d6" />
      </head>
      <body className="bg-paper text-ink font-display antialiased">
        {children}
      </body>
    </html>
  );
}
