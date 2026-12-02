import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Myanmar } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const myanmar = Noto_Sans_Myanmar({ subsets: ['myanmar'], variable: '--font-noto-sans-myanmar', display: 'swap', weight: ['400','500','600'] });
export const metadata: Metadata = { title: { default: 'Get On Fashion Store', template: '%s · Get On Fashion Store' }, description: 'Sales and inventory workspace for Get On Fashion Store', manifest: '/manifest.json', appleWebApp: { capable: true, title: 'Get On Fashion', statusBarStyle: 'default' }, icons: { icon: '/icon.svg', apple: '/icon.svg' } };
export const viewport: Viewport = { themeColor: '#0a1530', width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body className={`${inter.variable} ${myanmar.variable}`}>{children}</body></html>; }
