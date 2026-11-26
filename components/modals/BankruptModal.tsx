'use client';

import React from 'react';
import { Player, TOKEN_LIST } from '@/lib/boardData';
import { Language } from '@/lib/i18n';

interface BankruptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  player: Player | undefined;
  propCount: number;
  lang?: Language;
}

export default function BankruptModal({
  isOpen,
  onClose,
  onConfirm,
  player,
  propCount,
  lang = 'bn',
}: BankruptModalProps) {
  if (!isOpen || !player) return null;

  const tok = TOKEN_LIST.find((t) => t.id === player.token);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#041007]/85 backdrop-blur-md p-3 sm:p-4">
      <div className="w-full max-w-md retro-panel-dark border-rose-500/60 shadow-2xl animate-pop overflow-hidden">
        <div className="retro-titlebar px-4 py-2.5 flex items-center justify-between bg-gradient-to-r from-rose-900 to-rose-950">
          <span className="text-xs font-black tracking-widest text-[#fde047] uppercase">
            🏳️ {lang === 'en' ? 'DECLARE BANKRUPTCY • SURRENDER' : 'দেউলিয়া ঘোষণা • ম্যাচ শেষ'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-white hover:text-rose-200 font-black text-sm px-1"
          >
            ✕
          </button>
        </div>

        <div className="p-5 sm:p-6 bg-[#0c1e13]/90 text-center flex flex-col items-center">
          <div className="text-5xl mb-2 drop-shadow">💀</div>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/40 border border-white/15 mb-3">
            <span
              className="w-6 h-6 rounded-lg flex items-center justify-center text-sm shadow-sm"
              style={{ backgroundColor: player.color }}
            >
              {tok?.icon || '👤'}
            </span>
            <span className="text-sm font-black text-amber-300">{player.name}</span>
            <span className="font-mono text-xs text-emerald-300 font-bold">
              ৳{player.money} • 🏠{propCount}
            </span>
          </div>

          <h3 className="text-base sm:text-lg font-black text-rose-300 mb-2 font-vintage">
            {lang === 'en' ? 'End Your Match Early?' : 'আপনি কি খেলা থেকে বিদায় নিতে চান?'}
          </h3>

          <div className="retro-inset p-3 mb-5 text-xs text-emerald-100/90 leading-relaxed rounded-xl text-left font-bengali">
            {lang === 'en' ? (
              <p>
                Declaring bankruptcy will forfeit your turn and surrender the match. All your remaining{' '}
                <strong className="text-amber-300">{propCount} properties</strong> will be returned to the bank or creditor,
                and you will spectate the rest of the game live with other players.
              </p>
            ) : (
              <p>
                দেউলিয়া ঘোষণা করলে আপনার ম্যাচ এখানেই শেষ হবে। আপনার অধীনে থাকা{' '}
                <strong className="text-amber-300">{propCount}টি সম্পত্তি</strong> মুক্ত বা পাওনাদারের কাছে হস্তান্তরিত হবে,
                এবং আপনি দর্শক হিসেবে বাকি খেলা লাইভ দেখতে পারবেন।
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 w-full justify-center">
            <button
              type="button"
              onClick={onClose}
              className="retro-btn bg-[#264b33] hover:bg-[#346344] text-emerald-100 font-bold px-4 py-2.5 text-xs rounded-xl flex-1 order-2 sm:order-1"
            >
              {lang === 'en' ? '✕ No, Keep Playing' : '✕ না, খেলা চালিয়ে যাব'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onConfirm();
              }}
              className="retro-btn bg-gradient-to-r from-[#dc2626] to-[#991b1b] hover:from-[#ef4444] hover:to-[#b91c1c] text-[#fde047] font-black px-5 py-2.5 text-xs rounded-xl flex-1 shadow-lg order-1 sm:order-2"
            >
              {lang === 'en' ? '🏳️ Yes, Declare Bankrupt' : '🏳️ হ্যাঁ, দেউলিয়া ঘোষণা করুন'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
