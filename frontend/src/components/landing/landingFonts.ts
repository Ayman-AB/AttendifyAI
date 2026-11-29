import { Bricolage_Grotesque, Geist, Geist_Mono } from 'next/font/google';

export const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['600', '700'],
  display: 'swap',
  variable: '--font-landing-display',
});

export const geistSans = Geist({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-landing-sans',
});

// Single weight string to satisfy Turbopack's one-entry constraint
export const geistMono = Geist_Mono({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  variable: '--font-landing-mono',
});

export const portalTheme = `portal-page ${bricolageGrotesque.variable} ${geistSans.variable} ${geistMono.variable}`;
