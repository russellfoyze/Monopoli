import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'বাংলা মনোপলি — ধনী হবার মজার খেলা (3D)',
  description: 'Full-Stack 3D Multiplayer Bangladeshi Monopoly Game with viral meme dialogues & WebRTC multiplayer.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="bn">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Noto+Sans+Bengali:wght@600;700;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-bengali text-slate-100 select-none overflow-hidden bg-[#0d1a10]">
        {children}
      </body>
    </html>
  );
}
