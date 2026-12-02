import './globals.css';
import type { ReactNode } from 'react';
import type { Viewport } from 'next';
import { Analytics } from '@vercel/analytics/next';
import { FxProvider } from '@/components/fx/FxProvider';
import { TooltipHost } from '@/components/ds/TooltipHost';
import { DialogHost } from '@/components/ds/Dialog';
import { RepaintGuard } from '@/components/ds/RepaintGuard';

// Trial build: keep it out of search engines (also enforced by robots.ts and the X-Robots-Tag header in next.config.mjs).
export const metadata = { title: 'Tiên Kiếm', description: 'Game tu tiên treo máy — bản thử nghiệm trực quan', robots: { index: false, follow: false }, appleWebApp: { capable: true, title: 'Tiên Kiếm', statusBarStyle: 'black' as const } };
export const viewport: Viewport = { themeColor: '#060d14', colorScheme: 'dark' };

// Sets the effects level before the first paint (saved choice, or low when the system asks for reduced motion), so nothing flashes.
const FX_INIT = "try{var s=localStorage.getItem('tutien-fx'),m=matchMedia('(prefers-reduced-motion: reduce)').matches;document.documentElement.dataset.fx=(s&&s!=='off'?s:(s||m)?'low':'mid')}catch(e){}";
// Installs public/sw.js once the page has loaded (not on localhost, where pictures are redrawn under the same names while developing).
const SW_INIT = "if('serviceWorker'in navigator&&!/^(localhost|127\\.|192\\.168\\.)/.test(location.hostname))addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})";
const FONTS = ['spectral-normal-500-latin', 'spectral-normal-500-vietnamese', 'cormorant-garamond-normal-500_700-latin', 'cormorant-garamond-normal-500_700-vietnamese'];

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" data-fx="mid" suppressHydrationWarning>
      <head>
        {FONTS.map((f) => <link key={f} rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href={`/fonts/${f}.woff2`} />)}
        <script dangerouslySetInnerHTML={{ __html: FX_INIT }} />
        <script dangerouslySetInnerHTML={{ __html: SW_INIT }} />
      </head>
      <body>
        <FxProvider>
          {children}
          <TooltipHost />
          <DialogHost />
          <RepaintGuard />
        </FxProvider>
        <Analytics />
      </body>
    </html>
  );
}
