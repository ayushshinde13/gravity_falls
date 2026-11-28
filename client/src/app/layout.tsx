import type { Metadata } from 'next';
import { LanguageProvider } from '@/context/LanguageContext';
import { AssistantProvider } from '@/state/AssistantProvider';
import './globals.css';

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
    <html lang="en">
      <body className="min-h-screen bg-[#FBF6EC] font-sans text-[#1A1A17]">
        <LanguageProvider>
          <AssistantProvider>{children}</AssistantProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
