'use client';

import React from 'react';
import { BOARD_TILES, COLOR_GROUPS, GameState } from '@/lib/boardData';
import {
  playerOwnsFullSet,
  getMortgageValue,
  getUnmortgageCost,
  calculateRent,
} from '@/lib/gameLogic';
import { Language, getTileName } from '@/lib/i18n';

interface PropertiesModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: GameState;
  localPlayerId: string;
  onModifyProperty: (
    tileId: number,
    action: 'BUILD' | 'SELL_HOUSE' | 'MORTGAGE' | 'UNMORTGAGE'
  ) => void;
  onInspectTile?: (tileId: number) => void;
  lang?: Language;
}

export default function PropertiesModal({
  isOpen,
  onClose,
  state,
  localPlayerId,
  onModifyProperty,
  onInspectTile,
  lang = 'bn',
}: PropertiesModalProps) {
  if (!isOpen) return null;

  const me = state.players.find((p) => p.id === localPlayerId);
  const myMoney = me?.money || 0;

  const myTiles = Object.entries(state.propertyOwners)
    .filter(([, oid]) => oid === localPlayerId)
    .map(([tid]) => Number(tid));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#041007]/80 backdrop-blur-sm p-2.5 sm:p-4">
      <div className="w-full max-w-2xl retro-panel-dark animate-pop max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="retro-titlebar px-4 py-2.5 flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <h3 className="text-sm sm:text-lg font-black text-[#fde047] font-vintage truncate">
              {lang === 'en'
                ? `🏠 Your Properties (${myTiles.length})`
                : `🏠 আপনার সম্পত্তি (${myTiles.length})`}
            </h3>
            <span className="retro-lcd px-2.5 py-0.5 text-xs font-mono font-bold flex-shrink-0">
              ৳{myMoney}
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="retro-btn bg-rose-600 hover:bg-rose-500 text-white px-2.5 py-1 text-xs font-black flex-shrink-0"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 p-3 sm:p-4 bg-[#0b2517]/60">
          {myTiles.length === 0 ? (
            <div className="retro-panel-card text-center py-10 px-4 text-sm font-bold font-bengali">
              {lang === 'en'
                ? 'You do not own any properties yet! Roll dice and buy properties around the board.'
                : 'আপনার এখনো কোনো জমি বা সম্পত্তি নেই! বোর্ডে চক্কর দিয়ে জমি কিনুন।'}
            </div>
          ) : (
            myTiles.map((tid) => {
              const tile = BOARD_TILES[tid];
              if (!tile) return null;

              const houses = state.houses[tid] || 0;
              const isMortgaged = !!state.mortgaged[tid];
              const groupIds = tile.group ? COLOR_GROUPS[tile.group] || [] : [];
              const ownedInGroup = groupIds.filter(
                (id) => state.propertyOwners[id] === localPlayerId
              ).length;
              const hasFullSet =
                tile.group && playerOwnsFullSet(localPlayerId, tile.group, state.propertyOwners);
              const houseCost = tile.houseCost || 0;
              const mortgageVal = getMortgageValue(tile);
              const unmortgageCost = getUnmortgageCost(tile);
              const currentRent =
                tile.type === 'UTILITY'
                  ? null
                  : calculateRent(tile, 7, state);

              return (
                <div
                  key={tid}
                  className="retro-panel-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-3.5 h-11 rounded-md border border-black/25 flex-shrink-0 shadow-sm"
                      style={{ backgroundColor: tile.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-black text-xs sm:text-sm text-[#06180c] flex flex-wrap items-center gap-1.5">
                        <span className="truncate">{getTileName(tile, lang)}</span>
                        {isMortgaged && (
                          <span className="text-[10px] bg-rose-700 text-white px-2 py-0.5 rounded-full font-bold">
                            {lang === 'en' ? 'Mortgaged' : 'বন্ধক'}
                          </span>
                        )}
                        {hasFullSet ? (
                          <span className="text-[10px] bg-amber-300 text-amber-950 px-2 py-0.5 rounded-full font-black border border-amber-500/40">
                            {lang === 'en' ? '⭐ Full Set' : '⭐ ফুল সেট'}
                          </span>
                        ) : groupIds.length > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-900/10 text-emerald-900 px-2 py-0.5 rounded-full font-mono font-bold">
                            {groupIds.map((gid) => (
                              <span
                                key={gid}
                                className="w-1.5 h-1.5 rounded-full border border-black/30"
                                style={{
                                  backgroundColor:
                                    state.propertyOwners[gid] === localPlayerId
                                      ? tile.color
                                      : 'transparent',
                                }}
                              />
                            ))}
                            <span>
                              {ownedInGroup}/{groupIds.length}
                            </span>
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] font-bold text-emerald-900/80 mt-1 font-mono flex flex-wrap items-center gap-2">
                        <span>
                          {lang === 'en' ? `Price: ৳${tile.price}` : `মূল্য: ৳${tile.price}`}
                        </span>
                        <span>•</span>
                        <span>
                          {currentRent !== null
                            ? (lang === 'en' ? `Rent: ৳${currentRent}` : `ভাড়া: ৳${currentRent}`)
                            : (lang === 'en' ? 'Rent: 4x / 10x Dice' : 'ভাড়া: ৪x / ১০x ছক্কা')}
                        </span>
                        {tile.type === 'PROPERTY' && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5">
                              {houses === 5 ? (
                                <span className="text-rose-700 font-black">
                                  {lang === 'en' ? '🏨 Hotel' : '🏨 হোটেল'}
                                </span>
                              ) : houses > 0 ? (
                                Array.from({ length: houses }).map((_, i) => (
                                  <span key={i} className="text-[11px]">
                                    🏠
                                  </span>
                                ))
                              ) : (
                                <span className="opacity-65">
                                  {lang === 'en' ? 'Vacant' : 'খালি জমি'}
                                </span>
                              )}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {onInspectTile && (
                      <button
                        onClick={() => onInspectTile(tid)}
                        className="retro-btn bg-white hover:bg-slate-100 text-[#06180c] text-[11px] font-black px-2.5 py-1.5 border border-slate-300"
                      >
                        {lang === 'en' ? '📜 Deed' : '📜 দলিল'}
                      </button>
                    )}

                    {tile.type === 'PROPERTY' &&
                      hasFullSet &&
                      !isMortgaged &&
                      houses < 5 && (
                        <button
                          onClick={() => onModifyProperty(tid, 'BUILD')}
                          disabled={myMoney < houseCost}
                          className="retro-btn bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-black px-2.5 py-1.5"
                        >
                          + {houses === 4 ? (lang === 'en' ? '🏨 Hotel' : '🏨 হোটেল') : (lang === 'en' ? '🏠 House' : '🏠 বাড়ি')} (৳{houseCost})
                        </button>
                      )}

                    {houses > 0 && (
                      <button
                        onClick={() => onModifyProperty(tid, 'SELL_HOUSE')}
                        className="retro-btn bg-amber-600 hover:bg-amber-500 text-white text-xs font-black px-2.5 py-1.5"
                      >
                        {lang === 'en' ? `Sell House (+৳${houseCost / 2})` : `বাড়ি বিক্রি (+৳${houseCost / 2})`}
                      </button>
                    )}

                    {!isMortgaged && houses === 0 && (
                      <button
                        onClick={() => onModifyProperty(tid, 'MORTGAGE')}
                        className="retro-btn bg-slate-600 hover:bg-slate-500 text-white text-xs font-black px-2.5 py-1.5"
                      >
                        {lang === 'en' ? `Mortgage (+৳${mortgageVal})` : `বন্ধক (+৳${mortgageVal})`}
                      </button>
                    )}

                    {isMortgaged && (
                      <button
                        onClick={() => onModifyProperty(tid, 'UNMORTGAGE')}
                        disabled={myMoney < unmortgageCost}
                        className="retro-btn bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-black px-2.5 py-1.5"
                      >
                        {lang === 'en' ? `Unmortgage (-৳${unmortgageCost})` : `ছাড়ান (-৳${unmortgageCost})`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
