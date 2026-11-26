'use client';

import React from 'react';
import { BOARD_TILES, COLOR_GROUPS, GameState, getTokenMeta } from '@/lib/boardData';
import {
  playerOwnsFullSet,
  getMortgageValue,
  getUnmortgageCost,
} from '@/lib/gameLogic';
import { Language, getTileName } from '@/lib/i18n';

interface DeedModalProps {
  tileId: number | null;
  isOpen: boolean;
  onClose: () => void;
  state: GameState;
  localPlayerId?: string;
  onTradeWithOwner?: (ownerId: string, tileId: number) => void;
  onModifyProperty?: (
    tileId: number,
    action: 'BUILD' | 'SELL_HOUSE' | 'MORTGAGE' | 'UNMORTGAGE'
  ) => void;
  lang?: Language;
}

export default function DeedModal({
  tileId,
  isOpen,
  onClose,
  state,
  localPlayerId,
  onTradeWithOwner,
  onModifyProperty,
  lang = 'bn',
}: DeedModalProps) {
  if (!isOpen || tileId === null) return null;
  const tile = BOARD_TILES[tileId];
  if (!tile) return null;

  const ownerId = state.propertyOwners[tileId];
  const owner = ownerId ? state.players.find((p) => p.id === ownerId) : null;
  const ownerToken = owner ? getTokenMeta(owner.token) : null;
  const houseCount = state.houses[tileId] || 0;
  const isMortgaged = !!state.mortgaged[tileId];
  const isOwnedByMe = Boolean(
    owner && !owner.bankrupt && localPlayerId && owner.id === localPlayerId
  );
  const canManageOwned = Boolean(isOwnedByMe && onModifyProperty && tile.price > 0);
  const myMoney = owner?.money || 0;
  const groupIds = tile.group ? COLOR_GROUPS[tile.group] || [] : [];
  const ownedInGroup = owner
    ? groupIds.filter((gid) => state.propertyOwners[gid] === owner.id).length
    : 0;
  const hasFullSet = Boolean(
    tile.group && owner && playerOwnsFullSet(owner.id, tile.group, state.propertyOwners)
  );
  const houseCost = tile.houseCost || 0;
  const mortgageVal = getMortgageValue(tile);
  const unmortgageCost = getUnmortgageCost(tile);
  const canBuild = Boolean(
    tile.type === 'PROPERTY' &&
      hasFullSet &&
      !isMortgaged &&
      houseCount < 5 &&
      myMoney >= houseCost
  );

  const buildDisabledReason =
    tile.type !== 'PROPERTY'
      ? ''
      : isMortgaged
        ? (lang === 'en' ? 'Unmortgage first to build' : 'বাড়ি তুলতে আগে বন্ধক ছাড়ান')
        : !hasFullSet
          ? (lang === 'en'
              ? `Need complete set (${ownedInGroup}/${groupIds.length}) to build`
              : `বাড়ি তুলতে এই রঙের সব (${ownedInGroup}/${groupIds.length}) জমি থাকতে হবে`)
          : myMoney < houseCost
            ? (lang === 'en' ? `Need ৳${houseCost} to build` : `বাড়ি তুলতে ৳${houseCost} প্রয়োজন`)
            : '';

  const canTradeOwner = Boolean(
    onTradeWithOwner &&
      owner &&
      !owner.bankrupt &&
      localPlayerId &&
      owner.id !== localPlayerId &&
      houseCount === 0
  );

  const rowCls = (tier?: number) =>
    `flex justify-between items-center px-2 py-1 rounded-lg ${
      owner && !isMortgaged && tier === houseCount
        ? 'bg-emerald-600/15 text-emerald-950 font-black ring-1 ring-emerald-600/40'
        : ''
    }`;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#041007]/75 backdrop-blur-sm p-3 sm:p-4">
      <div className="deed-paper w-full max-w-sm max-h-[90dvh] flex flex-col overflow-hidden animate-pop">
        <div
          className="p-4 text-center text-white border-b border-black/15 flex-shrink-0 shadow-inner"
          style={{ backgroundColor: tile.color || '#14532d' }}
        >
          <div className="text-[10px] uppercase tracking-widest opacity-90 font-black drop-shadow">
            {lang === 'en' ? 'TITLE DEED' : 'জমির দলিল • TITLE DEED'}
          </div>
          <h3 className="text-lg sm:text-xl font-black mt-0.5 drop-shadow font-vintage">
            {getTileName(tile, lang)}
          </h3>
        </div>

        <div className="p-3.5 sm:p-4 text-xs space-y-1 font-semibold text-[#0b2413] overflow-y-auto">
          {tile.type === 'PROPERTY' && tile.rent && (
            <>
              <div className="flex justify-between border-b border-emerald-900/15 pb-1.5 mb-1 px-2">
                <span>{lang === 'en' ? 'Purchase Price' : 'ক্রয়মূল্য'}</span>
                <strong className="font-mono font-black">৳{tile.price}</strong>
              </div>
              <div className={rowCls(0)}>
                <span>{lang === 'en' ? 'Rent' : 'সাধারণ ভাড়া'}</span>
                <strong className="font-mono font-black">৳{tile.rent[0]}</strong>
              </div>
              <div className={rowCls(1)}>
                <span>{lang === 'en' ? 'With 1 House' : '১ বাড়ি থাকলে'}</span>
                <strong className="font-mono font-black">৳{tile.rent[1]}</strong>
              </div>
              <div className={rowCls(2)}>
                <span>{lang === 'en' ? 'With 2 Houses' : '২ বাড়ি থাকলে'}</span>
                <strong className="font-mono font-black">৳{tile.rent[2]}</strong>
              </div>
              <div className={rowCls(3)}>
                <span>{lang === 'en' ? 'With 3 Houses' : '৩ বাড়ি থাকলে'}</span>
                <strong className="font-mono font-black">৳{tile.rent[3]}</strong>
              </div>
              <div className={rowCls(4)}>
                <span>{lang === 'en' ? 'With 4 Houses' : '৪ বাড়ি থাকলে'}</span>
                <strong className="font-mono font-black">৳{tile.rent[4]}</strong>
              </div>
              <div className={rowCls(5)}>
                <span>{lang === 'en' ? 'With HOTEL' : 'হোটেল থাকলে'}</span>
                <strong className="font-mono font-black text-rose-700">৳{tile.rent[5]}</strong>
              </div>
              <div className="border-t border-emerald-900/15 my-1.5 pt-1.5 space-y-1 px-2">
                <div className="flex justify-between">
                  <span>{lang === 'en' ? 'House / Hotel Cost' : 'বাড়ি / হোটেল খরচ'}</span>
                  <strong className="font-mono font-black">৳{tile.houseCost}</strong>
                </div>
                <div className="flex justify-between">
                  <span>{lang === 'en' ? 'Mortgage Value' : 'বন্ধক মূল্য (Mortgage)'}</span>
                  <strong className="font-mono font-black">৳{tile.price / 2}</strong>
                </div>
              </div>
            </>
          )}

          {tile.type === 'RAILROAD' && tile.rent && (
            <>
              <div className="flex justify-between border-b border-emerald-900/15 pb-1.5 mb-1 px-2">
                <span>{lang === 'en' ? 'Purchase Price' : 'ক্রয়মূল্য'}</span>
                <strong className="font-mono font-black">৳200</strong>
              </div>
              <div className="flex justify-between px-2 py-0.5">
                <span>{lang === 'en' ? '1 Station' : '১টি স্টেশন'}</span>
                <strong className="font-mono font-black">৳{tile.rent[0]}</strong>
              </div>
              <div className="flex justify-between px-2 py-0.5">
                <span>{lang === 'en' ? '2 Stations' : '২টি স্টেশন'}</span>
                <strong className="font-mono font-black">৳{tile.rent[1]}</strong>
              </div>
              <div className="flex justify-between px-2 py-0.5">
                <span>{lang === 'en' ? '3 Stations' : '৩টি স্টেশন'}</span>
                <strong className="font-mono font-black">৳{tile.rent[2]}</strong>
              </div>
              <div className="flex justify-between px-2 py-0.5">
                <span>{lang === 'en' ? '4 Stations' : '৪টি স্টেশন'}</span>
                <strong className="font-mono font-black">৳{tile.rent[3]}</strong>
              </div>
              <div className="border-t border-emerald-900/15 mt-1.5 pt-1.5 flex justify-between px-2">
                <span>{lang === 'en' ? 'Mortgage Value' : 'বন্ধক মূল্য'}</span>
                <strong className="font-mono font-black">৳100</strong>
              </div>
            </>
          )}

          {tile.type === 'UTILITY' && (
            <>
              <div className="flex justify-between border-b border-emerald-900/15 pb-1.5 mb-1 px-2">
                <span>{lang === 'en' ? 'Purchase Price' : 'ক্রয়মূল্য'}</span>
                <strong className="font-mono font-black">৳150</strong>
              </div>
              <p className="pt-1 px-2 text-[11px] leading-relaxed">
                {lang === 'en'
                  ? 'If 1 utility is owned, rent is 4 times amount shown on dice.'
                  : '১টি অফিস থাকলে ভাড়া: ছক্কার ৪ গুণ।'}
              </p>
              <p className="px-2 text-[11px] leading-relaxed">
                {lang === 'en'
                  ? 'If both utilities are owned, rent is 10 times amount shown on dice.'
                  : '২টি অফিস থাকলে ভাড়া: ছক্কার ১০ গুণ।'}
              </p>
              <div className="border-t border-emerald-900/15 mt-1.5 pt-1.5 flex justify-between px-2">
                <span>{lang === 'en' ? 'Mortgage Value' : 'বন্ধক মূল্য'}</span>
                <strong className="font-mono font-black">৳75</strong>
              </div>
            </>
          )}

          {tile.type !== 'PROPERTY' && tile.type !== 'RAILROAD' && tile.type !== 'UTILITY' && (
            <p className="text-center py-4 text-[#0b2413] font-bold">
              {lang === 'en' ? 'Special Board Space: ' : 'বিশেষ বোর্ড ঘর: '}
              <strong>{getTileName(tile, lang)}</strong>
            </p>
          )}
        </div>

        {canManageOwned && onModifyProperty && (
          <div className="px-3.5 py-2.5 bg-emerald-950/[0.06] border-t border-emerald-900/15 space-y-2 flex-shrink-0">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#0b2413]">
              <span className="inline-flex items-center gap-1.5">
                <span>{lang === 'en' ? '⚡ Manage Property' : '⚡ সম্পত্তি পরিচালনা'}</span>
                {tile.type === 'PROPERTY' && groupIds.length > 0 && (
                  <span className="inline-flex items-center gap-1 bg-white/80 px-1.5 py-0.5 rounded-full border border-emerald-900/20 text-[10px] font-mono">
                    {groupIds.map((gid) => (
                      <span
                        key={gid}
                        className="w-1.5 h-1.5 rounded-full border border-black/30"
                        style={{
                          backgroundColor:
                            state.propertyOwners[gid] === owner?.id
                              ? tile.color
                              : 'transparent',
                        }}
                      />
                    ))}
                    <span>
                      {ownedInGroup}/{groupIds.length}
                    </span>
                  </span>
                )}
              </span>
              <span className="font-mono font-black text-emerald-900">
                {lang === 'en' ? `Cash: ৳${myMoney}` : `হাতে: ৳${myMoney}`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {tile.type === 'PROPERTY' &&
                (houseCount < 5 ? (
                  <button
                    type="button"
                    disabled={!canBuild}
                    onClick={() => onModifyProperty(tileId, 'BUILD')}
                    title={buildDisabledReason || (lang === 'en' ? 'Build house or hotel' : 'নতুন বাড়ি বা হোটেল তুলুন')}
                    className="retro-btn bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed text-white px-2.5 py-1.5 text-[11px] font-black flex items-center justify-center gap-1"
                  >
                    <span>
                      + {houseCount === 4
                        ? (lang === 'en' ? '🏨 Hotel' : '🏨 হোটেল')
                        : (lang === 'en' ? '🏠 House' : '🏠 বাড়ি তৈরি')}
                    </span>
                    <span className="font-mono">(৳{houseCost})</span>
                  </button>
                ) : (
                  <div className="rounded-lg bg-rose-100 border border-rose-300 text-rose-800 px-2 py-1.5 text-[11px] font-black text-center">
                    {lang === 'en' ? '🏨 Max Hotel' : '🏨 সর্বোচ্চ হোটেল'}
                  </div>
                ))}

              {tile.type === 'PROPERTY' && houseCount > 0 && (
                <button
                  type="button"
                  onClick={() => onModifyProperty(tileId, 'SELL_HOUSE')}
                  className="retro-btn bg-amber-600 hover:bg-amber-500 text-white px-2.5 py-1.5 text-[11px] font-black flex items-center justify-center gap-1"
                >
                  <span>{lang === 'en' ? 'Sell House' : 'বাড়ি বিক্রি'}</span>
                  <span className="font-mono">(+৳{houseCost / 2})</span>
                </button>
              )}

              {!isMortgaged ? (
                <button
                  type="button"
                  disabled={houseCount > 0}
                  onClick={() => onModifyProperty(tileId, 'MORTGAGE')}
                  title={
                    houseCount > 0
                      ? (lang === 'en' ? 'Sell all houses first to mortgage' : 'বন্ধক রাখতে আগে সব বাড়ি বিক্রি করুন')
                      : (lang === 'en' ? `Mortgage for ৳${mortgageVal}` : `জমি বন্ধক রেখে নগদ ৳${mortgageVal} নিন`)
                  }
                  className={`retro-btn bg-slate-700 hover:bg-slate-600 disabled:opacity-45 disabled:cursor-not-allowed text-white px-2.5 py-1.5 text-[11px] font-black flex items-center justify-center gap-1 ${
                    tile.type !== 'PROPERTY' ? 'col-span-2' : ''
                  }`}
                >
                  <span>{lang === 'en' ? '🏦 Mortgage' : '🏦 বন্ধক'}</span>
                  <span className="font-mono">(+৳{mortgageVal})</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={myMoney < unmortgageCost}
                  onClick={() => onModifyProperty(tileId, 'UNMORTGAGE')}
                  title={
                    myMoney < unmortgageCost
                      ? (lang === 'en' ? `Need ৳${unmortgageCost} to unmortgage` : `বন্ধক ছাড়াতে ৳${unmortgageCost} প্রয়োজন`)
                      : (lang === 'en' ? 'Unmortgage and resume rent' : 'বন্ধক ছাড়িয়ে আবার ভাড়া চালু করুন')
                  }
                  className={`retro-btn bg-sky-600 hover:bg-sky-500 disabled:opacity-45 disabled:cursor-not-allowed text-white px-2.5 py-1.5 text-[11px] font-black flex items-center justify-center gap-1 ${
                    tile.type !== 'PROPERTY' ? 'col-span-2' : ''
                  }`}
                >
                  <span>{lang === 'en' ? '🔓 Unmortgage' : '🔓 বন্ধক ছাড়ান'}</span>
                  <span className="font-mono">(-৳{unmortgageCost})</span>
                </button>
              )}
            </div>

            {((!canBuild && buildDisabledReason && houseCount < 5) ||
              (!isMortgaged && houseCount > 0) ||
              (isMortgaged && myMoney < unmortgageCost)) && (
              <p className="text-[10px] font-bold text-emerald-950/75 leading-tight font-bengali">
                ℹ️{' '}
                {isMortgaged && myMoney < unmortgageCost
                  ? (lang === 'en'
                      ? `Must have at least ৳${unmortgageCost} to unmortgage.`
                      : `বন্ধক ছাড়াতে হাতে অন্তত ৳${unmortgageCost} থাকতে হবে।`)
                  : !isMortgaged && houseCount > 0
                    ? (lang === 'en'
                        ? 'Sell houses before mortgaging property.'
                        : 'বন্ধক রাখতে চাইলে আগে বাড়িগুলো বিক্রি করুন।')
                    : buildDisabledReason}
              </p>
            )}
          </div>
        )}

        <div className="px-3.5 py-2.5 bg-emerald-950/5 border-t border-emerald-900/15 flex flex-wrap items-center justify-between gap-2 text-xs font-bold flex-shrink-0">
          <div className="min-w-0 flex-1">
            {owner ? (
              <span className="flex flex-wrap items-center gap-1.5">
                <span>{lang === 'en' ? 'Owner:' : 'মালিক:'}</span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                    owner.color.toLowerCase() === '#eab308' ? 'text-[#051c0c]' : 'text-white'
                  } font-black text-[11px] shadow-sm border border-black/20`}
                  style={{ backgroundColor: owner.color }}
                >
                  <span>{ownerToken?.icon || '🚗'}</span>
                  <span className="truncate max-w-[100px]">{owner.name}</span>
                </span>
                {isMortgaged ? (
                  <span className="text-rose-700">{lang === 'en' ? '(Mortgaged)' : '(বন্ধক)'}</span>
                ) : houseCount === 5 ? (
                  <span>• {lang === 'en' ? '🏨 Hotel' : '🏨 হোটেল'}</span>
                ) : houseCount > 0 ? (
                  <span>• 🏠 {houseCount}</span>
                ) : null}
              </span>
            ) : tile.price > 0 ? (
              <span className="text-emerald-800 font-black">
                {lang === 'en' ? 'Unowned — For Sale!' : 'মালিকহীন — উন্মুক্ত!'}
              </span>
            ) : (
              <span className="text-emerald-800">
                {lang === 'en' ? 'Bangla Monopoly Board' : 'বাংলা মনোপলি বোর্ড'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {canTradeOwner && owner && (
              <button
                onClick={() => {
                  onClose();
                  onTradeWithOwner?.(owner.id, tileId);
                }}
                className="retro-btn bg-sky-600 hover:bg-sky-500 text-white px-2.5 py-1 font-black text-[11px]"
              >
                {lang === 'en' ? '🤝 Trade' : '🤝 চুক্তি'}
              </button>
            )}
            <button
              onClick={onClose}
              className="retro-btn bg-emerald-900 hover:bg-emerald-800 text-amber-300 px-3 py-1 font-black text-xs"
            >
              {lang === 'en' ? 'Close ✕' : 'বন্ধ ✕'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
