'use client';

import React from 'react';
import { Player, getTokenMeta } from '@/lib/boardData';
import { Language } from '@/lib/i18n';

interface VictoryModalProps {
  isOpen: boolean;
  winner: Player | null;
  onRestart: () => void;
  lang?: Language;
}

export default function VictoryModal({ isOpen, winner, onRestart, lang = 'bn' }: VictoryModalProps) {
  if (!isOpen || !winner) return null;
  const tok = getTokenMeta(winner.token);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#030d06]/35 backdrop-blur-[1.5px] p-4">
      <div
        className="w-full max-w-md retro-panel-dark border-2 shadow-2xl animate-pop overflow-hidden"
        style={{
          borderColor: winner.color,
          boxShadow: `0 0 40px ${winner.color}55, 0 24px 60px rgba(0,0,0,0.65)`,
        }}
      >
        <div className="retro-titlebar px-4 py-2.5 text-center flex items-center justify-center gap-2">
          <span className="text-xs font-black tracking-widest text-[#fde047] uppercase">
            🏁 ★ {lang === 'en' ? 'GAME OVER • CHAMPION' : 'GAME OVER • চ্যাম্পিয়ন'} ★ 🏁
          </span>
        </div>
        <div className="p-6 text-center bg-gradient-to-b from-emerald-900/75 to-emerald-950/95">
          <div className="text-6xl mb-2 drop-shadow-lg animate-bounce">👑</div>
          <div
            className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-black/45 border mb-3"
            style={{ borderColor: winner.color }}
          >
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center text-sm shadow-sm"
              style={{ backgroundColor: winner.color }}
            >
              {tok?.icon || '🏎️'}
            </span>
            <span className="text-sm font-black text-amber-300">{winner.name}</span>
          </div>
          <h2 className="text-2xl font-black text-[#fde047] mb-3 font-vintage">
            {lang === 'en' ? 'Grand Monopoly Tycoon!' : 'বাংলার সেরা কোটিপতি!'}
          </h2>
          <div className="retro-lcd p-3.5 mb-5 text-sm font-bengali text-[#e9f5df] rounded-xl">
            {lang === 'en' ? (
              <>
                <strong className="text-[#fde047] font-black">{winner.name}</strong> has emerged victorious with{' '}
                <span className="font-mono font-black text-[#4ade80]">৳{winner.money}</span> and a massive real estate empire!
              </>
            ) : (
              <>
                <strong className="text-[#fde047] font-black">{winner.name}</strong>{' '}
                <span className="font-mono font-black text-[#4ade80]">৳{winner.money}</span> আর
                বিশাল সম্পত্তি নিয়ে আজকের খেলায় চ্যাম্পিয়ন হয়েছেন!
              </>
            )}
          </div>
          <button
            onClick={onRestart}
            className="retro-btn bg-amber-400 hover:bg-amber-300 text-[#051c0c] font-black px-6 py-3 text-sm rounded-xl"
          >
            {lang === 'en' ? '🔄 Play Again' : '🔄 নতুন খেলা শুরু করুন'}
          </button>
        </div>
      </div>
    </div>
  );
}
