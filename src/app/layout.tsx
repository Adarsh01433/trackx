import type { Metadata } from 'next';
import './globals.css';
import TrackXProvider from '@/lib/trackx-provider';

export const metadata: Metadata = {
  title: 'TrackX — Error & App Health Monitoring',
  description: 'Production error tracking, UI/UX health, live logs, and uptime monitoring for React Native & Expo apps.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans bg-zinc-950 text-zinc-50 min-h-screen antialiased">
        <TrackXProvider>{children}</TrackXProvider>
      </body>
    </html>
  );
}
