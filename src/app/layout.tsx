import type { Metadata, Viewport } from 'next';
import { MotionConfig } from 'framer-motion';
import { PwaManager } from '@/components/PwaManager';
import { SmoothScrollProvider } from '@/components/SmoothScrollProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'MJ Anniversary — Kenangan Bogor',
  description:
    'Kejutan anniversary 2 tahun dan perjalanan jejak Kota & Kabupaten Bogor untuk MJ.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'MJ Journey',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/icons/icon-hf-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-hf-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon-hf.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#FFF8F5',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Poppins:wght@400;500;600&family=Spline+Sans+Mono:wght@500;600&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
          rel="stylesheet"
        />
      </head>
      <body className="bg-surface text-on-surface font-body antialiased selection:bg-secondary-container selection:text-on-secondary-container">
        <MotionConfig reducedMotion="user">
          <SmoothScrollProvider>{children}</SmoothScrollProvider>
          <PwaManager />
        </MotionConfig>
      </body>
    </html>
  );
}
