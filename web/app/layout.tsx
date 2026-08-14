import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Manrope } from 'next/font/google';
import { BrandRouteTransition } from '@/components/navigation/brand-route-transition';

export const metadata: Metadata = {
  title: {
    default: '织序',
    template: '%s · 织序',
  },
  description: '面向小微企业的模块化业务管理与工作流平台。',
  icons: {
    icon: '/icon.png?v=20260812',
    shortcut: '/icon.png?v=20260812',
    apple: '/apple-icon.png?v=20260812',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

const manrope = Manrope({ subsets: ['latin'] });

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="zh-CN"
      className={manrope.className}
    >
      <body>
        <BrandRouteTransition>{children}</BrandRouteTransition>
      </body>
    </html>
  );
}
