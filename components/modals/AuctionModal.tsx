'use client';

import React from 'react';
import { BOARD_TILES, GameState, LiveAuction, TOKEN_LIST } from '@/lib/boardData';
import { Language, getTileName } from '@/lib/i18n';

interface AuctionModalProps {
  isOpen: boolean;
  auction: LiveAuction | null;
  state: GameState;
  localPlayerId: string;
  onBid: (increment: number) => void;
  lang?: Language;
}

export default function AuctionModal({
  isOpen,
  auction,
  state,
  localPlayerId,
  onBid,
  lang = 'bn',
}: AuctionModalProps) {
  if (!isOpen || !auction) return null;

  const tile = BOARD_TILES[auction.tileId];
  if (!tile) return null;

  const leader = auction.leaderId
    ? state.players.find((p) => p.id === auction.leaderId)
    : null;
  const leaderToken = leader ? TOKEN_LIST.find((t) => t.id === leader.token) : null;
  const me = state.players.find((p) => p.id === localPlayerId);
  const myMoney = me?.money || 0;
  const isLeading = auction.leaderId === localPlayerId;
  const timePct = Math.max(0, Math.min(100, (auction.timeLeft / 10) * 100));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#041007]/80 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-md max-h-[90dvh] flex flex-col retro-panel-dark animate-pop overflow-hidden">
        <div className="retro-titlebar px-4 py-3 flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-3.5 h-8 rounded-full border border-white/25 flex-shrink-0"
              style={{ backgroundColor: tile.color }}
            />
            <div className="min-w-0">
              <div className="text-[10px] font-black text-[#fde047] uppercase tracking-wider">
                {lang === 'en' ? '🔨 LIVE PROPERTY AUCTION' : '🔨 লাইভ জমি নিলাম'}
              </div>
              <h3 className="text-base sm:text-lg font-black text-white font-vintage truncate">
                {getTileName(tile, lang)}
              </h3>
            </div>
          </div>
          <div
            className={`retro-inset font-mono font-black px-3 py-1 text-sm flex items-center gap-1 flex-shrink-0 ${
              auction.timeLeft <= 3 ? 'text-rose-400 animate-pulse' : 'text-[#fde047]'
            }`}
          >
            <span>⏱️</span>
            <span>{auction.timeLeft}s</span>
          </div>
        </div>

        {/* Live Countdown Progress Bar */}
        <div className="w-full h-1.5 bg-black/50">
          <div
            className={`h-full transition-all duration-500 ${
              auction.timeLeft <= 3
                ? 'bg-rose-500'
                : auction.timeLeft <= 5
                ? 'bg-amber-400'
                : 'bg-emerald-400'
            }`}
            style={{ width: `${timePct}%` }}
          />
        </div>

        <div className="p-4 bg-[#0b2517]/60 overflow-y-auto">
          <div className="text-xs text-emerald-100/90 font-bold mb-2.5 flex justify-between items-center">
            <span>{lang === 'en' ? 'Market Value:' : 'বাজার মূল্য:'}</span>
            <span className="font-mono text-[#fde047] bg-black/30 px-2 py-0.5 rounded-md">
              ৳{tile.price}
            </span>
          </div>

          <div className="retro-lcd p-4 text-center mb-3.5 rounded-xl">
            <div className="text-[10px] uppercase tracking-wider text-emerald-300/80 font-bold">
              {lang === 'en' ? 'CURRENT HIGHEST BID' : 'বর্তমান সর্বোচ্চ দর'}
            </div>
            <div className="text-4xl font-mono font-black text-[#4ade80] my-1">
              ৳{auction.bid}
            </div>
            <div className="text-xs text-[#fde047] font-bold flex items-center justify-center gap-1.5 mt-1">
              {leader ? (
                <>
                  <span
                    className="inline-flex items-center justify-center w-6 h-6 rounded-lg border border-black/40 text-xs shadow-sm"
                    style={{ backgroundColor: leader.color }}
                  >
                    {leaderToken?.icon || '👤'}
                  </span>
                  <span>
                    {lang === 'en' ? 'Highest Bidder: ' : 'সর্বোচ্চ দরদাতা: '}
                    {leader.name}
                  </span>
                </>
              ) : (
                lang === 'en' ? 'No bids placed yet' : 'এখনো কেউ দর হাঁকেনি'
              )}
            </div>
          </div>

          {isLeading && (
            <div className="bg-emerald-500/15 border border-emerald-400/40 rounded-xl text-emerald-300 text-xs font-black text-center py-2 px-3 mb-3">
              {lang === 'en' ? '✅ You are currently the highest bidder!' : '✅ আপনিই এখন সর্বোচ্চ দরদাতা!'}
            </div>
          )}

          {me?.bankrupt ? (
            <div className="bg-rose-500/15 border border-rose-400/35 rounded-xl text-rose-200 text-xs font-bold text-center py-3 px-3 mb-2">
              {lang === 'en'
                ? '💀 You are bankrupt — spectating live auction.'
                : '💀 আপনি দেউলিয়া হয়ে গেছেন — এখন কেবল লাইভ নিলাম দেখছেন।'}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2 mb-3">
                {[10, 50, 100].map((inc) => {
                  const canBid = Boolean(
                    me && !me.bankrupt && !isLeading && myMoney >= auction.bid + inc
                  );
                  return (
                    <button
                      key={inc}
                      onClick={() => onBid(inc)}
                      disabled={!canBid}
                      className={`retro-btn py-2.5 text-sm font-black font-mono ${
                        canBid
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-[#173623] text-slate-400 opacity-45 cursor-not-allowed'
                      }`}
                    >
                      +৳{inc}
                    </button>
                  );
                })}
              </div>
              <div className="text-[11px] text-center text-emerald-100/75 font-semibold">
                {lang === 'en'
                  ? 'Other players and bots are participating live'
                  : 'অন্যান্য খেলোয়াড় ও বটরা লাইভ নিলামে অংশ নিচ্ছে'}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
