'use client';

import React, { useState, useRef, useEffect } from 'react';
import { soundEngine } from '@/lib/soundEngine';
import { Language } from '@/lib/i18n';

interface SoundboardBarProps {
  onTriggerSound: (key: string) => void;
  memeInfo: { tag: string; text: string; visible: boolean } | null;
  popoverAlign?: 'left' | 'right';
  showToast?: boolean;
  fullWidth?: boolean;
  lang?: Language;
}

const SOUND_BUTTONS = [
  { key: 'garib', labelBn: '🤣 গরিব মেম', labelEn: '🤣 Garib Meme', cls: 'bg-[#b45309] hover:bg-[#d97706]' },
  { key: 'alag_level', labelBn: '😎 আলাদা লেভেল', labelEn: '😎 Next Level', cls: 'bg-[#15803d] hover:bg-[#16a34a]' },
  { key: 'chin_tapak', labelBn: '😈 চিন তাপাক', labelEn: '😈 Chin Tapak', cls: 'bg-[#7e22ce] hover:bg-[#9333ea]' },
  { key: 'kya_ho_gaya', labelBn: '😭 কী হয়ে গেল', labelEn: '😭 Kya Ho Gaya', cls: 'bg-[#b91c1c] hover:bg-[#dc2626]' },
  { key: 'sun_raha', labelBn: '🤯 কী শুনলাম!', labelEn: '🤯 Sun Raha Hai', cls: 'bg-[#be123c] hover:bg-[#e11d48]' },
  { key: 'faaaah', labelBn: '😱 ফাঁআআআহ!', labelEn: '😱 Faaaah!', cls: 'bg-[#9a3412] hover:bg-[#c2410c]' },
  { key: 'depression', labelBn: '💀 ডিপ্রেশন', labelEn: '💀 Depression', cls: 'bg-[#334155] hover:bg-[#475569]' },
  { key: 'tuturu', labelBn: '💃 জমে ক্ষীর!', labelEn: '💃 Super Fun!', cls: 'bg-[#0369a1] hover:bg-[#0284c7]' },
];

export default function SoundboardBar({
  onTriggerSound,
  memeInfo,
  popoverAlign = 'left',
  showToast = true,
  fullWidth = false,
  lang = 'bn',
}: SoundboardBarProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const trigger = (key: string) => {
    soundEngine.playViral(key);
    onTriggerSound(key);
    setOpen(false);
  };

  return (
    <>
      {/* Mobile / Compact Reaction Toast */}
      {showToast && memeInfo && memeInfo.visible && (
        <div className="md:hidden fixed bottom-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3 w-full max-w-md flex justify-center">
          <div className="retro-panel-dark border-amber-400/70 text-[#fde047] px-3 py-1.5 text-center animate-pop flex items-center gap-2 max-w-[92vw]">
            <span className="text-[10px] font-black uppercase bg-rose-700 text-white px-2 py-0.5 rounded-full flex-shrink-0">
              {memeInfo.tag}
            </span>
            <span className="text-xs font-bold leading-snug line-clamp-2 text-left font-bengali">
              {memeInfo.text}
            </span>
          </div>
        </div>
      )}

      {/* Compact Popover Soundboard Menu Trigger */}
      <div
        ref={wrapRef}
        className={`relative pointer-events-auto ${fullWidth ? 'flex w-full' : 'inline-flex'}`}
      >
        {open && (
          <div
            className={`absolute bottom-full mb-2 z-40 retro-panel-dark p-2 grid grid-cols-2 gap-1.5 animate-pop w-[238px] sm:w-[258px] ${
              popoverAlign === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            <div className="col-span-2 flex items-center justify-between px-1 pb-1 border-b border-emerald-400/15 text-[10px] font-black text-amber-300">
              <span>{lang === 'en' ? '🎙️ Fun Dialogues & Sounds' : '🎙️ মজার ডায়লগ ও সাউন্ড'}</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-emerald-200/70 hover:text-white px-1"
              >
                ✕
              </button>
            </div>
            {SOUND_BUTTONS.map((b) => (
              <button
                key={b.key}
                type="button"
                onClick={() => trigger(b.key)}
                className={`retro-btn ${b.cls} text-white px-2 py-1.5 text-[11px] font-bold whitespace-nowrap truncate`}
              >
                {lang === 'en' ? b.labelEn : b.labelBn}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          title={lang === 'en' ? 'Fun Sounds & Dialogues' : 'মজার সাউন্ড ও ডায়লগ'}
          className={`retro-btn px-2 sm:px-2.5 py-1.5 text-xs font-black flex items-center justify-center gap-1 whitespace-nowrap ${
            fullWidth ? 'w-full' : ''
          } ${
            open
              ? 'bg-[#facc15] text-[#051c0c]'
              : 'bg-[#173d24] hover:bg-[#1f5230] text-[#fde047]'
          }`}
        >
          <span>😂</span>
          <span className={fullWidth ? 'inline' : 'hidden sm:inline'}>
            {lang === 'en' ? 'Sounds' : 'সাউন্ড'}
          </span>
        </button>
      </div>
    </>
  );
}
