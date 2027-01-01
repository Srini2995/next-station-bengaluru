import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { Header } from '@/components/chrome/header';
import { CityCanvas } from '@/components/world/canvas';
import { site } from '@/lib/site';
import '@/styles/base.css';
import '@/styles/city.css';
import '@/styles/explore.css';
import '@/styles/pages.css';

const latin = localFont({
  src: './fonts/anek-latin.woff2',
  weight: '400 700',
  declarations: [{ prop: 'font-stretch', value: '80% 125%' }],
  variable: '--latin',
  display: 'swap',
  adjustFontFallback: 'Arial',
});
const kannada = localFont({
  src: './fonts/anek-kannada.woff2',
  weight: '400 700',
  declarations: [
    { prop: 'unicode-range', value: 'U+0C80-0CFF, U+0951-0952, U+0964-0965, U+200C-200D, U+25CC' },
  ],
  variable: '--kannada',
  display: 'swap',
  adjustFontFallback: false,
});
const story = localFont({
  src: './fonts/tiro.woff2',
  weight: '400',
  variable: '--story',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name}: the city in 3D, as it is this minute`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  alternates: { canonical: './' },
  openGraph: {
    type: 'website',
    siteName: site.name,
    locale: 'en_IN',
    url: './',
    images: [
      {
        url: '/share/home.jpg',
        width: 1200,
        height: 630,
        alt: 'Bengaluru seen from above at dusk, with the metro lines in their colours',
      },
    ],
  },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true, 'max-image-preview': 'large' },
};

export const viewport: Viewport = {
  themeColor: '#0c2f24',
  colorScheme: 'light',
  viewportFit: 'cover',
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en-IN"
      className={`${latin.variable} ${kannada.variable} ${story.variable}`}
      data-scroll-behavior="smooth"
    >
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        <CityCanvas />
        <Header />
        {children}
      </body>
    </html>
  );
}
