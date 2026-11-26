'use client';

import React from 'react';
import { GameState, HouseRules, Player, PlayerTokenType, TOKEN_LIST } from '@/lib/boardData';

interface LobbyModalProps {
  isOpen: boolean;
  state: GameState;
  isHost: boolean;
  roomCode: string;
  localPlayer: Player | undefined;
  onUpdateProfile: (name: string, token: PlayerTokenType) => void;
  onAddBot: () => void;
  onRemovePlayer: (playerId: string) => void;
  onUpdateRules: (rules: Partial<HouseRules>) => void;
  onStartGame: () => void;
  onCopyLink: () => void;
}

export default function LobbyModal({
  isOpen,
  state,
  isHost,
  roomCode,
  localPlayer,
  onUpdateProfile,
  onAddBot,
  onRemovePlayer,
  onUpdateRules,
  onStartGame,
  onCopyLink,
}: LobbyModalProps) {
  if (!isOpen) return null;

  const selectedToken = localPlayer?.token || 'tophat';

  return (
    <div className="fixed inset-0 z-40 bg-[#041109]/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-4xl max-h-[94dvh] flex flex-col retro-panel-dark animate-pop my-auto overflow-hidden">
        {/* Modern Glass Titlebar */}
        <div className="retro-titlebar px-3.5 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-[#fde047] to-[#eab308] text-[#7f1d1d] font-black px-3 py-1.5 rounded-xl border border-amber-200/40 shadow-lg vintage-title text-base sm:text-xl tracking-wide">
              বাংলা মনোপলি
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-[#fde047] text-sm sm:text-base leading-tight font-vintage">
                  ধনী হবার মজার খেলা
                </h1>
                <span className="bg-emerald-400/20 text-emerald-200 border border-emerald-400/30 px-2 py-0.5 rounded-full text-[10px] font-bold">
                  3D Edition
                </span>
              </div>
              <p className="text-emerald-100/80 text-[11px] sm:text-xs mt-0.5">
                ৪০টি বাংলাদেশি শহর • রিয়েল-টাইম অডিও রিঅ্যাকশন • ২ থেকে ৬ জন প্লেয়ার
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 retro-inset px-3 py-1.5">
            <span className="text-[11px] text-emerald-200/80 font-semibold">রুম কোড:</span>
            <strong className="font-mono text-xs sm:text-sm text-[#4ade80] font-bold tracking-wider">
              {roomCode}
            </strong>
            <button
              onClick={onCopyLink}
              className="retro-btn bg-[#facc15] hover:bg-[#fde047] text-[#051c0c] font-black text-[11px] px-2.5 py-1 rounded-lg"
            >
              🔗 লিংক কপি
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 p-3 sm:p-5 overflow-y-auto flex-1 bg-[#0a2114]/70">
          {/* Left Column: Player Profile, Visual Token Grid & Roster */}
          <div className="md:col-span-7 flex flex-col gap-3 sm:gap-4">
            <div className="retro-panel-card p-3 sm:p-4">
              <div className="flex items-center justify-between border-b border-emerald-900/15 pb-1.5 mb-2.5">
                <h2 className="text-xs font-black uppercase tracking-wider text-emerald-900">
                  👤 আপনার প্রোফাইল ও ৩ডি গুটি
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-900/10 text-emerald-800">
                  লাইভ প্রিভিউ
                </span>
              </div>

              <div className="mb-3">
                <label className="text-[11px] font-bold text-emerald-900 block mb-1">
                  আপনার নাম
                </label>
                <input
                  type="text"
                  value={localPlayer?.name || ''}
                  maxLength={16}
                  onChange={(e) =>
                    onUpdateProfile(e.target.value, selectedToken)
                  }
                  className="w-full retro-inset-light px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
                  placeholder="কোটিপতি বস"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-emerald-900 block mb-1.5">
                  আপনার পছন্দের ৩ডি গুটি বেছে নিন
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {TOKEN_LIST.map((t) => {
                    const active = selectedToken === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          onUpdateProfile(localPlayer?.name || 'কোটিপতি বস', t.id)
                        }
                        className={`flex flex-col items-center justify-center gap-0.5 p-2 rounded-xl border transition ${
                          active
                            ? 'bg-emerald-700 text-white border-emerald-900 shadow-md ring-2 ring-amber-400'
                            : 'bg-white/80 hover:bg-emerald-50 text-emerald-950 border-emerald-900/20'
                        }`}
                      >
                        <span className="text-xl leading-none">{t.icon}</span>
                        <span className="text-[10px] font-bold truncate max-w-full">
                          {t.label.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="retro-panel-card p-3 sm:p-4 flex-1 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-emerald-900/15 pb-1.5 mb-2.5">
                <h2 className="text-xs font-black uppercase tracking-wider text-emerald-900">
                  🎲 খেলোয়াড় তালিকা ({state.players.length}/6)
                </h2>
                {isHost && (
                  <div className="flex items-center gap-1.5">
                    {state.players.some((p) => p.isBot) && (
                      <button
                        type="button"
                        onClick={() => {
                          const lastBot = [...state.players].reverse().find((p) => p.isBot);
                          if (lastBot) onRemovePlayer(lastBot.id);
                        }}
                        className="retro-btn bg-rose-600 hover:bg-rose-500 text-white text-xs font-black px-2.5 py-1 rounded-lg"
                      >
                        − বট বাদ দিন
                      </button>
                    )}
                    {state.players.length < 6 && (
                      <button
                        type="button"
                        onClick={onAddBot}
                        className="retro-btn bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black px-3 py-1 rounded-lg"
                      >
                        + AI বট যোগ করুন
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 flex-1">
                {state.players.map((p) => {
                  const tokenObj = TOKEN_LIST.find((t) => t.id === p.token);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 bg-white/85 border border-emerald-900/15 rounded-xl px-3 py-2 shadow-sm"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-sm border border-black/20 flex-shrink-0 shadow-sm"
                          style={{ backgroundColor: p.color }}
                        >
                          {tokenObj?.icon || '🎩'}
                        </span>
                        <span className="text-xs sm:text-sm font-black text-[#06180c] truncate">
                          {p.name}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                            p.isBot
                              ? 'bg-slate-800 text-amber-300'
                              : 'bg-emerald-700 text-white'
                          }`}
                        >
                          {p.isBot ? 'AI বট' : 'খেলোয়াড়'}
                        </span>
                      </div>
                      {isHost && p.isBot && (
                        <button
                          type="button"
                          onClick={() => onRemovePlayer(p.id)}
                          title="এই AI বটটি সরিয়ে দিন"
                          className="retro-btn bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black px-2.5 py-1 rounded-lg flex-shrink-0"
                        >
                          ✕ বাদ দিন
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <p className="text-[11px] font-semibold text-emerald-900/75 mt-3 leading-relaxed border-t border-emerald-900/10 pt-2">
                💡 উপরের রুম লিংক বন্ধুদের পাঠিয়ে মাল্টিপ্লেয়ার খেলুন, অথবা ৬ জন পর্যন্ত AI বটের সাথে খেলুন!
              </p>
            </div>
          </div>

          {/* Right Column: House Rules & Start */}
          <div className="md:col-span-5 retro-panel-card p-3 sm:p-4 flex flex-col gap-2.5">
            <h2 className="text-xs font-black uppercase tracking-wider text-emerald-900 border-b border-emerald-900/15 pb-1.5">
              ⚙️ খেলার নিয়ম ও অপশন
            </h2>

            <div className="flex items-center justify-between text-xs sm:text-sm bg-white/80 border border-emerald-900/15 rounded-xl px-3 py-2">
              <span className="font-bold text-[#0b2413]">শুরুর টাকা</span>
              <select
                disabled={!isHost}
                value={state.rules.startingCash}
                onChange={(e) =>
                  onUpdateRules({ startingCash: Number(e.target.value) })
                }
                className="retro-lcd px-2.5 py-1 text-xs font-mono font-bold focus:outline-none"
              >
                <option value={1000}>৳1,000 (দ্রুত)</option>
                <option value={1500}>৳1,500 (ক্লাসিক)</option>
                <option value={2000}>৳2,000 (ধনী)</option>
                <option value={2500}>৳2,500 (কোটিপতি)</option>
              </select>
            </div>

            {[
              {
                key: 'doubleRent' as const,
                title: 'ডাবল ভাড়া (Full Set x2)',
                desc: 'একই রঙের সব এলাকা কিনলে ২ গুণ ভাড়া',
              },
              {
                key: 'freeParking' as const,
                title: 'বিশ্রামাগার জ্যাকপট',
                desc: 'সব ট্যাক্স ও জরিমানা বিশ্রামাগারে জমা হবে',
              },
              {
                key: 'auctions' as const,
                title: 'লাইভ নিলাম (Auction)',
                desc: 'জায়গা না কিনলে নিলামে উঠবে',
              },
              {
                key: 'jailRent' as const,
                title: 'জেলে থেকেও ভাড়া আদায়',
                desc: 'জেলে বন্দি থাকলেও ভাড়া পাবেন',
              },
              {
                key: 'goDouble' as const,
                title: 'যাত্রা শুরু বোনাস (৳৪০০)',
                desc: 'সরাসরি ঘরে পড়লে ডাবল বোনাস',
              },
            ].map((rule) => {
              const checked = state.rules[rule.key];
              return (
                <label
                  key={rule.key}
                  className="flex items-center justify-between gap-2 text-xs sm:text-sm cursor-pointer select-none bg-white/60 hover:bg-white/90 border border-emerald-900/10 rounded-xl px-3 py-2 transition"
                >
                  <div>
                    <div className="font-bold text-[#0b2413]">{rule.title}</div>
                    <div className="text-[10px] sm:text-[11px] text-emerald-900/75">
                      {rule.desc}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={checked}
                    onChange={(e) => onUpdateRules({ [rule.key]: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600 rounded flex-shrink-0"
                  />
                </label>
              );
            })}

            <div className="mt-auto pt-2 border-t border-emerald-900/15 space-y-1.5">
              {isHost ? (
                <>
                  <button
                    type="button"
                    disabled={state.players.length < 2}
                    onClick={onStartGame}
                    className="retro-btn w-full bg-gradient-to-r from-[#dc2626] to-[#b91c1c] hover:from-[#ef4444] hover:to-[#dc2626] disabled:opacity-45 disabled:cursor-not-allowed text-[#fde047] font-black py-3 text-sm sm:text-base tracking-wide font-vintage rounded-xl"
                  >
                    🎲 খেলা শুরু করুন! (চলো জমে যাক!)
                  </button>
                  {state.players.length < 2 && (
                    <p className="text-[11px] font-bold text-rose-700 text-center">
                      কমপক্ষে ২ জন খেলোয়াড় (বন্ধু বা + AI বট) যোগ করে শুরু করুন।
                    </p>
                  )}
                </>
              ) : (
                <div className="retro-inset text-center py-2.5 text-xs text-[#fde047] font-bold">
                  ⏳ রুম হোস্ট খেলা শুরু করার জন্য অপেক্ষা করুন...
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
