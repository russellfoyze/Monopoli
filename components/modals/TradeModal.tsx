'use client';

import React, { useState, useEffect } from 'react';
import { BOARD_TILES, GameState, TOKEN_LIST, TradeOffer } from '@/lib/boardData';
import { Language, getTileShort } from '@/lib/i18n';

interface TradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: GameState;
  localPlayerId: string;
  initialTargetId?: string | null;
  initialReqTileId?: number | null;
  onSendOffer: (trade: TradeOffer) => void;
  incomingTrade: TradeOffer | null;
  onAcceptTrade: (trade: TradeOffer) => void;
  onDeclineTrade: (trade: TradeOffer) => void;
  lang?: Language;
}

export default function TradeModal({
  isOpen,
  onClose,
  state,
  localPlayerId,
  initialTargetId,
  initialReqTileId,
  onSendOffer,
  incomingTrade,
  onAcceptTrade,
  onDeclineTrade,
  lang = 'bn',
}: TradeModalProps) {
  const me = state.players.find((p) => p.id === localPlayerId);
  const otherPlayers = state.players.filter((p) => p.id !== localPlayerId && !p.bankrupt);

  const [targetId, setTargetId] = useState<string>(otherPlayers[0]?.id || '');
  const [offerCash, setOfferCash] = useState<number>(0);
  const [reqCash, setReqCash] = useState<number>(0);
  const [offerProps, setOfferProps] = useState<number[]>([]);
  const [reqProps, setReqProps] = useState<number[]>([]);

  // Reset form cleanly whenever opened or targeted at a specific user icon
  useEffect(() => {
    if (!isOpen) return;
    const preferredId =
      initialTargetId && otherPlayers.some((p) => p.id === initialTargetId)
        ? initialTargetId
        : otherPlayers[0]?.id || '';

    setTargetId(preferredId);
    setOfferCash(0);
    setReqCash(0);
    setOfferProps([]);
    if (
      initialReqTileId !== undefined &&
      initialReqTileId !== null &&
      state.propertyOwners[initialReqTileId] === preferredId &&
      (state.houses[initialReqTileId] || 0) === 0
    ) {
      setReqProps([initialReqTileId]);
    } else {
      setReqProps([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialTargetId, initialReqTileId]);

  useEffect(() => {
    if (otherPlayers.length > 0 && (!targetId || !otherPlayers.some((p) => p.id === targetId))) {
      setTargetId(otherPlayers[0].id);
      setReqProps([]);
      setReqCash(0);
    }
  }, [otherPlayers, targetId]);

  const targetPlayer = state.players.find((p) => p.id === targetId);
  const maxOfferCash = Math.max(0, me?.money || 0);
  const maxReqCash = Math.max(0, targetPlayer?.money || 0);

  useEffect(() => {
    if (offerCash > maxOfferCash) setOfferCash(maxOfferCash);
  }, [offerCash, maxOfferCash]);

  useEffect(() => {
    if (reqCash > maxReqCash) setReqCash(maxReqCash);
  }, [reqCash, maxReqCash]);

  // Incoming proposal popup has highest priority
  if (incomingTrade) {
    const fromPlayer = state.players.find((p) => p.id === incomingTrade.fromId);
    const fromToken = TOKEN_LIST.find((t) => t.id === fromPlayer?.token);
    const myMoney = me?.money || 0;
    const canAfford = myMoney >= incomingTrade.reqCash;
    const ownsRequested = incomingTrade.reqProps.every(
      (id) => state.propertyOwners[id] === localPlayerId && (state.houses[id] || 0) === 0
    );
    const senderStillValid =
      fromPlayer &&
      !fromPlayer.bankrupt &&
      fromPlayer.money >= incomingTrade.offerCash &&
      incomingTrade.offerProps.every(
        (id) => state.propertyOwners[id] === fromPlayer.id && (state.houses[id] || 0) === 0
      );
    const canAccept = Boolean(
      me && !me.bankrupt && canAfford && ownsRequested && senderStillValid
    );

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#041007]/80 backdrop-blur-sm p-2.5 sm:p-4">
        <div className="w-full max-w-md max-h-[90dvh] flex flex-col retro-panel-dark animate-pop overflow-hidden">
          <div className="retro-titlebar px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base">🤝</span>
              <h3 className="text-sm sm:text-base font-black text-[#fde047] font-vintage truncate">
                {lang === 'en' ? 'New Trade Proposal!' : 'নতুন চুক্তির প্রস্তাব!'}
              </h3>
            </div>
            {fromPlayer && (
              <span
                className="px-2 py-0.5 text-[11px] font-black text-white rounded-full border border-white/25 shadow-sm flex items-center gap-1 flex-shrink-0"
                style={{ backgroundColor: fromPlayer.color }}
              >
                <span>{fromToken?.icon || '👤'}</span>
                <span className="truncate max-w-[110px]">{fromPlayer.name}</span>
              </span>
            )}
          </div>

          <div className="p-3.5 sm:p-5 bg-[#0b2517]/60 overflow-y-auto">
            <div className="retro-panel-card p-3 sm:p-3.5 mb-4 space-y-2.5 text-xs sm:text-sm rounded-xl">
              <div>
                <div className="font-black text-[#14532d] mb-1">
                  {lang === 'en'
                    ? `${fromPlayer?.name || 'Player'} is offering you:`
                    : `${fromPlayer?.name || 'খেলোয়াড়'} আপনাকে দিচ্ছেন:`}
                </div>
                <div className="retro-lcd inline-block px-2.5 py-0.5 font-mono text-xs font-black rounded-lg mb-1">
                  {lang === 'en' ? `Cash: ৳${incomingTrade.offerCash}` : `নগদ: ৳${incomingTrade.offerCash}`}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {incomingTrade.offerProps.length === 0 ? (
                    <span className="text-xs text-[#14532d]/70 italic">
                      {lang === 'en' ? 'No property' : 'কোনো জমি নয়'}
                    </span>
                  ) : (
                    incomingTrade.offerProps.map((id) => {
                      const t = BOARD_TILES[id];
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1.5 bg-emerald-100/90 border border-emerald-700/35 rounded-lg px-2 py-0.5 text-xs font-bold text-[#052e16]"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-sm border border-black/30"
                            style={{ backgroundColor: t?.color }}
                          />
                          <span>{t ? getTileShort(t, lang) : ''}</span>
                          {state.mortgaged[id] && (
                            <span className="text-[10px] text-[#991b1b] font-black">
                              {lang === 'en' ? '(Mortgaged)' : '(বন্ধক)'}
                            </span>
                          )}
                        </span>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="border-t border-[#0b2413]/15 pt-2.5">
                <div className="font-black text-[#991b1b] mb-1">
                  {lang === 'en' ? 'In exchange requests from you:' : 'বিনিময়ে আপনার কাছে চাইছেন:'}
                </div>
                <div className="retro-lcd inline-block px-2.5 py-0.5 font-mono text-xs font-black text-[#fde047] rounded-lg mb-1">
                  {lang === 'en' ? `Cash: ৳${incomingTrade.reqCash}` : `নগদ: ৳${incomingTrade.reqCash}`}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {incomingTrade.reqProps.length === 0 ? (
                    <span className="text-xs text-[#991b1b]/70 italic">
                      {lang === 'en' ? 'No property' : 'কোনো জমি নয়'}
                    </span>
                  ) : (
                    incomingTrade.reqProps.map((id) => {
                      const t = BOARD_TILES[id];
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1.5 bg-rose-100/90 border border-rose-700/35 rounded-lg px-2 py-0.5 text-xs font-bold text-[#7f1d1d]"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-sm border border-black/30"
                            style={{ backgroundColor: t?.color }}
                          />
                          <span>{t ? getTileShort(t, lang) : ''}</span>
                          {state.mortgaged[id] && (
                            <span className="text-[10px] text-[#991b1b] font-black">
                              {lang === 'en' ? '(Mortgaged)' : '(বন্ধক)'}
                            </span>
                          )}
                        </span>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {!canAccept && (
              <div className="bg-rose-950/90 border border-rose-400/50 rounded-xl text-[#fecaca] text-xs font-bold px-3 py-2 mb-3">
                {lang === 'en'
                  ? '⚠️ Insufficient funds or unavailable properties to accept this trade.'
                  : '⚠️ পর্যাপ্ত টাকা বা জমি না থাকায় এই প্রস্তাবটি এখন গ্রহণ করা যাবে না।'}
              </div>
            )}

            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => onDeclineTrade(incomingTrade)}
                className="retro-btn bg-[#b91c1c] hover:bg-[#dc2626] text-white font-black px-4 py-2 text-xs"
              >
                {lang === 'en' ? 'Decline ✕' : 'না, দরকার নেই ✕'}
              </button>
              <button
                disabled={!canAccept}
                onClick={() => onAcceptTrade(incomingTrade)}
                className="retro-btn bg-[#16a34a] hover:bg-[#22c55e] disabled:opacity-40 disabled:cursor-not-allowed text-white font-black px-5 py-2 text-xs"
              >
                {lang === 'en' ? 'Accept Trade! ✅' : 'চুক্তি পাকা! ✅'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isOpen) return null;

  const myTradableTiles = Object.entries(state.propertyOwners)
    .filter(([tid, oid]) => oid === localPlayerId && (state.houses[Number(tid)] || 0) === 0)
    .map(([tid]) => Number(tid));

  const targetTradableTiles = Object.entries(state.propertyOwners)
    .filter(([tid, oid]) => oid === targetId && (state.houses[Number(tid)] || 0) === 0)
    .map(([tid]) => Number(tid));

  const hasValidExchange =
    (offerCash > 0 || reqCash > 0 || offerProps.length > 0 || reqProps.length > 0) &&
    offerCash <= maxOfferCash &&
    reqCash <= maxReqCash &&
    Boolean(targetPlayer);

  const handleSend = () => {
    if (!hasValidExchange || !targetId) return;
    onSendOffer({
      fromId: localPlayerId,
      toId: targetId,
      offerCash,
      reqCash,
      offerProps,
      reqProps,
    });
    onClose();
  };

  const toggleOfferProp = (id: number) => {
    setOfferProps((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleReqProp = (id: number) => {
    setReqProps((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const adjustCash = (
    setter: React.Dispatch<React.SetStateAction<number>>,
    delta: number,
    maxVal: number
  ) => {
    setter((prev) => Math.max(0, Math.min(maxVal, prev + delta)));
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#041007]/80 backdrop-blur-sm p-2 sm:p-4">
      <div className="w-full max-w-2xl retro-panel-dark animate-pop max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="retro-titlebar px-3 sm:px-4 py-2.5 flex items-center justify-between flex-shrink-0">
          <h3 className="text-sm sm:text-lg font-black text-[#fde047] font-vintage">
            {lang === 'en' ? '🤝 Trade & Property Deals' : '🤝 জমি বেচাকেনা ও চুক্তি (Trade)'}
          </h3>
          <button
            onClick={onClose}
            aria-label="Close"
            className="retro-btn bg-[#b91c1c] hover:bg-[#dc2626] text-white w-8 h-8 flex items-center justify-center text-xs font-black rounded-xl"
          >
            ✕
          </button>
        </div>

        <div className="p-3 sm:p-4 bg-[#0b2517]/60 flex flex-col flex-1 overflow-y-auto gap-3">
          {me?.bankrupt ? (
            <div className="retro-panel-card text-center py-8 px-4 text-sm font-bold text-[#991b1b] rounded-xl">
              {lang === 'en'
                ? '💀 Cannot propose trades while bankrupt!'
                : '💀 দেউলিয়া হওয়ার পর নতুন চুক্তি করা যায় না!'}
            </div>
          ) : otherPlayers.length === 0 ? (
            <div className="retro-panel-card text-center py-8 px-4 text-sm font-bold rounded-xl">
              {lang === 'en'
                ? 'No active opponents to trade with!'
                : 'চুক্তি করার মতো কোনো সক্রিয় প্রতিপক্ষ নেই!'}
            </div>
          ) : (
            <>
              {/* User Icon Partner Switcher */}
              <div>
                <div className="text-[11px] font-bold text-[#fde047] mb-1.5">
                  {lang === 'en'
                    ? 'Select Partner (Click player icon):'
                    : 'পার্টনার নির্বাচন করুন (খেলোয়াড়ের আইকনে ক্লিক করুন):'}
                </div>
                <div className="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto pb-1">
                  {otherPlayers.map((p) => {
                    const tok = TOKEN_LIST.find((t) => t.id === p.token);
                    const pPropCount = Object.entries(state.propertyOwners).filter(
                      ([, oid]) => oid === p.id
                    ).length;
                    const active = p.id === targetId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setTargetId(p.id);
                          setReqProps([]);
                          setReqCash(0);
                        }}
                        className={`retro-btn flex items-center gap-1.5 px-2.5 py-1.5 text-left flex-shrink-0 transition rounded-xl ${
                          active
                            ? 'bg-[#facc15] text-[#051c0c] ring-2 ring-white'
                            : 'bg-[#0b2613]/90 hover:bg-[#163f22] text-emerald-100'
                        }`}
                      >
                        <span
                          className="w-6 h-6 rounded-lg flex items-center justify-center border border-black/35 text-sm flex-shrink-0 shadow-sm"
                          style={{ backgroundColor: p.color }}
                        >
                          {tok?.icon || '👤'}
                        </span>
                        <div className="leading-tight">
                          <div className="text-[11px] font-black truncate max-w-[100px]">
                            {p.name}
                          </div>
                          <div className="text-[10px] font-mono font-bold opacity-90">
                            ৳{p.money} • 🏠{pPropCount}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
                {/* Your Offer */}
                <div className="retro-panel-card p-2.5 sm:p-3 flex flex-col rounded-xl">
                  <div className="flex items-center justify-between border-b border-[#0b2413]/25 pb-1 mb-2">
                    <span className="text-xs font-black text-[#14532d]">
                      {lang === 'en' ? `You Offer (${me?.name})` : `আপনি দেবেন (${me?.name})`}
                    </span>
                    <span className="text-[10px] font-mono font-bold text-[#14532d]">
                      {lang === 'en' ? `Balance: ৳${maxOfferCash}` : `ব্যালেন্স: ৳${maxOfferCash}`}
                    </span>
                  </div>

                  <div className="mb-2.5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-bold text-[#0b2413]">
                        {lang === 'en' ? 'Cash (৳):' : 'নগদ (৳):'}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={maxOfferCash}
                        step={10}
                        value={offerCash}
                        onChange={(e) =>
                          setOfferCash(
                            Math.max(0, Math.min(maxOfferCash, Number(e.target.value) || 0))
                          )
                        }
                        className="w-24 retro-lcd px-2 py-0.5 font-mono text-xs font-black text-right focus:outline-none"
                      />
                    </div>
                    <input
                      type="range"
                      min="0"
                      max={maxOfferCash}
                      step="10"
                      value={offerCash}
                      onChange={(e) => setOfferCash(Number(e.target.value))}
                      className="w-full accent-[#15803d] mb-1.5"
                    />
                    <div className="flex flex-wrap gap-1">
                      {[10, 50, 100].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => adjustCash(setOfferCash, amt, maxOfferCash)}
                          disabled={maxOfferCash === 0}
                          className="retro-btn bg-[#15803d] hover:bg-[#16a34a] disabled:opacity-40 text-white text-[10px] font-mono font-black px-2 py-0.5"
                        >
                          +৳{amt}
                        </button>
                      ))}
                      {offerCash > 0 && (
                        <button
                          type="button"
                          onClick={() => setOfferCash(0)}
                          className="retro-btn bg-[#475569] text-white text-[10px] font-black px-2 py-0.5"
                        >
                          {lang === 'en' ? 'Reset' : 'রিসেট'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="text-[11px] font-bold text-[#14532d] mb-1">
                    {lang === 'en'
                      ? `Your Properties (${myTradableTiles.length}):`
                      : `আপনার জমি (${myTradableTiles.length}):`}
                  </div>
                  <div className="space-y-1 max-h-32 sm:max-h-40 overflow-y-auto text-xs pr-1 flex-1">
                    {myTradableTiles.length === 0 ? (
                      <div className="text-[#14532d]/70 italic text-center py-3 font-semibold">
                        {lang === 'en' ? 'No unbuilt properties' : 'বাড়ি ছাড়া কোনো জমি নেই'}
                      </div>
                    ) : (
                      myTradableTiles.map((tid) => {
                        const t = BOARD_TILES[tid];
                        const isChecked = offerProps.includes(tid);
                        const isMort = !!state.mortgaged[tid];
                        return (
                          <label
                            key={tid}
                            className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 cursor-pointer font-bold transition ${
                              isChecked
                                ? 'bg-emerald-200/90 border-[#15803d] ring-1 ring-[#15803d]'
                                : 'bg-emerald-50/85 border-emerald-900/25 hover:border-emerald-700/50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleOfferProp(tid)}
                              className="accent-[#15803d] rounded"
                            />
                            <span
                              className="w-2.5 h-2.5 rounded-sm border border-black/30 flex-shrink-0"
                              style={{ background: t.color }}
                            />
                            <span className="truncate text-[#06180c] flex-1">
                              {getTileShort(t, lang)} (৳{t.price})
                            </span>
                            {isMort && (
                              <span className="text-[10px] bg-[#991b1b] text-white px-1.5 py-0.5 rounded font-bold">
                                {lang === 'en' ? 'Mortgaged' : 'বন্ধক'}
                              </span>
                            )}
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Target's Offer */}
                <div className="retro-panel-card p-2.5 sm:p-3 flex flex-col rounded-xl">
                  <div className="flex items-center justify-between border-b border-[#0b2413]/25 pb-1 mb-2">
                    <span className="text-xs font-black text-[#991b1b] truncate max-w-[160px]">
                      {lang === 'en'
                        ? `You Request (${targetPlayer?.name || '...'})`
                        : `আপনি চাইছেন (${targetPlayer?.name || '...'})`}
                    </span>
                    <span className="text-[10px] font-mono font-bold text-[#991b1b]">
                      {lang === 'en' ? `Balance: ৳${maxReqCash}` : `ব্যালেন্স: ৳${maxReqCash}`}
                    </span>
                  </div>

                  <div className="mb-2.5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-bold text-[#0b2413]">
                        {lang === 'en' ? 'Cash (৳):' : 'নগদ (৳):'}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={maxReqCash}
                        step={10}
                        value={reqCash}
                        onChange={(e) =>
                          setReqCash(
                            Math.max(0, Math.min(maxReqCash, Number(e.target.value) || 0))
                          )
                        }
                        className="w-24 retro-lcd px-2 py-0.5 font-mono text-xs font-black text-right text-[#fde047] focus:outline-none"
                      />
                    </div>
                    <input
                      type="range"
                      min="0"
                      max={maxReqCash}
                      step="10"
                      value={reqCash}
                      onChange={(e) => setReqCash(Number(e.target.value))}
                      className="w-full accent-[#b91c1c] mb-1.5"
                    />
                    <div className="flex flex-wrap gap-1">
                      {[10, 50, 100].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => adjustCash(setReqCash, amt, maxReqCash)}
                          disabled={maxReqCash === 0}
                          className="retro-btn bg-[#b91c1c] hover:bg-[#dc2626] disabled:opacity-40 text-white text-[10px] font-mono font-black px-2 py-0.5"
                        >
                          +৳{amt}
                        </button>
                      ))}
                      {reqCash > 0 && (
                        <button
                          type="button"
                          onClick={() => setReqCash(0)}
                          className="retro-btn bg-[#475569] text-white text-[10px] font-black px-2 py-0.5"
                        >
                          {lang === 'en' ? 'Reset' : 'রিসেট'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="text-[11px] font-bold text-[#991b1b] mb-1">
                    {lang === 'en'
                      ? `Their Properties (${targetTradableTiles.length}):`
                      : `তার জমি (${targetTradableTiles.length}):`}
                  </div>
                  <div className="space-y-1 max-h-32 sm:max-h-40 overflow-y-auto text-xs pr-1 flex-1">
                    {targetTradableTiles.length === 0 ? (
                      <div className="text-[#14532d]/70 italic text-center py-3 font-semibold">
                        {lang === 'en' ? 'No unbuilt properties' : 'বাড়ি ছাড়া কোনো জমি নেই'}
                      </div>
                    ) : (
                      targetTradableTiles.map((tid) => {
                        const t = BOARD_TILES[tid];
                        const isChecked = reqProps.includes(tid);
                        const isMort = !!state.mortgaged[tid];
                        return (
                          <label
                            key={tid}
                            className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 cursor-pointer font-bold transition ${
                              isChecked
                                ? 'bg-rose-200/90 border-[#b91c1c] ring-1 ring-[#b91c1c]'
                                : 'bg-emerald-50/85 border-emerald-900/25 hover:border-rose-700/50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleReqProp(tid)}
                              className="accent-[#b91c1c] rounded"
                            />
                            <span
                              className="w-2.5 h-2.5 rounded-sm border border-black/30 flex-shrink-0"
                              style={{ background: t.color }}
                            />
                            <span className="truncate text-[#06180c] flex-1">
                              {getTileShort(t, lang)} (৳{t.price})
                            </span>
                            {isMort && (
                              <span className="text-[10px] bg-[#991b1b] text-white px-1.5 py-0.5 rounded font-bold">
                                {lang === 'en' ? 'Mortgaged' : 'বন্ধক'}
                              </span>
                            )}
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Live Summary Strip */}
              <div className="retro-inset px-3 py-2 text-[11px] sm:text-xs flex flex-wrap items-center justify-between gap-2 text-emerald-100">
                <div>
                  <span className="text-[#4ade80] font-black">{lang === 'en' ? 'Giving:' : 'দিচ্ছেন:'}</span>{' '}
                  <span className="font-mono">৳{offerCash}</span> +{' '}
                  <span>
                    {lang === 'en' ? `${offerProps.length} properties` : `${offerProps.length}টি জমি`}
                  </span>
                </div>
                <span className="text-[#fde047] font-black">⇄</span>
                <div>
                  <span className="text-[#fca5a5] font-black">{lang === 'en' ? 'Receiving:' : 'পাচ্ছেন:'}</span>{' '}
                  <span className="font-mono">৳{reqCash}</span> +{' '}
                  <span>
                    {lang === 'en' ? `${reqProps.length} properties` : `${reqProps.length}টি জমি`}
                  </span>
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 border-t border-emerald-400/20 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="retro-btn bg-[#475569] hover:bg-[#64748b] text-white font-black px-4 py-2 text-xs rounded-xl"
            >
              {lang === 'en' ? 'Cancel' : 'বাতিল'}
            </button>
            {!me?.bankrupt && otherPlayers.length > 0 && (
              <button
                type="button"
                onClick={handleSend}
                disabled={!hasValidExchange}
                className="retro-btn bg-[#0369a1] hover:bg-[#0284c7] disabled:opacity-40 disabled:cursor-not-allowed text-white font-black px-5 py-2 text-xs rounded-xl"
              >
                {lang === 'en' ? 'Send Proposal 🤝' : 'প্রস্তাব পাঠান 🤝'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
