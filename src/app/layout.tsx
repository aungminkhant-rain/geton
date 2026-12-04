import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Myanmar } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const myanmar = Noto_Sans_Myanmar({
  subsets: ['myanmar'],
  variable: '--font-noto-sans-myanmar',
  display: 'swap',
  weight: ['400', '500', '600'],
});

export const metadata: Metadata = {
  applicationName: 'Get On Fashion Store',
  title: {
    default: 'Get On Fashion Store',
    template: '%s · Get On Fashion Store',
  },
  description:
    'POS, inventory, COD orders, and owner accounting workspace for Get On Fashion Store',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    title: 'Get On',
    statusBarStyle: 'black-translucent',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: ['/favicon-32.png'],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: '#0a1530',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${myanmar.variable}`}>
        {children}
      </body>
    </html>
  );
}
