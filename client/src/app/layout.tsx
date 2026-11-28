import type { Metadata } from 'next';
import {
  Noto_Sans,
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
  Noto_Serif,
} from 'next/font/google';
import { LanguageProvider } from '@/context/LanguageContext';
import { AssistantProvider } from '@/state/AssistantProvider';
import './globals.css';

const notoSerif = Noto_Serif({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-noto-serif',
  display: 'swap',
});

const notoSans = Noto_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-sans',
  display: 'swap',
});

const notoBengali = Noto_Sans_Bengali({
  subsets: ['bengali'],
  weight: ['400', '600', '700'],
  variable: '--font-noto-bengali',
  display: 'swap',
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '600', '700'],
  variable: '--font-noto-devanagari',
  display: 'swap',
});

export const metadata: Metadata = {
  title: "Sahayak — Kolkata's Voice Assistant",
  description:
    'Hands-free voice assistant for senior citizens and persons with disabilities in Kolkata. Speak in Bengali, Hindi, or English.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${notoSerif.variable} ${notoSans.variable} ${notoBengali.variable} ${notoDevanagari.variable}`}
    >
      <body className="min-h-screen bg-[#FBF6EC] font-sans text-[#1A1A17]">
        <LanguageProvider>
          <AssistantProvider>{children}</AssistantProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
