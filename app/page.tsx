'use client';

import dynamic from 'next/dynamic';

const GameClient = dynamic(() => import('@/components/GameClient'), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-[#0d1a10] text-emerald-300">
      <div className="flex flex-col items-center gap-3">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent"></div>
        <div className="text-xl font-bold font-bengali">বাংলা মনোপলি ৩ডি লোড হচ্ছে...</div>
        <div className="text-xs text-emerald-400/70">ধনী হবার মজার খেলা • প্রস্তুত হচ্ছে</div>
      </div>
    </div>
  ),
});

export default function HomePage() {
  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden">
      <GameClient />
    </main>
  );
}
