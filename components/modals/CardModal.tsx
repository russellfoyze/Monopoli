'use client';

import React from 'react';
import { Card } from '@/lib/boardData';
import { Language, getCardText } from '@/lib/i18n';

interface CardModalProps {
  isOpen: boolean;
  card: Card | null;
  deckType: 'CHANCE' | 'CHEST';
  onConfirm: () => void;
  lang?: Language;
}

export default function CardModal({ isOpen, card, deckType, onConfirm, lang = 'bn' }: CardModalProps) {
  if (!isOpen || !card) return null;

  const isChance = deckType === 'CHANCE';
  const cardTitle = isChance
    ? lang === 'en' ? 'CHANCE' : 'সুযোগ গ্রহণ'
    : lang === 'en' ? 'COMMUNITY CHEST' : 'ভাগ্য পরীক্ষা';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#041007]/60 backdrop-blur-[2px] p-4">
      <div
        className={`w-full max-w-sm p-2 rounded-2xl border shadow-2xl animate-card-reveal ${
          isChance
            ? 'bg-gradient-to-br from-emerald-800 to-emerald-950 border-amber-300/40 text-white'
            : 'bg-gradient-to-br from-pink-700 to-rose-950 border-pink-300/40 text-white'
        }`}
      >
        <div
          className={`rounded-xl border border-dashed p-5 text-center ${
            isChance ? 'border-amber-300/60 bg-black/15' : 'border-pink-200/60 bg-black/15'
          }`}
        >
          <div className="inline-block px-2.5 py-0.5 rounded-full bg-black/30 text-[10px] font-black uppercase tracking-widest text-amber-300 mb-3">
            ★ {cardTitle} ★
          </div>
          <div className="text-5xl mb-3 drop-shadow">{isChance ? '❓' : '🧰'}</div>
          <p className="text-base font-bold leading-relaxed mb-6 font-bengali">
            {getCardText(card, lang)}
          </p>
          <button
            onClick={onConfirm}
            className="retro-btn bg-amber-400 hover:bg-amber-300 text-emerald-950 font-black px-6 py-2.5 text-sm rounded-xl"
          >
            {lang === 'en' ? 'OK Continue ✓' : 'ঠিক আছে ✓'}
          </button>
        </div>
      </div>
    </div>
  );
}
