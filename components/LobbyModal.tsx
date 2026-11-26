'use client';

import React, { useState } from 'react';
import {
  BOT_NAMES,
  GameState,
  HouseRules,
  PLAYER_PALETTE,
  Player,
  PlayerTokenType,
  TOKEN_LIST,
  getTokenMeta,
  normalizeCarToken,
} from '@/lib/boardData';
import { Language, getBotName, getTokenLabel } from '@/lib/i18n';

export type NetStatusType = 'connecting' | 'connected' | 'reconnecting' | 'error';

interface LobbyModalProps {
  isOpen: boolean;
  state: GameState;
  isHost: boolean;
  roomCode: string;
  localPlayer: Player | undefined;
  draftName: string;
  draftToken: PlayerTokenType;
  draftColor?: string;
  netStatus: NetStatusType;
  netMessage: string;
  guestSynced: boolean;
  inviteCopied?: boolean;
  isLocalhost?: boolean;
  lang?: Language;
  onToggleLang?: () => void;
  onUpdateProfile: (name: string, token: PlayerTokenType, color?: string) => void;
  onAddBot: () => void;
  onRemovePlayer: (playerId: string) => void;
  onUpdateRules: (rules: Partial<HouseRules>) => void;
  onStartGame: () => void;
  onCopyLink: () => void;
  onReconnect: () => void;
  onJoinRoomCode: (codeOrUrl: string) => void;
  onCreateNewRoom: () => void;
}

export default function LobbyModal({
  isOpen,
  state,
  isHost,
  roomCode,
  localPlayer,
  draftName,
  draftToken,
  draftColor = PLAYER_PALETTE[0],
  netStatus,
  netMessage,
  guestSynced,
  inviteCopied = false,
  isLocalhost = false,
  lang = 'bn',
  onToggleLang,
  onUpdateProfile,
  onAddBot,
  onRemovePlayer,
  onUpdateRules,
  onStartGame,
  onCopyLink,
  onReconnect,
  onJoinRoomCode,
  onCreateNewRoom,
}: LobbyModalProps) {
  const [joinInput, setJoinInput] = useState('');

  if (!isOpen) return null;

  const selectedToken = normalizeCarToken(localPlayer?.token || draftToken || 'sports');
  const selectedColor = localPlayer?.color || draftColor || PLAYER_PALETTE[0];
  const displayedName = localPlayer ? localPlayer.name : draftName;
  const showGuestWaiting = !isHost && !guestSynced;

  const displayedNetMessage =
    lang === 'en'
      ? netMessage.includes('অনলাইন • বন্ধুরা যোগ দিতে পারবে')
        ? `Room ${roomCode} Online • Friends can join`
        : netMessage.includes('যুক্ত হয়েছেন')
        ? 'Connected to host room'
        : netMessage.includes('চালু হচ্ছে')
        ? 'Starting online room...'
        : netMessage.includes('সংযোগ বিচ্ছিন্ন')
        ? 'Disconnected — retrying...'
        : netMessage
      : netMessage;

  const statusToneCls =
    netStatus === 'connected'
      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
      : netStatus === 'error'
        ? 'bg-rose-500/25 text-rose-200 border-rose-400/50'
        : 'bg-amber-400/20 text-amber-200 border-amber-300/40';

  const statusDot =
    netStatus === 'connected' ? '🟢' : netStatus === 'error' ? '🔴' : '🟡';

  return (
    <div className="fixed inset-0 z-40 bg-[#041109]/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-4xl max-h-[94dvh] flex flex-col retro-panel-dark animate-pop my-auto overflow-hidden">
        {/* Modern Glass Titlebar */}
        <div className="retro-titlebar px-3.5 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-[#fde047] to-[#eab308] text-[#7f1d1d] font-black px-3 py-1.5 rounded-xl border border-amber-200/40 shadow-lg vintage-title text-base sm:text-xl tracking-wide">
              {lang === 'en' ? 'MONOPOLY' : 'বাংলা মনোপলি'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-extrabold text-[#fde047] text-sm sm:text-base leading-tight font-vintage">
                  {lang === 'en' ? 'The Fun Game of Getting Rich' : 'ধনী হবার মজার খেলা'}
                </h1>
                <span className="bg-emerald-400/20 text-emerald-200 border border-emerald-400/30 px-2 py-0.5 rounded-full text-[10px] font-bold">
                  3D Edition
                </span>
                <span
                  className={`inline-flex items-center gap-1 border px-2 py-0.5 rounded-full text-[10px] font-bold ${statusToneCls}`}
                  title={displayedNetMessage}
                >
                  <span>{statusDot}</span>
                  <span className="max-w-[190px] truncate">{displayedNetMessage}</span>
                </span>
              </div>
              <p className="text-emerald-100/80 text-[11px] sm:text-xs mt-0.5">
                {lang === 'en'
                  ? '40 Bangladeshi Cities • Real-Time Audio Reactions • 2 to 6 Players'
                  : '৪০টি বাংলাদেশি শহর • রিয়েল-টাইম অডিও রিঅ্যাকশন • ২ থেকে ৬ জন প্লেয়ার'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onToggleLang && (
              <button
                type="button"
                onClick={onToggleLang}
                className="retro-btn bg-[#063016] hover:bg-[#0b4823] text-emerald-100 border border-emerald-400/30 text-[11px] font-black px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-sm"
                title={lang === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
              >
                <span>{lang === 'bn' ? '🇧🇩 বাংলা' : '🇬🇧 English'}</span>
                <span className="text-[10px] text-amber-300 font-mono">⇄ {lang === 'bn' ? 'EN' : 'বাংলা'}</span>
              </button>
            )}
            <div className="flex items-center gap-2 retro-inset px-3 py-1.5">
              <span className="text-[11px] text-emerald-200/80 font-semibold">
                {lang === 'en' ? 'Room Code:' : 'রুম কোড:'}
              </span>
              <strong className="font-mono text-xs sm:text-sm text-[#4ade80] font-bold tracking-wider">
                {roomCode}
              </strong>
              <button
                type="button"
                onClick={onCopyLink}
                className={`retro-btn font-black text-[11px] px-2.5 py-1 rounded-lg ${
                  inviteCopied
                    ? 'bg-emerald-500 text-emerald-950'
                    : 'bg-[#facc15] hover:bg-[#fde047] text-[#051c0c]'
                }`}
              >
                {inviteCopied
                  ? (lang === 'en' ? '✓ Link Copied' : '✓ লিংক কপি হয়েছে')
                  : (lang === 'en' ? '🔗 Copy Link' : '🔗 লিংক কপি')}
              </button>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 p-3 sm:p-5 overflow-y-auto flex-1 bg-[#0a2114]/70">
          {/* Left Column: Player Profile, Visual Token Grid & Roster */}
          <div className="md:col-span-7 flex flex-col gap-3 sm:gap-4">
            <div className="retro-panel-card p-3 sm:p-4">
              <div className="flex items-center justify-between border-b border-emerald-900/15 pb-1.5 mb-2.5">
                <h2 className="text-xs font-black uppercase tracking-wider text-emerald-900">
                  {lang === 'en' ? '🚗 Your Profile & 3D Car' : '🚗 আপনার প্রোফাইল ও ৩ডি গাড়ি'}
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-900/10 text-emerald-800">
                  {isHost
                    ? (lang === 'en' ? 'Room Host' : 'রুম হোস্ট')
                    : (lang === 'en' ? 'Guest Player' : 'অতিথি খেলোয়াড়')}
                </span>
              </div>

              <div className="mb-3">
                <label className="text-[11px] font-bold text-emerald-900 block mb-1">
                  {lang === 'en' ? 'Your Name' : 'আপনার নাম'}
                </label>
                <input
                  type="text"
                  value={displayedName}
                  maxLength={16}
                  onChange={(e) => onUpdateProfile(e.target.value, selectedToken, selectedColor)}
                  className="w-full retro-inset-light px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
                  placeholder={
                    isHost
                      ? (lang === 'en' ? 'Tycoon Boss' : 'কোটিপতি বস')
                      : (lang === 'en' ? 'Friend Player' : 'বন্ধু খেলোয়াড়')
                  }
                />
              </div>

              {/* Car Paint Color Selector (Matches Purchased Properties on the Board!) */}
              <div className="mb-3">
                <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                  <label className="text-[11px] font-bold text-emerald-900">
                    {lang === 'en'
                      ? '🎨 Car & Property Color'
                      : '🎨 গাড়ি ও কেনা জমির রং'}
                  </label>
                  <span className="text-[10px] font-semibold text-emerald-800/75">
                    {lang === 'en'
                      ? 'Bought properties match this color'
                      : 'কেনা জমির বর্ডার এই রঙের হবে'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {PLAYER_PALETTE.map((col) => {
                    const isSelected = selectedColor.toLowerCase() === col.toLowerCase();
                    const takenByOther = state.players.some(
                      (p) =>
                        p.id !== localPlayer?.id &&
                        p.color.toLowerCase() === col.toLowerCase()
                    );
                    return (
                      <button
                        key={col}
                        type="button"
                        disabled={takenByOther}
                        onClick={() =>
                          onUpdateProfile(
                            displayedName ||
                              (isHost
                                ? lang === 'en'
                                  ? 'Tycoon Boss'
                                  : 'কোটিপতি বস'
                                : lang === 'en'
                                ? 'Friend Player'
                                : 'বন্ধু খেলোয়াড়'),
                            selectedToken,
                            col
                          )
                        }
                        title={
                          takenByOther
                            ? lang === 'en'
                              ? 'Used by another player'
                              : 'অন্য খেলোয়াড় ব্যবহার করছেন'
                            : col
                        }
                        className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-black transition ${
                          isSelected
                            ? `ring-2 ring-amber-400 ring-offset-2 border-white scale-110 shadow-md ${
                                col.toLowerCase() === '#eab308' ? 'text-[#051c0c]' : 'text-white'
                              }`
                            : takenByOther
                            ? 'opacity-30 cursor-not-allowed border-black/30'
                            : 'border-white/80 hover:scale-105 shadow-sm'
                        }`}
                        style={{ backgroundColor: col }}
                      >
                        {isSelected ? '✓' : takenByOther ? '•' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-emerald-900 block mb-1.5">
                  {lang === 'en' ? 'Choose Your 3D Car Model' : 'আপনার পছন্দের ৩ডি গাড়ির মডেল বেছে নিন'}
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {TOKEN_LIST.map((t) => {
                    const active = selectedToken === t.id;
                    const tokenLabel = getTokenLabel(t.id, lang);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          onUpdateProfile(
                            displayedName || (isHost ? (lang === 'en' ? 'Tycoon Boss' : 'কোটিপতি বস') : (lang === 'en' ? 'Friend Player' : 'বন্ধু খেলোয়াড়')),
                            t.id,
                            selectedColor
                          )
                        }
                        className={`flex flex-col items-center justify-center gap-0.5 p-2 rounded-xl border transition ${
                          active
                            ? `${
                                selectedColor.toLowerCase() === '#eab308'
                                  ? 'text-[#051c0c]'
                                  : 'text-white'
                              } border-black/40 shadow-md ring-2 ring-amber-400`
                            : 'bg-white/80 hover:bg-emerald-50 text-emerald-950 border-emerald-900/20'
                        }`}
                        style={active ? { backgroundColor: selectedColor } : undefined}
                      >
                        <span className="text-xl leading-none">{t.icon}</span>
                        <span className="text-[10px] font-bold truncate max-w-full">
                          {tokenLabel.split(' ')[0]}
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
                  {lang === 'en'
                    ? `🎲 Players List (${showGuestWaiting ? '...' : `${state.players.length}/6`})`
                    : `🎲 খেলোয়াড় তালিকা (${showGuestWaiting ? '...' : `${state.players.length}/6`})`}
                </h2>
                {isHost ? (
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
                        {lang === 'en' ? '− Remove Bot' : '− বট বাদ দিন'}
                      </button>
                    )}
                    {state.players.length < 6 && (
                      <button
                        type="button"
                        onClick={onAddBot}
                        className="retro-btn bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black px-3 py-1 rounded-lg"
                      >
                        {lang === 'en' ? '+ Add AI Bot' : '+ AI বট যোগ করুন'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onReconnect}
                      className="retro-btn bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-black px-2.5 py-1 rounded-lg"
                    >
                      {lang === 'en' ? '🔄 Reconnect' : '🔄 পুনরায় সংযোগ'}
                    </button>
                    <button
                      type="button"
                      onClick={onCreateNewRoom}
                      className="retro-btn bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-black px-2.5 py-1 rounded-lg"
                    >
                      {lang === 'en' ? '+ New Room' : '+ নতুন রুম'}
                    </button>
                  </div>
                )}
              </div>

              {showGuestWaiting ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-2.5 py-5 px-3 bg-white/75 border border-emerald-900/15 rounded-xl">
                  <div className="text-2xl">{netStatus === 'error' ? '🔴' : '🟡'}</div>
                  <div className="text-xs sm:text-sm font-black text-emerald-950">
                    {lang === 'en' ? (
                      <>Joining room <span className="font-mono text-emerald-700">{roomCode}</span>...</>
                    ) : (
                      <>রুম <span className="font-mono text-emerald-700">{roomCode}</span>-এ যোগ দেওয়া হচ্ছে...</>
                    )}
                  </div>
                  <p className="text-[11px] font-semibold text-emerald-900/80 max-w-sm">
                    {netMessage}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                    <button
                      type="button"
                      onClick={onReconnect}
                      className="retro-btn bg-sky-600 hover:bg-sky-500 text-white text-xs font-black px-3 py-1.5 rounded-lg"
                    >
                      {lang === 'en' ? '🔄 Retry' : '🔄 আবার চেষ্টা করুন'}
                    </button>
                    <button
                      type="button"
                      onClick={onCreateNewRoom}
                      className="retro-btn bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-black px-3 py-1.5 rounded-lg"
                    >
                      {lang === 'en' ? '+ Host My Own Room' : '+ নিজের রুম বানান'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5 flex-1">
                  {state.players.map((p) => {
                    const tokenObj = getTokenMeta(p.token);
                    const botIdx = BOT_NAMES.indexOf(p.name);
                    const pDisplayName = botIdx >= 0 ? getBotName(botIdx, lang) : p.name;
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
                            {tokenObj.icon}
                          </span>
                          <span className="text-xs sm:text-sm font-black text-[#06180c] truncate">
                            {pDisplayName}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                              p.isBot
                                ? 'bg-slate-800 text-amber-300'
                                : 'bg-emerald-700 text-white'
                            }`}
                          >
                            {p.isBot
                              ? (lang === 'en' ? 'AI Bot' : 'AI বট')
                              : p.id === localPlayer?.id
                                ? (lang === 'en' ? 'You' : 'আপনি')
                                : (lang === 'en' ? 'Player' : 'খেলোয়াড়')}
                          </span>
                        </div>
                        {isHost && p.isBot && (
                          <button
                            type="button"
                            onClick={() => onRemovePlayer(p.id)}
                            title={lang === 'en' ? 'Remove this AI bot' : 'এই AI বটটি সরিয়ে দিন'}
                            className="retro-btn bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black px-2.5 py-1 rounded-lg flex-shrink-0"
                          >
                            {lang === 'en' ? '✕ Remove' : '✕ বাদ দিন'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Direct Join Room Code Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (joinInput.trim()) onJoinRoomCode(joinInput);
                }}
                className="mt-3 pt-2.5 border-t border-emerald-900/15 flex flex-wrap sm:flex-nowrap items-center gap-1.5"
              >
                <input
                  type="text"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value)}
                  placeholder={lang === 'en' ? "Enter friend's room code or link..." : "বন্ধুর রুম কোড বা লিংক দিন..."}
                  className="flex-1 min-w-[160px] retro-inset-light px-2.5 py-1.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
                />
                <button
                  type="submit"
                  disabled={!joinInput.trim()}
                  className="retro-btn bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white text-xs font-black px-3 py-1.5 rounded-lg whitespace-nowrap"
                >
                  {lang === 'en' ? '🚪 Join Room' : '🚪 রুমে যোগ দিন'}
                </button>
              </form>

              <p className="text-[11px] font-semibold text-emerald-900/75 mt-2 leading-relaxed">
                {isLocalhost
                  ? (lang === 'en'
                      ? '💡 localhost works on this device only. To play across different phones or with friends, share the live Vercel link or local Wi-Fi IP!'
                      : '💡 localhost লিংক শুধু এই ডিভাইসের ব্রাউজারে কাজ করে। অন্য ফোন বা বন্ধুদের সাথে খেলতে Vercel-এর লাইভ লিংক অথবা একই Wi-Fi এর IP শেয়ার করুন!')
                  : (lang === 'en'
                      ? '💡 Share the room link or code above to play with friends, or play with up to 6 AI bots!'
                      : '💡 উপরের রুম লিংক বা কোড বন্ধুদের পাঠিয়ে একসাথে খেলুন, অথবা ৬ জন পর্যন্ত AI বটের সাথে খেলুন!')}
              </p>
            </div>
          </div>

          {/* Right Column: House Rules & Start */}
          <div className="md:col-span-5 retro-panel-card p-3 sm:p-4 flex flex-col gap-2.5">
            <h2 className="text-xs font-black uppercase tracking-wider text-emerald-900 border-b border-emerald-900/15 pb-1.5">
              {lang === 'en' ? '⚙️ House Rules & Options' : '⚙️ খেলার নিয়ম ও অপশন'}
            </h2>

            <div className="flex items-center justify-between text-xs sm:text-sm bg-white/80 border border-emerald-900/15 rounded-xl px-3 py-2">
              <span className="font-bold text-[#0b2413]">
                {lang === 'en' ? 'Starting Cash' : 'শুরুর টাকা'}
              </span>
              <select
                disabled={!isHost}
                value={state.rules.startingCash}
                onChange={(e) =>
                  onUpdateRules({ startingCash: Number(e.target.value) })
                }
                className="retro-lcd px-2.5 py-1 text-xs font-mono font-bold focus:outline-none"
              >
                <option value={1000}>{lang === 'en' ? '৳1,000 (Fast)' : '৳1,000 (দ্রুত)'}</option>
                <option value={1500}>{lang === 'en' ? '৳1,500 (Classic)' : '৳1,500 (ক্লাসিক)'}</option>
                <option value={2000}>{lang === 'en' ? '৳2,000 (Wealthy)' : '৳2,000 (ধনী)'}</option>
                <option value={2500}>{lang === 'en' ? '৳2,500 (Tycoon)' : '৳2,500 (কোটিপতি)'}</option>
              </select>
            </div>

            {[
              {
                key: 'doubleRent' as const,
                title: lang === 'en' ? 'Double Rent (Full Set x2)' : 'ডাবল ভাড়া (Full Set x2)',
                desc: lang === 'en' ? 'Double rent when owning full color set' : 'একই রঙের সব এলাকা কিনলে ২ গুণ ভাড়া',
              },
              {
                key: 'freeParking' as const,
                title: lang === 'en' ? 'Free Parking Jackpot' : 'বিশ্রামাগার জ্যাকপট',
                desc: lang === 'en' ? 'Taxes and fees pool into jackpot' : 'সব ট্যাক্স ও জরিমানা বিশ্রামাগারে জমা হবে',
              },
              {
                key: 'auctions' as const,
                title: lang === 'en' ? 'Live Auctions' : 'লাইভ নিলাম (Auction)',
                desc: lang === 'en' ? 'Unbought properties go to auction' : 'জায়গা না কিনলে নিলামে উঠবে',
              },
              {
                key: 'jailRent' as const,
                title: lang === 'en' ? 'Collect Rent While in Jail' : 'জেলে থেকেও ভাড়া আদায়',
                desc: lang === 'en' ? 'Earn rent while locked in jail' : 'জেলে বন্দি থাকলেও ভাড়া পাবেন',
              },
              {
                key: 'goDouble' as const,
                title: lang === 'en' ? 'GO Landing Bonus (৳400)' : 'যাত্রা শুরু বোনাস (৳৪০০)',
                desc: lang === 'en' ? 'Double salary when landing on GO' : 'সরাসরি ঘরে পড়লে ডাবল বোনাস',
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
                    {lang === 'en' ? '🎲 START GAME! (Let’s Play!)' : '🎲 খেলা শুরু করুন! (চলো জমে যাক!)'}
                  </button>
                  {state.players.length < 2 && (
                    <p className="text-[11px] font-bold text-rose-700 text-center">
                      {lang === 'en'
                        ? 'Add at least 2 players (friends or + AI bots) to start.'
                        : 'কমপক্ষে ২ জন খেলোয়াড় (বন্ধু বা + AI বট) যোগ করে শুরু করুন।'}
                    </p>
                  )}
                </>
              ) : (
                <div className="retro-inset text-center py-2.5 text-xs text-[#fde047] font-bold px-2">
                  {guestSynced
                    ? (lang === 'en'
                        ? '⏳ Waiting for host to start the game...'
                        : '⏳ রুম হোস্ট খেলা শুরু করার জন্য অপেক্ষা করুন...')
                    : (lang === 'en'
                        ? '🔄 Connecting to host...'
                        : '🔄 হোস্টের সাথে সংযোগ স্থাপন করা হচ্ছে...')}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
