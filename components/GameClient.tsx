'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import BoardCanvas3D, { BoardCanvas3DHandle, CameraPresetType } from './BoardCanvas3D';
import LobbyModal, { NetStatusType } from './LobbyModal';
import SoundboardBar from './SoundboardBar';
import DeedModal from './modals/DeedModal';
import CardModal from './modals/CardModal';
import AuctionModal from './modals/AuctionModal';
import PropertiesModal from './modals/PropertiesModal';
import TradeModal from './modals/TradeModal';
import VictoryModal from './modals/VictoryModal';
import BankruptModal from './modals/BankruptModal';
import {
  BOARD_TILES,
  CHANCE_CARDS,
  CHEST_CARDS,
  PLAYER_PALETTE,
  TOKEN_LIST,
  BOT_NAMES,
  getTokenMeta,
  Card,
  GameState,
  HouseRules,
  LiveAuction,
  Player,
  PlayerTokenType,
  TradeOffer,
} from '@/lib/boardData';
import {
  calculateRent,
  playerOwnsFullSet,
  evaluateBotBid,
  evaluateBotTrade,
  findBotTradeProposal,
  liquidateBotAssets,
  buildBotHouses,
  applyBankruptcyToState,
  applyTradeToState,
  applyCardActionToState,
  advanceTurnState,
} from '@/lib/gameLogic';
import { soundEngine } from '@/lib/soundEngine';
import { Language, getTileName, getTileShort, getTokenLabel, t } from '@/lib/i18n';

const INITIAL_RULES: HouseRules = {
  startingCash: 1000,
  doubleRent: true,
  freeParking: true,
  auctions: true,
  jailRent: true,
  goDouble: false,
};

const INITIAL_PLAYERS: Player[] = [
  {
    id: 'local-host',
    name: 'কোটিপতি বস',
    color: PLAYER_PALETTE[0],
    token: 'sports',
    money: 1000,
    position: 0,
    isBot: false,
    inJail: false,
    jailTurns: 0,
    jailCards: 0,
    bankrupt: false,
  },
  {
    id: 'bot-1',
    name: 'জমিদার কাশেম',
    color: PLAYER_PALETTE[1],
    token: 'car',
    money: 1000,
    position: 0,
    isBot: true,
    inJail: false,
    jailTurns: 0,
    jailCards: 0,
    bankrupt: false,
  },
];

interface ChatMessageItem {
  id: number;
  senderId: string;
  senderName: string;
  senderColor: string;
  senderToken: PlayerTokenType;
  text: string;
  time: string;
}

const MEME_BUBBLE_LABELS: Record<string, string> = {
  garib: '🤣 গরিব দেখে সবাই ভাড়া নেয়!',
  alag_level: '😎 আলাদা লেভেলের চাল!',
  chin_tapak: '😈 চিন তাপাক ডাম ডাম!',
  kya_ho_gaya: '😭 ভাই এটা কী হয়ে গেল?!',
  sun_raha: '🤯 এটা আমি কী শুনলাম?!',
  faaaah: '😱 ফাঁআআআহ! সব শেষ!',
  depression: '💀 ডিপ্রেশন লেভেল ১০০%!',
  tuturu: '💃 টু টুরু টু! জমে ক্ষীর!',
  laugh: '😂 হাহাহা! দারুণ মজা!',
  khela: '💃 দারুণ জমেছে আজকে!',
  maro: '😭 ভাই এত ভাড়া কে দেয়!',
  taka: '💸 টাকা দাও আগে!',
  kemon: '😈 কেমন চাল দিলাম?',
  airhorn: '🎺 শাবাশ, জমে গেছে!',
};

function DieFace2D({
  value,
  shaking,
  size = 'md',
}: {
  value: number;
  shaking: boolean;
  size?: 'sm' | 'md';
}) {
  const pipsByVal: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const active = pipsByVal[value] || pipsByVal[1];
  const dim = size === 'sm' ? 'w-6 h-6 p-1' : 'w-8 h-8 p-1.5';
  const dot = size === 'sm' ? 'w-[3.5px] h-[3.5px]' : 'w-[4.5px] h-[4.5px]';

  return (
    <div
      className={`${dim} rounded-xl bg-gradient-to-b from-white via-slate-50 to-slate-200 border border-slate-300/90 border-b-[3px] border-b-slate-400/90 shadow-[0_4px_10px_rgba(0,0,0,0.45),inset_0_1.5px_0_#ffffff] grid grid-cols-3 grid-rows-3 place-items-center ${
        shaking ? 'animate-dice-shake' : ''
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`rounded-full ${dot} ${
            active.includes(idx) ? 'bg-slate-900 shadow-[inset_0_1px_1px_rgba(0,0,0,0.75)]' : 'opacity-0'
          }`}
        />
      ))}
    </div>
  );
}

export default function GameClient() {
  const [state, setState] = useState<GameState>({
    started: false,
    turnNumber: 1,
    turnIndex: 0,
    turnPhase: 'ROLL',
    dice: [1, 1],
    doublesStreak: 0,
    freeParkingPot: 0,
    rules: INITIAL_RULES,
    players: INITIAL_PLAYERS,
    propertyOwners: {},
    houses: {},
    mortgaged: {},
    auction: null,
    pendingTrade: null,
  });

  const [localPlayerId, setLocalPlayerId] = useState<string>('local-host');
  const [isHost, setIsHost] = useState<boolean>(true);
  const [roomCode, setRoomCode] = useState<string>('BANGLA');
  const [netStatus, setNetStatus] = useState<NetStatusType>('connecting');
  const [netMessage, setNetMessage] = useState<string>('অনলাইন রুম চালু হচ্ছে...');
  const [guestSynced, setGuestSynced] = useState<boolean>(false);
  const [reconnectSeed, setReconnectSeed] = useState<number>(0);
  const [draftName, setDraftName] = useState<string>('কোটিপতি বস');
  const [draftToken, setDraftToken] = useState<PlayerTokenType>('sports');
  const [draftColor, setDraftColor] = useState<string>(PLAYER_PALETTE[0]);
  const [isLocalhostOrigin, setIsLocalhostOrigin] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetType>('classic');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [hasRolled, setHasRolled] = useState<boolean>(false);

  // Modals & Overlays
  const [inspectedTileId, setInspectedTileId] = useState<number | null>(null);
  const [activeCard, setActiveCard] = useState<{ card: Card; deck: 'CHANCE' | 'CHEST' } | null>(null);
  const [isPropsModalOpen, setIsPropsModalOpen] = useState<boolean>(false);
  const [isTradeModalOpen, setIsTradeModalOpen] = useState<boolean>(false);
  const [tradeTargetId, setTradeTargetId] = useState<string | null>(null);
  const [tradeReqTileId, setTradeReqTileId] = useState<number | null>(null);
  const [incomingTrade, setIncomingTrade] = useState<TradeOffer | null>(null);
  const [isBankruptModalOpen, setIsBankruptModalOpen] = useState<boolean>(false);

  // Viral Meme Dialogue Popup
  const [memeInfo, setMemeInfo] = useState<{ tag: string; text: string; visible: boolean } | null>(null);
  const memeTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Floating HUD Cash Delta Popups (+/- Taka)
  const [cashDeltas, setCashDeltas] = useState<Record<string, { delta: number; key: number }>>({});
  const prevMoneyRef = useRef<Record<string, number>>({});
  const cashDeltaKeyRef = useRef<number>(1);
  const cashTimersRef = useRef<Record<string, NodeJS.Timeout>>({});

  // User-Icon Live Speech / Message Bubbles
  const [playerBubbles, setPlayerBubbles] = useState<
    Record<string, { text: string; kind: 'chat' | 'sfx'; key: number }>
  >({});
  const bubbleKeyRef = useRef<number>(1);
  const bubbleTimersRef = useRef<Record<string, NodeJS.Timeout>>({});

  // Logs & Chat Drawer
  const [logs, setLogs] = useState<string[]>([
    '🎲 বাংলা মনোপলিতে স্বাগতম! বন্ধুদের সাথে আড্ডা আর জমির খেলা শুরু হোক!',
  ]);
  const [chatMessages, setChatMessages] = useState<ChatMessageItem[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [chatTab, setChatTab] = useState<'all' | 'chat' | 'logs'>('all');
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [isCameraMenuOpen, setIsCameraMenuOpen] = useState<boolean>(false);
  const [isOptionsMenuOpen, setIsOptionsMenuOpen] = useState<boolean>(false);
  const [inviteCopied, setInviteCopied] = useState<boolean>(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [lang, setLang] = useState<Language>('bn');

  // Load saved language preference from localStorage
  useEffect(() => {
    try {
      const savedLang = localStorage.getItem('bn_mono_lang');
      if (savedLang === 'en' || savedLang === 'bn') {
        setLang(savedLang);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleToggleLang = useCallback(() => {
    setLang((prev) => {
      const next: Language = prev === 'bn' ? 'en' : 'bn';
      try {
        localStorage.setItem('bn_mono_lang', next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const cameraMenuRef = useRef<HTMLDivElement | null>(null);
  const optionsMenuRef = useRef<HTMLDivElement | null>(null);
  const isChatOpenRef = useRef<boolean>(false);
  isChatOpenRef.current = isChatOpen;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!isCameraMenuOpen && !isOptionsMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (cameraMenuRef.current && !cameraMenuRef.current.contains(e.target as Node)) {
        setIsCameraMenuOpen(false);
      }
      if (optionsMenuRef.current && !optionsMenuRef.current.contains(e.target as Node)) {
        setIsOptionsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [isCameraMenuOpen, isOptionsMenuOpen]);

  // 3D Canvas Ref
  const canvasRef = useRef<BoardCanvas3DHandle | null>(null);

  // PeerJS, BroadcastChannel & Cloud MQTT References
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const peerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hostConnRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const guestConnsRef = useRef<any[]>([]);
  const bcRef = useRef<BroadcastChannel | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mqttClientRef = useRef<any>(null);
  const guestSyncedRef = useRef<boolean>(false);
  const profileRef = useRef<{ name: string; token: PlayerTokenType; color?: string }>({
    name: 'কোটিপতি বস',
    token: 'sports',
    color: PLAYER_PALETTE[0],
  });
  const seenMsgIdsRef = useRef<Set<string>>(new Set());

  // Timers & Animation Locks
  const auctionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isAnimatingRef = useRef<boolean>(false);
  const pendingCardRef = useRef<(() => void) | null>(null);
  const lastBotTradeTurnRef = useRef<number>(0);
  const debtCreditorRef = useRef<Record<string, string | null>>({});

  // Latest Refs for async callbacks & peer events
  const stateRef = useRef<GameState>(state);
  stateRef.current = state;
  const isHostRef = useRef<boolean>(isHost);
  isHostRef.current = isHost;
  const localPlayerIdRef = useRef<string>(localPlayerId);
  localPlayerIdRef.current = localPlayerId;
  const roomCodeRef = useRef<string>(roomCode);
  roomCodeRef.current = roomCode;
  const relaySeqRef = useRef<number>(0);
  const syncVerRef = useRef<number>(0);
  const lastRelayPushAtRef = useRef<number>(0);
  const logsRef = useRef<string[]>(logs);
  logsRef.current = logs;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const postRoomRelay = useCallback((payload: Record<string, any>) => {
    if (typeof window === 'undefined') return;
    if (payload.kind === 'HOST_SYNC') {
      lastRelayPushAtRef.current = Date.now();
    }
    fetch('/api/room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
  }, []);

  const setAnimLock = useCallback((locked: boolean) => {
    isAnimatingRef.current = locked;
    setIsAnimating(locked);
  }, []);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const broadcastToPeersRef = useRef<((msg: any) => void) | null>(null);

  // Add Log Message Helper (Host replicates logs to synced guests)
  const pushLocalLog = useCallback((msg: string) => {
    setLogs((prev) => [msg, ...prev.slice(0, 45)]);
  }, []);

  const addLog = useCallback(
    (msg: string) => {
      pushLocalLog(msg);
      if (isHostRef.current) {
        broadcastToPeersRef.current?.({ type: 'LOG_PUSH', text: msg });
      }
    },
    [pushLocalLog]
  );

  // Show Floating Speech/Dialogue Bubble Right By User's Icon
  const triggerPlayerBubble = useCallback(
    (playerId: string, text: string, kind: 'chat' | 'sfx' = 'chat') => {
      if (!playerId) return;
      const key = bubbleKeyRef.current++;
      setPlayerBubbles((prev) => ({
        ...prev,
        [playerId]: { text, kind, key },
      }));
      if (bubbleTimersRef.current[playerId]) {
        clearTimeout(bubbleTimersRef.current[playerId]);
      }
      bubbleTimersRef.current[playerId] = setTimeout(() => {
        setPlayerBubbles((prev) => {
          if (prev[playerId]?.key !== key) return prev;
          const copy = { ...prev };
          delete copy[playerId];
          return copy;
        });
      }, 3600);
    },
    []
  );

  // Add Structured Chat Entry With User Avatar + Trigger User Bubble
  const pushChatMessage = useCallback(
    (senderId: string, senderName: string, text: string) => {
      const senderPlayer = stateRef.current.players.find(
        (p) => p.id === senderId || p.name === senderName
      );
      const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const item: ChatMessageItem = {
        id: bubbleKeyRef.current++,
        senderId: senderPlayer?.id || senderId,
        senderName: senderPlayer?.name || senderName,
        senderColor: senderPlayer?.color || PLAYER_PALETTE[0],
        senderToken: senderPlayer?.token || 'sports',
        text,
        time,
      };
      setChatMessages((prev) => [item, ...prev.slice(0, 49)]);
      pushLocalLog(`💬 ${item.senderName}: ${text}`);
      if (senderPlayer) {
        triggerPlayerBubble(senderPlayer.id, text, 'chat');
      }
      if (!isChatOpenRef.current) {
        setUnreadChatCount((c) => Math.min(99, c + 1));
      }
    },
    [pushLocalLog, triggerPlayerBubble]
  );

  const openTradeWith = useCallback((playerId?: string | null, tileId?: number | null) => {
    const me = stateRef.current.players.find((p) => p.id === localPlayerIdRef.current);
    if (me?.bankrupt) return;
    setTradeTargetId(playerId ?? null);
    setTradeReqTileId(tileId ?? null);
    setIsTradeModalOpen(true);
  }, []);

  const focusMessagePlayer = useCallback((player: Player) => {
    setIsChatOpen(true);
    setChatTab('chat');
    setUnreadChatCount(0);
    const mention = `@${player.name} `;
    setChatInput((prev) => (prev.startsWith(mention) ? prev : `${mention}${prev}`));
    setTimeout(() => {
      chatInputRef.current?.focus();
    }, 60);
  }, []);

  // Show Toast / Meme Helper
  const triggerMeme = useCallback((tag: string, text: string) => {
    setMemeInfo({ tag, text, visible: true });
    if (memeTimerRef.current) clearTimeout(memeTimerRef.current);
    memeTimerRef.current = setTimeout(() => {
      setMemeInfo((prev) => (prev ? { ...prev, visible: false } : null));
    }, 2800);
  }, []);

  useEffect(() => {
    soundEngine.setMemeCallback(triggerMeme);
  }, [triggerMeme]);

  useEffect(() => {
    if (isChatOpen) setUnreadChatCount(0);
  }, [isChatOpen]);

  useEffect(() => {
    const timersMap = cashTimersRef.current;
    const bubbleTimersMap = bubbleTimersRef.current;
    return () => {
      Object.values(timersMap).forEach(clearTimeout);
      Object.values(bubbleTimersMap).forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    if (!state.started) {
      setHasRolled(false);
      debtCreditorRef.current = {};
      prevMoneyRef.current = {};
      Object.values(cashTimersRef.current).forEach(clearTimeout);
      cashTimersRef.current = {};
      setCashDeltas({});
      Object.values(bubbleTimersRef.current).forEach(clearTimeout);
      bubbleTimersRef.current = {};
      setPlayerBubbles({});
      return;
    }

    const nextPrev: Record<string, number> = {};
    const changed: Array<{ id: string; delta: number; key: number }> = [];

    state.players.forEach((p) => {
      nextPrev[p.id] = p.money;
      const oldMoney = prevMoneyRef.current[p.id];
      if (typeof oldMoney === 'number' && oldMoney !== p.money) {
        const key = cashDeltaKeyRef.current++;
        changed.push({ id: p.id, delta: p.money - oldMoney, key });
      }
    });

    prevMoneyRef.current = nextPrev;

    if (changed.length > 0) {
      setCashDeltas((prev) => {
        const copy = { ...prev };
        changed.forEach((c) => {
          copy[c.id] = { delta: c.delta, key: c.key };
        });
        return copy;
      });

      changed.forEach((c) => {
        if (cashTimersRef.current[c.id]) clearTimeout(cashTimersRef.current[c.id]);
        cashTimersRef.current[c.id] = setTimeout(() => {
          setCashDeltas((prev) => {
            if (prev[c.id]?.key !== c.key) return prev;
            const copy = { ...prev };
            delete copy[c.id];
            return copy;
          });
        }, 1600);
      });
    }
  }, [state.started, state.players]);

  const victoryWinnerId =
    state.started && state.players.filter((p) => !p.bankrupt).length === 1
      ? state.players.find((p) => !p.bankrupt)?.id ?? null
      : null;

  useEffect(() => {
    if (!victoryWinnerId) return;
    const corners = [0, 10, 20, 30];
    const timers: NodeJS.Timeout[] = [];
    corners.forEach((pos, idx) => {
      timers.push(
        setTimeout(() => {
          canvasRef.current?.triggerTileEffect(pos, 'victory');
        }, idx * 220)
      );
      timers.push(
        setTimeout(() => {
          canvasRef.current?.triggerTileEffect(pos, 'victory');
        }, 1100 + idx * 220)
      );
    });
    return () => timers.forEach(clearTimeout);
  }, [victoryWinnerId]);

  // Triple-Redundant Broadcast Helper: Cloud MQTT + PeerJS WebRTC + BroadcastChannel + HTTP Relay
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const broadcastToPeers = useCallback((msg: any) => {
    const withMid = msg && typeof msg === 'object' && !msg.mid
      ? { ...msg, mid: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}` }
      : msg;

    // 1. Instant Cloud MQTT Relay (bypasses NAT & mobile CGNAT)
    if (mqttClientRef.current && mqttClientRef.current.connected) {
      try {
        const topic = `bn_mono_room_${roomCodeRef.current}`;
        const mqttMsg = {
          ...withMid,
          senderId: localPlayerIdRef.current,
          __fromHost: isHostRef.current,
        };
        mqttClientRef.current.publish(topic, JSON.stringify(mqttMsg));
      } catch {}
    }

    // 2. Direct WebRTC P2P DataChannels
    if (isHostRef.current) {
      guestConnsRef.current.forEach((conn) => {
        if (conn && conn.open) {
          try {
            conn.send(withMid);
          } catch {}
        }
      });
      // 3. Local same-tab/window BroadcastChannel
      try {
        bcRef.current?.postMessage({ ...withMid, __fromHost: true });
      } catch {}
      // 4. HTTP Relay fallback
      postRoomRelay({
        room: roomCodeRef.current,
        kind: 'HOST_EVENT',
        msg: withMid,
      });
    } else {
      if (hostConnRef.current && hostConnRef.current.open) {
        try {
          hostConnRef.current.send(withMid);
          return;
        } catch {}
      }
      try {
        bcRef.current?.postMessage({ ...withMid, __fromHost: false });
      } catch {}
      postRoomRelay({
        room: roomCodeRef.current,
        kind: 'GUEST_MSG',
        mid: withMid.mid,
        msg: withMid,
      });
    }
  }, [postRoomRelay]);
  broadcastToPeersRef.current = broadcastToPeers;

  // Authoritative State Sync from Host
  const syncAuthoritativeState = useCallback((nextState: GameState) => {
    stateRef.current = nextState;
    setState(nextState);
    if (isHostRef.current) {
      const nextVer = Math.max(Date.now(), syncVerRef.current + 1);
      syncVerRef.current = nextVer;
      const payload = {
        type: 'STATE_SYNC',
        state: nextState,
        logs: logsRef.current.slice(0, 25),
        syncVer: nextVer,
      };

      // 1. Broadcast Authoritative State via Cloud MQTT
      if (mqttClientRef.current && mqttClientRef.current.connected) {
        try {
          const topic = `bn_mono_room_${roomCodeRef.current}`;
          const mqttPayload = {
            ...payload,
            senderId: localPlayerIdRef.current,
            __fromHost: true,
          };
          mqttClientRef.current.publish(topic, JSON.stringify(mqttPayload));
        } catch {}
      }

      // 2. Broadcast via WebRTC DataChannels
      guestConnsRef.current.forEach((conn) => {
        if (!conn) return;
        if (conn.open) {
          try {
            conn.send(payload);
          } catch {}
        } else if (typeof conn.once === 'function') {
          conn.once('open', () => {
            try {
              conn.send({
                type: 'STATE_SYNC',
                state: stateRef.current,
                logs: logsRef.current.slice(0, 25),
                syncVer: syncVerRef.current,
              });
            } catch {}
          });
        }
      });
      // 3. BroadcastChannel
      try {
        bcRef.current?.postMessage({ ...payload, __fromHost: true });
      } catch {}
      // 4. HTTP Relay
      postRoomRelay({
        room: roomCodeRef.current,
        kind: 'HOST_SYNC',
        version: nextVer,
        state: nextState,
        logs: logsRef.current.slice(0, 25),
      });
    }
  }, [postRoomRelay]);

  // Keep hasRolled synced for host/guest if any post-roll state is observed
  useEffect(() => {
    if (!state.started) return;
    if (
      state.turnNumber > 1 ||
      state.turnPhase !== 'ROLL' ||
      state.dice[0] !== 1 ||
      state.dice[1] !== 1 ||
      state.doublesStreak > 0 ||
      Object.keys(state.propertyOwners).length > 0
    ) {
      setHasRolled(true);
    }
  }, [state.started, state.turnNumber, state.turnPhase, state.dice, state.doublesStreak, state.propertyOwners]);

  // Resolve any other bots who fell into negative money (e.g. from COLLECT_ALL card)
  const resolveSideBotDebts = useCallback(
    (curState: GameState, activePlayerId: string, creditorId: string | null = null): GameState => {
      let next = curState;
      for (const p of curState.players) {
        if (!p.bankrupt && p.id !== activePlayerId && p.money < 0) {
          if (p.isBot) {
            const liq = liquidateBotAssets(next, p.id);
            next = liq.nextState;
            liq.logs.forEach((l) => addLog(l));
            if (liq.stillInDebt) {
              soundEngine.playViral('bankrupt');
              addLog(`💀 ${p.name} সব হারিয়ে খেলা থেকে বিদায় নিলেন!`);
              next = applyBankruptcyToState(next, p.id, creditorId);
            }
          } else {
            debtCreditorRef.current[p.id] = creditorId;
          }
        }
      }
      return next;
    },
    [addLog]
  );

  // End Turn Execution
  const executeEndTurn = useCallback(() => {
    const curState = stateRef.current;
    const curPlayer = curState.players[curState.turnIndex];

    if (curPlayer && !curPlayer.bankrupt && curPlayer.money < 0) {
      addLog('⚠️ আগে বকেয়া টাকা শোধ করুন, নাহলে দেউলিয়া ঘোষণা করতে হবে!');
      return;
    }

    const aliveCount = curState.players.filter((p) => !p.bankrupt).length;
    if (aliveCount <= 1) return;

    if (curPlayer) {
      delete debtCreditorRef.current[curPlayer.id];
    }
    const nextState = advanceTurnState(curState);
    syncAuthoritativeState(nextState);

    const nextPlayer = nextState.players[nextState.turnIndex];
    if (nextPlayer && nextPlayer.isBot && isHostRef.current) {
      setTimeout(() => {
        const latest = stateRef.current;
        const bot = latest.players[latest.turnIndex];
        if (!bot || bot.id !== nextPlayer.id || bot.bankrupt) return;

        // If bot somehow entered turn in debt, liquidate or bankrupt first
        if (bot.money < 0) {
          const liq = liquidateBotAssets(latest, bot.id);
          liq.logs.forEach((l) => addLog(l));
          if (liq.stillInDebt) {
            executeBankruptcy(bot.id);
            return;
          }
          syncAuthoritativeState(liq.nextState);
        }

        // Bot uses Jail Free card automatically if jailed
        const freshBot = stateRef.current.players.find((p) => p.id === bot.id);
        if (freshBot && freshBot.inJail && freshBot.jailCards > 0) {
          soundEngine.playCash();
          addLog(`🎫 ${freshBot.name} জেল মুক্তির কার্ড দেখিয়ে বেরিয়ে এলেন!`);
          syncAuthoritativeState({
            ...stateRef.current,
            players: stateRef.current.players.map((p) =>
              p.id === freshBot.id
                ? { ...p, inJail: false, jailTurns: 0, jailCards: p.jailCards - 1 }
                : p
            ),
          });
        }
        executeRollDice();
      }, 950);
    }
  }, [addLog, syncAuthoritativeState]);

  // Declare Bankruptcy
  const executeBankruptcy = useCallback((playerId: string) => {
    const curState = stateRef.current;
    const targetPlayer = curState.players.find((p) => p.id === playerId);
    if (!targetPlayer || targetPlayer.bankrupt) return;

    const creditorId = debtCreditorRef.current[playerId] || null;
    delete debtCreditorRef.current[playerId];
    const creditorPlayer =
      creditorId && creditorId !== playerId
        ? curState.players.find((p) => p.id === creditorId && !p.bankrupt) || null
        : null;

    soundEngine.playViral('bankrupt');
    addLog(
      creditorPlayer
        ? `💀 ${targetPlayer.name} দেউলিয়া হয়ে বিদায় নিলেন! অবশিষ্ট সম্পত্তি ${creditorPlayer.name}-এর কাছে গেল।`
        : `💀 ${targetPlayer.name} সব হারিয়ে খেলা থেকে বিদায় নিলেন!`
    );

    const updatedState = applyBankruptcyToState(curState, playerId, creditorPlayer?.id || null);
    const alivePlayers = updatedState.players.filter((p) => !p.bankrupt);

    if (alivePlayers.length === 1) {
      soundEngine.playViral('jackpot');
      syncAuthoritativeState(updatedState);
      return;
    }

    const wasCurrentTurn = curState.players[curState.turnIndex]?.id === playerId;
    syncAuthoritativeState(updatedState);

    if (wasCurrentTurn) {
      executeEndTurn();
    }
  }, [addLog, syncAuthoritativeState, executeEndTurn]);

  // Check Bot Action Phase (Liquidate Debt, Bot Trading, Build Houses, End Turn)
  const checkBotActionPhase = useCallback(
    (playerId: string) => {
      if (!isHostRef.current) return;
      const curState = stateRef.current;
      const bot = curState.players.find((p) => p.id === playerId);
      if (!bot || !bot.isBot || bot.bankrupt) return;

      const aliveCount = curState.players.filter((p) => !p.bankrupt).length;
      if (aliveCount <= 1) return;

      if (curState.turnPhase === 'ROLL') {
        setTimeout(() => executeRollDice(), 950);
        return;
      }

      if (curState.turnPhase === 'ACTION_DONE') {
        setTimeout(() => {
          let nextState = stateRef.current;
          const botLatest = nextState.players.find((p) => p.id === playerId);
          if (!botLatest || botLatest.bankrupt) return;

          // 1. Liquidate assets if bot is in debt
          if (botLatest.money < 0) {
            const liq = liquidateBotAssets(nextState, playerId);
            nextState = liq.nextState;
            liq.logs.forEach((l) => addLog(l));
            syncAuthoritativeState(nextState);

            if (liq.stillInDebt) {
              executeBankruptcy(playerId);
              return;
            }
            delete debtCreditorRef.current[playerId];
          }

          // 2. Smart Bot Trading (Bot-to-Bot, or occasional Bot-to-Human if no modal active)
          const botAfterLiq = nextState.players.find((p) => p.id === playerId);
          if (botAfterLiq && !botAfterLiq.bankrupt) {
            const canOfferHuman =
              nextState.turnNumber - lastBotTradeTurnRef.current >= 3 &&
              !incomingTrade &&
              !activeCard;
            const proposal = findBotTradeProposal(botAfterLiq, nextState, canOfferHuman);
            if (proposal) {
              const target = nextState.players.find((p) => p.id === proposal.toId);
              if (target && target.isBot && evaluateBotTrade(proposal, nextState)) {
                const traded = applyTradeToState(nextState, proposal);
                if (traded) {
                  nextState = traded;
                  soundEngine.playCash();
                  addLog(`🤝 ${botAfterLiq.name} এবং ${target.name}-এর মধ্যে জমি চুক্তি হলো!`);
                  syncAuthoritativeState(nextState);
                }
              } else if (target && !target.isBot && canOfferHuman) {
                lastBotTradeTurnRef.current = nextState.turnNumber;
                if (target.id === localPlayerIdRef.current) {
                  setIncomingTrade(proposal);
                } else {
                  broadcastToPeers({ type: 'TRADE_PROMPT', trade: proposal });
                }
              }
            }
          }

          // 3. Build houses/hotels on complete color sets
          const built = buildBotHouses(nextState, playerId);
          if (built.builtAny) {
            nextState = built.nextState;
            soundEngine.playCash();
            built.logs.forEach((l) => addLog(l));
            syncAuthoritativeState(nextState);
          }

          executeEndTurn();
        }, 850);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [addLog, broadcastToPeers, executeBankruptcy, executeEndTurn, syncAuthoritativeState]
  );

  // Landing Tile Resolution
  const resolveLanding = useCallback(
    (playerId: string, targetPos: number, diceTotal: number, rolledDouble: boolean) => {
      const curState = stateRef.current;
      const actualPlayer = curState.players.find((p) => p.id === playerId);
      if (!actualPlayer) return;

      const tile = BOARD_TILES[targetPos];

      if (tile.type === 'GO') {
        const bonus = curState.rules.goDouble ? 400 : 200;
        soundEngine.playCash();
        canvasRef.current?.triggerTileEffect(0, 'coins');
        addLog(`💵 ${actualPlayer.name} যাত্রা শুরু ঘরে এসে বোনাস ৳${bonus} পেলেন!`);
        const next: GameState = {
          ...curState,
          players: curState.players.map((p) =>
            p.id === playerId ? { ...p, position: targetPos, money: p.money + bonus } : p
          ),
          turnPhase: rolledDouble ? 'ROLL' : 'ACTION_DONE',
        };
        syncAuthoritativeState(next);
        checkBotActionPhase(playerId);
      } else if (tile.type === 'TAX') {
        soundEngine.playViral('tax');
        addLog(`💸 ${actualPlayer.name} ${tile.name} বাবদ ৳${tile.price} ট্যাক্স দিলেন।`);
        const nextMoney = actualPlayer.money - tile.price;
        if (nextMoney < 0) debtCreditorRef.current[playerId] = null;
        const next: GameState = {
          ...curState,
          freeParkingPot: curState.rules.freeParking
            ? curState.freeParkingPot + tile.price
            : curState.freeParkingPot,
          players: curState.players.map((p) =>
            p.id === playerId ? { ...p, position: targetPos, money: nextMoney } : p
          ),
          turnPhase: nextMoney < 0 ? 'ACTION_DONE' : rolledDouble ? 'ROLL' : 'ACTION_DONE',
        };
        syncAuthoritativeState(next);
        checkBotActionPhase(playerId);
      } else if (tile.type === 'PARKING') {
        if (curState.rules.freeParking && curState.freeParkingPot > 0) {
          const pot = curState.freeParkingPot;
          soundEngine.playViral('jackpot');
          canvasRef.current?.triggerTileEffect(20, 'jackpot');
          triggerPlayerBubble(playerId, `🤑 ৳${pot} পেয়ে গেলাম!`, 'sfx');
          addLog(`🪑 ${actualPlayer.name} বিশ্রামাগারে জমে থাকা ৳${pot} জিতে নিলেন!`);
          const next: GameState = {
            ...curState,
            freeParkingPot: 0,
            players: curState.players.map((p) =>
              p.id === playerId ? { ...p, position: targetPos, money: p.money + pot } : p
            ),
            turnPhase: rolledDouble ? 'ROLL' : 'ACTION_DONE',
          };
          syncAuthoritativeState(next);
          checkBotActionPhase(playerId);
        } else {
          addLog(`🪑 ${actualPlayer.name} বিশ্রামাগারে একটু জিরিয়ে নিচ্ছেন।`);
          const next: GameState = {
            ...curState,
            players: curState.players.map((p) =>
              p.id === playerId ? { ...p, position: targetPos } : p
            ),
            turnPhase: rolledDouble ? 'ROLL' : 'ACTION_DONE',
          };
          syncAuthoritativeState(next);
          checkBotActionPhase(playerId);
        }
      } else if (tile.type === 'GOTOJAIL') {
        triggerPlayerBubble(playerId, '🚓 পুলিশ ধরেছে! জেলে নিচ্ছে!', 'sfx');
        broadcastToPeers({ type: 'ANIM_JAIL', playerId, fromTile: targetPos });
        setAnimLock(true);
        const finishGotoJail = () => {
          setAnimLock(false);
          soundEngine.playViral('jail');
          canvasRef.current?.triggerTileEffect(10, 'jail');
          addLog(`🚨 আরে! ${actualPlayer.name} সোজা জেলে চলে গেলেন!`);
          const latest = stateRef.current;
          const next: GameState = {
            ...latest,
            players: latest.players.map((p) =>
              p.id === playerId
                ? { ...p, position: 10, inJail: true, jailTurns: 0 }
                : p
            ),
            turnPhase: 'ACTION_DONE',
            doublesStreak: 0,
          };
          syncAuthoritativeState(next);
          checkBotActionPhase(playerId);
        };
        if (canvasRef.current) {
          canvasRef.current.animatePoliceEscort(playerId, targetPos, finishGotoJail);
        } else {
          finishGotoJail();
        }
      } else if (tile.type === 'CHANCE' || tile.type === 'CHEST') {
        const intermediate: GameState = {
          ...curState,
          players: curState.players.map((p) =>
            p.id === playerId ? { ...p, position: targetPos } : p
          ),
        };
        syncAuthoritativeState(intermediate);
        drawCard(playerId, targetPos, tile.type, rolledDouble);
      } else if (tile.type === 'PROPERTY' || tile.type === 'RAILROAD' || tile.type === 'UTILITY') {
        const ownerId = curState.propertyOwners[tile.id];
        if (!ownerId) {
          const next: GameState = {
            ...curState,
            players: curState.players.map((p) =>
              p.id === playerId ? { ...p, position: targetPos } : p
            ),
            turnPhase: 'DECISION',
          };
          syncAuthoritativeState(next);
          if (actualPlayer.isBot && isHostRef.current) {
            setTimeout(() => {
              const latestBot = stateRef.current.players.find((p) => p.id === playerId);
              if (latestBot && latestBot.money >= tile.price + 120) {
                executeBuyProperty();
              } else {
                executePassOrAuction();
              }
            }, 800);
          }
        } else if (ownerId !== playerId) {
          const rent = calculateRent(tile, diceTotal, curState);
          const owner = curState.players.find((p) => p.id === ownerId);
          if (rent > 0 && owner) {
            soundEngine.playViral('rent');
            triggerPlayerBubble(playerId, `😅 ৳${rent} ভাড়া দিলাম রে!`, 'sfx');
            addLog(`🏷️ ${actualPlayer.name} ${owner.name}-কে ভাড়া দিলেন ৳${rent}!`);
            const nextMoney = actualPlayer.money - rent;
            if (nextMoney < 0) debtCreditorRef.current[playerId] = owner.id;
            const next: GameState = {
              ...curState,
              players: curState.players.map((p) => {
                if (p.id === playerId) return { ...p, position: targetPos, money: nextMoney };
                if (p.id === owner.id) return { ...p, money: p.money + rent };
                return p;
              }),
              turnPhase: nextMoney < 0 ? 'ACTION_DONE' : rolledDouble ? 'ROLL' : 'ACTION_DONE',
            };
            syncAuthoritativeState(next);
            checkBotActionPhase(playerId);
          } else {
            addLog(`🏷️ ${tile.name}-এ এবার কোনো ভাড়া লাগলো না।`);
            const next: GameState = {
              ...curState,
              players: curState.players.map((p) =>
                p.id === playerId ? { ...p, position: targetPos } : p
              ),
              turnPhase: rolledDouble ? 'ROLL' : 'ACTION_DONE',
            };
            syncAuthoritativeState(next);
            checkBotActionPhase(playerId);
          }
        } else {
          addLog(`🏠 ${actualPlayer.name} নিজের এলাকাতেই ঘুরছেন।`);
          const next: GameState = {
            ...curState,
            players: curState.players.map((p) =>
              p.id === playerId ? { ...p, position: targetPos } : p
            ),
            turnPhase: rolledDouble ? 'ROLL' : 'ACTION_DONE',
          };
          syncAuthoritativeState(next);
          checkBotActionPhase(playerId);
        }
      } else {
        addLog(`🚶 ${actualPlayer.name} জেলের বাইরে দিয়েই ঘুরে এলেন।`);
        const next: GameState = {
          ...curState,
          players: curState.players.map((p) =>
            p.id === playerId ? { ...p, position: targetPos } : p
          ),
          turnPhase: rolledDouble ? 'ROLL' : 'ACTION_DONE',
        };
        syncAuthoritativeState(next);
        checkBotActionPhase(playerId);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [addLog, syncAuthoritativeState, checkBotActionPhase]
  );

  // Card Handling
  const drawCard = useCallback(
    (playerId: string, currentPos: number, deckType: 'CHANCE' | 'CHEST', rolledDouble: boolean) => {
      const curPlayer = stateRef.current.players.find((p) => p.id === playerId);
      if (!curPlayer) return;

      soundEngine.playCard();
      const deck = deckType === 'CHANCE' ? CHANCE_CARDS : CHEST_CARDS;
      const card = deck[Math.floor(Math.random() * deck.length)];

      const applyCardEffects = () => {
        const curState = stateRef.current;
        if (card.action === 'JAIL') {
          triggerPlayerBubble(playerId, '🚓 পুলিশ ধরেছে! জেলে যাচ্ছি!', 'sfx');
          broadcastToPeers({ type: 'ANIM_JAIL', playerId, fromTile: currentPos });
          setAnimLock(true);
          const finishJailCard = () => {
            setAnimLock(false);
            soundEngine.playViral('jail');
            canvasRef.current?.triggerTileEffect(10, 'jail');
            const latest = stateRef.current;
            const res = applyCardActionToState(latest, playerId, card, rolledDouble);
            if (res.logMessage) addLog(res.logMessage);
            const resolvedState = resolveSideBotDebts(res.nextState, playerId, null);
            syncAuthoritativeState(resolvedState);
            if (resolvedState.players.filter((p) => !p.bankrupt).length <= 1) {
              soundEngine.playViral('jackpot');
              return;
            }
            checkBotActionPhase(playerId);
          };
          if (canvasRef.current) {
            canvasRef.current.animatePoliceEscort(playerId, currentPos, finishJailCard);
          } else {
            finishJailCard();
          }
          return;
        }

        const result = applyCardActionToState(curState, playerId, card, rolledDouble);
        if (result.logMessage) addLog(result.logMessage);

        if (result.moveSteps !== undefined && result.moveTarget !== undefined) {
          setAnimLock(true);
          const cardDiceTotal = Math.max(2, curState.dice[0] + curState.dice[1]);
          canvasRef.current?.animatePawnHop(
            playerId,
            result.moveSteps,
            () => handleStepPassedGo(playerId),
            () => {
              setAnimLock(false);
              resolveLanding(playerId, result.moveTarget!, cardDiceTotal, rolledDouble);
            }
          );
          return;
        }

        if (card.action === 'CASH' && (card.amount || 0) > 0) soundEngine.playCash();
        else if (card.action === 'CASH' && (card.amount || 0) < 0) soundEngine.playViral('tax');
        else if (card.action === 'JAIL_CARD' || card.action === 'COLLECT_ALL') soundEngine.playCash();

        const collectorCreditor = card.action === 'COLLECT_ALL' ? playerId : null;
        if (card.action === 'CASH' || card.action === 'REPAIRS' || card.action === 'PAY_ALL') {
          const updatedAct = result.nextState.players.find((p) => p.id === playerId);
          if (updatedAct && updatedAct.money < 0) {
            debtCreditorRef.current[playerId] = null;
          }
        }
        const resolvedState = resolveSideBotDebts(result.nextState, playerId, collectorCreditor);
        syncAuthoritativeState(resolvedState);

        if (resolvedState.players.filter((p) => !p.bankrupt).length <= 1) {
          soundEngine.playViral('jackpot');
          return;
        }
        checkBotActionPhase(playerId);
      };

      broadcastToPeers({ type: 'ANIM_CARD', deckType });
      setAnimLock(true);

      const finishCardReveal = () => {
        setAnimLock(false);
        addLog(`🃏 ${curPlayer.name} (${deckType === 'CHANCE' ? 'সুযোগ গ্রহণ' : 'ভাগ্য পরীক্ষা'}): ${card.text}`);
        if (curPlayer.isBot) {
          applyCardEffects();
        } else {
          setActiveCard({ card, deck: deckType });
          pendingCardRef.current = applyCardEffects;
        }
      };

      if (canvasRef.current) {
        canvasRef.current.animateCardDraw(deckType, finishCardReveal);
      } else {
        setTimeout(finishCardReveal, 680);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [addLog, broadcastToPeers, syncAuthoritativeState, resolveLanding, resolveSideBotDebts, checkBotActionPhase, setAnimLock]
  );

  // Roll Dice Action
  const executeRollDice = useCallback(() => {
    const initial = stateRef.current;
    if (initial.turnPhase !== 'ROLL' || isAnimatingRef.current) return;

    const player = initial.players[initial.turnIndex];
    if (!player || player.bankrupt) return;
    if (player.money < 0) {
      addLog('⚠️ আগে বকেয়া টাকা শোধ করুন বা দেউলিয়া ঘোষণা করুন!');
      return;
    }

    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const total = d1 + d2;
    const isDouble = d1 === d2;

    setHasRolled(true);
    setAnimLock(true);
    broadcastToPeers({ type: 'ANIM_ROLL', d1, d2 });

    canvasRef.current?.rollDice(d1, d2, () => {
      const curState = stateRef.current;
      const latestPlayer = curState.players.find((p) => p.id === player.id);
      if (!latestPlayer || latestPlayer.bankrupt) {
        setAnimLock(false);
        return;
      }

      addLog(`🎲 ${latestPlayer.name} ছক্কা চেলেছেন [${d1} + ${d2}] = ${total}${isDouble ? ' (ডাবল!)' : ''}`);
      if (isDouble && !latestPlayer.inJail) soundEngine.playViral('doubles');

      // Jail Check
      if (latestPlayer.inJail) {
        if (isDouble) {
          addLog(`🔓 বাহ! ${latestPlayer.name} ডাবল চেলে জেল থেকে বের হয়ে এলেন!`);
          const next: GameState = {
            ...curState,
            dice: [d1, d2],
            players: curState.players.map((p) =>
              p.id === latestPlayer.id ? { ...p, inJail: false, jailTurns: 0 } : p
            ),
          };
          syncAuthoritativeState(next);
          canvasRef.current?.animatePawnHop(
            latestPlayer.id,
            total,
            () => handleStepPassedGo(latestPlayer.id),
            () => {
              setAnimLock(false);
              const nextPos = (latestPlayer.position + total) % 40;
              resolveLanding(latestPlayer.id, nextPos, total, false);
            }
          );
        } else {
          const jailTurns = latestPlayer.jailTurns + 1;
          if (jailTurns >= 3) {
            addLog(`💸 ৩ দান পার হয়ে গেছে, ${latestPlayer.name} ৳50 জামিন দিয়ে বের হলেন।`);
            const next: GameState = {
              ...curState,
              dice: [d1, d2],
              players: curState.players.map((p) =>
                p.id === latestPlayer.id
                  ? { ...p, inJail: false, jailTurns: 0, money: p.money - 50 }
                  : p
              ),
            };
            syncAuthoritativeState(next);
            canvasRef.current?.animatePawnHop(
              latestPlayer.id,
              total,
              () => handleStepPassedGo(latestPlayer.id),
              () => {
                setAnimLock(false);
                const nextPos = (latestPlayer.position + total) % 40;
                resolveLanding(latestPlayer.id, nextPos, total, false);
              }
            );
          } else {
            setAnimLock(false);
            addLog(`🔒 ${latestPlayer.name} এখনো জেলেই আছেন (${jailTurns}/3 দান)।`);
            const next: GameState = {
              ...curState,
              dice: [d1, d2],
              players: curState.players.map((p) =>
                p.id === latestPlayer.id ? { ...p, jailTurns } : p
              ),
              turnPhase: 'ACTION_DONE',
            };
            syncAuthoritativeState(next);
            checkBotActionPhase(latestPlayer.id);
          }
        }
        return;
      }

      // 3 Consecutive Doubles -> Go To Jail
      let nextStreak = curState.doublesStreak;
      if (isDouble) {
        nextStreak++;
        if (nextStreak >= 3) {
          triggerPlayerBubble(latestPlayer.id, '🚓 পরপর ৩ ডাবল! পুলিশ ধরছে!', 'sfx');
          broadcastToPeers({
            type: 'ANIM_JAIL',
            playerId: latestPlayer.id,
            fromTile: latestPlayer.position,
          });
          const finishTriplesJail = () => {
            setAnimLock(false);
            soundEngine.playViral('jail');
            canvasRef.current?.triggerTileEffect(10, 'jail');
            addLog(`🚨 পরপর ৩ বার ডাবল! ${latestPlayer.name} সোজা জেলে চলে গেলেন!`);
            const latest = stateRef.current;
            const next: GameState = {
              ...latest,
              dice: [d1, d2],
              players: latest.players.map((p) =>
                p.id === latestPlayer.id ? { ...p, position: 10, inJail: true, jailTurns: 0 } : p
              ),
              turnPhase: 'ACTION_DONE',
              doublesStreak: 0,
            };
            syncAuthoritativeState(next);
            checkBotActionPhase(latestPlayer.id);
          };
          if (canvasRef.current) {
            canvasRef.current.animatePoliceEscort(
              latestPlayer.id,
              latestPlayer.position,
              finishTriplesJail
            );
          } else {
            finishTriplesJail();
          }
          return;
        }
      } else {
        nextStreak = 0;
      }

      const nextState: GameState = {
        ...curState,
        dice: [d1, d2],
        doublesStreak: nextStreak,
      };
      syncAuthoritativeState(nextState);

      // Hop Pawn on Board
      canvasRef.current?.animatePawnHop(
        latestPlayer.id,
        total,
        () => handleStepPassedGo(latestPlayer.id),
        () => {
          setAnimLock(false);
          const nextPos = (latestPlayer.position + total) % 40;
          resolveLanding(latestPlayer.id, nextPos, total, isDouble);
        }
      );
    });
  }, [
    addLog,
    broadcastToPeers,
    syncAuthoritativeState,
    resolveLanding,
    checkBotActionPhase,
    setAnimLock,
  ]);

  const handleStepPassedGo = (playerId: string) => {
    const curState = stateRef.current;
    const p = curState.players.find((pl) => pl.id === playerId);
    soundEngine.playCash();
    addLog(`💵 ${p?.name || 'খেলোয়াড়'} যাত্রা শুরু পার হয়ে ৳200 বোনাস পেলেন!`);
    syncAuthoritativeState({
      ...curState,
      players: curState.players.map((pl) =>
        pl.id === playerId ? { ...pl, money: pl.money + 200 } : pl
      ),
    });
  };

  // Buy Property Action
  const executeBuyProperty = useCallback(() => {
    const curState = stateRef.current;
    if (curState.turnPhase !== 'DECISION') return;

    const player = curState.players[curState.turnIndex];
    const tile = BOARD_TILES[player.position];

    if (!tile.price || curState.propertyOwners[tile.id] || player.money < tile.price) return;

    soundEngine.playViral('buy');
    canvasRef.current?.triggerTileEffect(tile.id, 'buy', player.color);
    triggerPlayerBubble(player.id, `🏛️ ${tile.short} নিয়ে নিলাম!`, 'sfx');
    addLog(`🏛️ ${player.name} ৳${tile.price} দিয়ে ${tile.name} কিনে নিলেন!`);

    const rolledDouble =
      curState.dice[0] === curState.dice[1] && !player.inJail && curState.doublesStreak > 0;

    const nextState: GameState = {
      ...curState,
      propertyOwners: { ...curState.propertyOwners, [tile.id]: player.id },
      players: curState.players.map((p) =>
        p.id === player.id ? { ...p, money: p.money - tile.price } : p
      ),
      turnPhase: rolledDouble ? 'ROLL' : 'ACTION_DONE',
    };

    syncAuthoritativeState(nextState);
    checkBotActionPhase(player.id);
  }, [addLog, syncAuthoritativeState, checkBotActionPhase]);

  // Pass or Auction Action
  const executePassOrAuction = useCallback(() => {
    const curState = stateRef.current;
    if (curState.turnPhase !== 'DECISION') return;

    const player = curState.players[curState.turnIndex];
    const tile = BOARD_TILES[player.position];
    const rolledDouble =
      curState.dice[0] === curState.dice[1] && !player.inJail && curState.doublesStreak > 0;

    if (curState.rules.auctions && !curState.propertyOwners[tile.id]) {
      startAuction(tile.id, rolledDouble);
    } else {
      addLog(`⏭️ ${player.name} ${tile.name} না কিনে পাস করলেন।`);
      const nextState: GameState = {
        ...curState,
        turnPhase: rolledDouble ? 'ROLL' : 'ACTION_DONE',
      };
      syncAuthoritativeState(nextState);
      checkBotActionPhase(player.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addLog, syncAuthoritativeState, checkBotActionPhase]);

  // Start Live Timed Auction (at most 1 bot bids per second to keep 4P/6P auctions fair & clear)
  const startAuction = useCallback((tileId: number, resumeDouble: boolean) => {
    const curState = stateRef.current;
    const tile = BOARD_TILES[tileId];
    soundEngine.playGavel();
    addLog(`🔨 ${tile.name}-এর লাইভ নিলাম শুরু হয়েছে!`);

    const auctionData: LiveAuction = {
      tileId,
      bid: 10,
      leaderId: null,
      timeLeft: 10,
      resumeDouble,
    };

    syncAuthoritativeState({ ...curState, auction: auctionData });

    if (auctionTimerRef.current) clearInterval(auctionTimerRef.current);

    auctionTimerRef.current = setInterval(() => {
      const s = stateRef.current;
      if (!s.auction) {
        if (auctionTimerRef.current) clearInterval(auctionTimerRef.current);
        return;
      }

      let currentBid = s.auction.bid;
      let currentLeader = s.auction.leaderId;
      let curTime = s.auction.timeLeft;

      // Pick at most 1 eager bot per tick
      const eligibleBots = s.players.filter(
        (p) => p.isBot && !p.bankrupt && p.id !== currentLeader
      );
      const willingBids: { bot: Player; nextBid: number }[] = [];

      eligibleBots.forEach((bot) => {
        const res = evaluateBotBid(bot, tile, currentBid, s.propertyOwners);
        if (res.willBid) willingBids.push({ bot, nextBid: res.nextBid });
      });

      if (willingBids.length > 0 && Math.random() < 0.7) {
        const pick = willingBids[Math.floor(Math.random() * willingBids.length)];
        currentBid = pick.nextBid;
        currentLeader = pick.bot.id;
        curTime = Math.max(curTime, 4);
        soundEngine.playGavel();
      }

      curTime--;

      if (curTime <= 0) {
        if (auctionTimerRef.current) clearInterval(auctionTimerRef.current);
        if (currentLeader) {
          const winnerPlayer = s.players.find((p) => p.id === currentLeader);
          if (winnerPlayer && winnerPlayer.money >= currentBid) {
            soundEngine.playViral('buy');
            canvasRef.current?.triggerTileEffect(tileId, 'buy', winnerPlayer.color);
            addLog(`🔨 নিলামে জয়ী! ${winnerPlayer.name} ৳${currentBid} দিয়ে ${tile.name} কিনলেন!`);
            const updatedPlayers = s.players.map((p) =>
              p.id === winnerPlayer.id ? { ...p, money: p.money - currentBid } : p
            );
            const curTurnPlayer = updatedPlayers[s.turnIndex];
            const effectivePhase =
              curTurnPlayer && curTurnPlayer.money < 0
                ? 'ACTION_DONE'
                : resumeDouble
                ? 'ROLL'
                : 'ACTION_DONE';
            const finalState: GameState = {
              ...s,
              auction: null,
              propertyOwners: { ...s.propertyOwners, [tileId]: winnerPlayer.id },
              players: updatedPlayers,
              turnPhase: effectivePhase,
            };
            syncAuthoritativeState(finalState);
            const cur = finalState.players[finalState.turnIndex];
            if (cur) checkBotActionPhase(cur.id);
            return;
          }
        }
        addLog(`🔨 কেউ দর না হাঁকায় ${tile.name} অবিক্রিত রয়ে গেল।`);
        const curTurnPlayer = s.players[s.turnIndex];
        const effectivePhase =
          curTurnPlayer && curTurnPlayer.money < 0
            ? 'ACTION_DONE'
            : resumeDouble
            ? 'ROLL'
            : 'ACTION_DONE';
        const finalState: GameState = {
          ...s,
          auction: null,
          turnPhase: effectivePhase,
        };
        syncAuthoritativeState(finalState);
        const cur = finalState.players[finalState.turnIndex];
        if (cur) checkBotActionPhase(cur.id);
      } else {
        syncAuthoritativeState({
          ...s,
          auction: {
            ...s.auction,
            bid: currentBid,
            leaderId: currentLeader,
            timeLeft: curTime,
          },
        });
      }
    }, 1000);
  }, [addLog, syncAuthoritativeState, checkBotActionPhase]);

  // Place Bid in Auction (Supports both local and guest peers)
  const handlePlaceBid = (increment: number, bidderId: string = localPlayerIdRef.current) => {
    const curState = stateRef.current;
    if (!curState.auction) return;
    const bidder = curState.players.find((p) => p.id === bidderId);
    if (!bidder || bidder.bankrupt) return;

    const nextBid = curState.auction.bid + increment;
    if (bidder.money < nextBid) {
      if (bidderId === localPlayerIdRef.current) addLog('⚠️ নিলামের জন্য পর্যাপ্ত টাকা নেই!');
      return;
    }

    if (!isHostRef.current) {
      broadcastToPeers({
        type: 'ACTION',
        action: { type: 'BID', amount: increment, playerId: localPlayerIdRef.current },
      });
      return;
    }

    soundEngine.playGavel();
    const updatedAuction: LiveAuction = {
      ...curState.auction,
      bid: nextBid,
      leaderId: bidder.id,
      timeLeft: Math.max(curState.auction.timeLeft, 5),
    };
    syncAuthoritativeState({ ...curState, auction: updatedAuction });
  };

  // Modify Property (Build, Sell House, Mortgage, Unmortgage)
  const handleModifyProperty = (
    tileId: number,
    action: 'BUILD' | 'SELL_HOUSE' | 'MORTGAGE' | 'UNMORTGAGE',
    playerId: string = localPlayerIdRef.current
  ) => {
    if (!isHostRef.current) {
      broadcastToPeers({
        type: 'ACTION',
        action: { type: 'MODIFY_PROP', tileId, action, playerId },
      });
      return;
    }

    const curState = stateRef.current;
    const player = curState.players.find((p) => p.id === playerId);
    const tile = BOARD_TILES[tileId];
    if (!player || curState.propertyOwners[tileId] !== player.id || !tile) return;

    let nextState = curState;

    if (action === 'BUILD') {
      const h = curState.houses[tileId] || 0;
      const cost = tile.houseCost || 100;
      const hasSet = tile.group && playerOwnsFullSet(playerId, tile.group, curState.propertyOwners);
      if (tile.type !== 'PROPERTY' || !hasSet || curState.mortgaged[tileId] || h >= 5 || player.money < cost) return;
      soundEngine.playViral('build');
      canvasRef.current?.triggerTileEffect(tileId, 'buy', player.color);
      addLog(`🏗️ ${player.name} ${tile.short}-এ নতুন ${h + 1 === 5 ? 'হোটেল' : 'বাড়ি'} তুলেছেন!`);
      nextState = {
        ...curState,
        houses: { ...curState.houses, [tileId]: h + 1 },
        players: curState.players.map((p) =>
          p.id === player.id ? { ...p, money: p.money - cost } : p
        ),
      };
    } else if (action === 'SELL_HOUSE') {
      const h = curState.houses[tileId] || 0;
      const refund = (tile.houseCost || 100) / 2;
      if (h <= 0) return;
      soundEngine.playCash();
      addLog(`💰 ${player.name} ${tile.short}-এর ১টি বাড়ি বেচে দিলেন।`);
      nextState = {
        ...curState,
        houses: { ...curState.houses, [tileId]: h - 1 },
        players: curState.players.map((p) =>
          p.id === player.id ? { ...p, money: p.money + refund } : p
        ),
      };
    } else if (action === 'MORTGAGE') {
      if (curState.mortgaged[tileId] || (curState.houses[tileId] || 0) > 0) return;
      const val = Math.floor(tile.price / 2);
      soundEngine.playViral('mortgage');
      addLog(`🏦 ${player.name} ${tile.short} বন্ধক রেখে ৳${val} নিলেন।`);
      nextState = {
        ...curState,
        mortgaged: { ...curState.mortgaged, [tileId]: true },
        players: curState.players.map((p) =>
          p.id === player.id ? { ...p, money: p.money + val } : p
        ),
      };
    } else if (action === 'UNMORTGAGE') {
      const cost = Math.round(tile.price * 0.55);
      if (!curState.mortgaged[tileId] || player.money < cost) return;
      soundEngine.playCash();
      addLog(`🏦 ${player.name} ${tile.short} বন্ধক ছাড়িয়ে নিলেন।`);
      nextState = {
        ...curState,
        mortgaged: { ...curState.mortgaged, [tileId]: false },
        players: curState.players.map((p) =>
          p.id === player.id ? { ...p, money: p.money - cost } : p
        ),
      };
    }

    const updatedMod = nextState.players.find((p) => p.id === player.id);
    if (updatedMod && updatedMod.money >= 0) {
      delete debtCreditorRef.current[player.id];
    }
    syncAuthoritativeState(nextState);
  };

  // Trade Execution
  const executeTradeTransfer = useCallback((trade: TradeOffer) => {
    const curState = stateRef.current;
    const from = curState.players.find((p) => p.id === trade.fromId);
    const to = curState.players.find((p) => p.id === trade.toId);
    const tradedState = applyTradeToState(curState, trade);
    if (!from || !to || !tradedState) return;

    soundEngine.playCash();
    addLog(`🤝 ${from.name} আর ${to.name}-এর মধ্যে চুক্তি পাকা হয়ে গেল!`);
    syncAuthoritativeState(tradedState);
  }, [addLog, syncAuthoritativeState]);

  const handleSendTradeOffer = (trade: TradeOffer) => {
    const curState = stateRef.current;
    const target = curState.players.find((p) => p.id === trade.toId);
    if (!target) return;

    if (target.isBot) {
      if (!isHostRef.current) {
        broadcastToPeers({ type: 'ACTION', action: { type: 'TRADE_OFFER', trade } });
        addLog(`🤝 ${target.name}-কে চুক্তির অফার পাঠানো হয়েছে!`);
        return;
      }
      if (evaluateBotTrade(trade, curState)) {
        soundEngine.playCash();
        addLog(`🤝 ${target.name} আপনার অফারে রাজি হয়ে গেছে!`);
        triggerPlayerBubble(target.id, '🤝 দারুণ ডিল, নিলাম!', 'chat');
        executeTradeTransfer(trade);
      } else {
        addLog(`🤖 ${target.name} এই অফারে রাজি হলো না, একটু বাড়িয়ে দেখুন!`);
        triggerPlayerBubble(target.id, '🤔 নাহ ভাই, পোষাবে না!', 'chat');
      }
    } else {
      addLog(`🤝 ${target.name}-এর কাছে অফার পাঠানো হয়েছে!`);
      triggerPlayerBubble(trade.fromId, `🤝 ${target.name}-কে অফার দিলাম!`, 'chat');
      if (isHostRef.current) {
        if (target.id === localPlayerIdRef.current) {
          setIncomingTrade(trade);
        } else {
          broadcastToPeers({ type: 'TRADE_PROMPT', trade });
        }
      } else {
        broadcastToPeers({ type: 'ACTION', action: { type: 'TRADE_OFFER', trade } });
      }
    }
  };

  // Jail Pay Bail & Use Card
  const executeJailPay = useCallback((playerId: string) => {
    const curState = stateRef.current;
    const player = curState.players[curState.turnIndex];
    if (!player || player.id !== playerId || !player.inJail || player.money < 50) return;

    soundEngine.playCash();
    addLog(`🔓 ${player.name} ৳50 জামিন দিয়ে জেল থেকে বের হলেন!`);
    syncAuthoritativeState({
      ...curState,
      players: curState.players.map((p) =>
        p.id === player.id
          ? { ...p, inJail: false, jailTurns: 0, money: p.money - 50 }
          : p
      ),
    });
  }, [addLog, syncAuthoritativeState]);

  const executeJailUseCard = useCallback((playerId: string) => {
    const curState = stateRef.current;
    const player = curState.players[curState.turnIndex];
    if (!player || player.id !== playerId || !player.inJail || player.jailCards <= 0) return;

    soundEngine.playCash();
    addLog(`🎫 ${player.name} জেল মুক্তির কার্ড দেখিয়ে বেরিয়ে এলেন!`);
    syncAuthoritativeState({
      ...curState,
      players: curState.players.map((p) =>
        p.id === player.id
          ? { ...p, inJail: false, jailTurns: 0, jailCards: p.jailCards - 1 }
          : p
      ),
    });
  }, [addLog, syncAuthoritativeState]);

  const handleJailPay = () => {
    if (isHostRef.current) executeJailPay(localPlayerIdRef.current);
    else broadcastToPeers({ type: 'ACTION', action: { type: 'JAIL_PAY', playerId: localPlayerIdRef.current } });
  };

  const handleJailUseCard = () => {
    if (isHostRef.current) executeJailUseCard(localPlayerIdRef.current);
    else broadcastToPeers({ type: 'ACTION', action: { type: 'JAIL_CARD', playerId: localPlayerIdRef.current } });
  };

  // Client Action Router (Called by Host)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleClientAction = (action: any) => {
    const curState = stateRef.current;
    const curPlayer = curState.players[curState.turnIndex];
    if (!curPlayer) return;

    if (action.type === 'ROLL' && curPlayer.id === action.playerId) {
      executeRollDice();
    } else if (action.type === 'BUY' && curPlayer.id === action.playerId) {
      executeBuyProperty();
    } else if (action.type === 'PASS' && curPlayer.id === action.playerId) {
      executePassOrAuction();
    } else if (action.type === 'END_TURN' && curPlayer.id === action.playerId) {
      executeEndTurn();
    } else if (action.type === 'JAIL_PAY' && curPlayer.id === action.playerId) {
      executeJailPay(action.playerId);
    } else if (action.type === 'JAIL_CARD' && curPlayer.id === action.playerId) {
      executeJailUseCard(action.playerId);
    } else if (action.type === 'BANKRUPT') {
      executeBankruptcy(action.playerId);
    } else if (action.type === 'MODIFY_PROP') {
      handleModifyProperty(action.tileId, action.action, action.playerId);
    } else if (action.type === 'BID') {
      handlePlaceBid(action.amount, action.playerId);
    } else if (action.type === 'UPDATE_PROFILE') {
      const takenColors = new Set(
        curState.players.filter((p) => p.id !== action.id).map((p) => p.color.toLowerCase())
      );
      syncAuthoritativeState({
        ...curState,
        players: curState.players.map((p) => {
          if (p.id !== action.id) return p;
          const requestedColor =
            typeof action.color === 'string' && !takenColors.has(action.color.toLowerCase())
              ? action.color
              : p.color;
          return {
            ...p,
            name: action.name || 'বন্ধু খেলোয়াড়',
            token: action.token || p.token,
            color: requestedColor,
          };
        }),
      });
    } else if (action.type === 'TRADE_OFFER') {
      const target = curState.players.find((p) => p.id === action.trade.toId);
      if (target && target.id === localPlayerIdRef.current) {
        setIncomingTrade(action.trade);
      } else if (target && target.isBot) {
        handleSendTradeOffer(action.trade);
      } else if (target) {
        broadcastToPeers({ type: 'TRADE_PROMPT', trade: action.trade });
      }
    } else if (action.type === 'TRADE_ACCEPT') {
      executeTradeTransfer(action.trade);
    } else if (action.type === 'TRADE_DECLINE') {
      if (action.toId === localPlayerIdRef.current) {
        addLog(`❌ ${action.fromName || 'খেলোয়াড়'} আপনার চুক্তিতে রাজি হননি।`);
        if (action.fromId) triggerPlayerBubble(action.fromId, '❌ এখন না ভাই', 'chat');
      } else {
        broadcastToPeers({
          type: 'TRADE_DECLINE',
          toId: action.toId,
          fromId: action.fromId,
          fromName: action.fromName,
        });
      }
    }
  };

  // Handle incoming PeerJS / BroadcastChannel messages
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handlePeerData = useCallback((msg: any, conn?: any) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.mid) {
      if (seenMsgIdsRef.current.has(msg.mid)) return;
      seenMsgIdsRef.current.add(msg.mid);
      if (seenMsgIdsRef.current.size > 120) {
        const first = seenMsgIdsRef.current.values().next().value;
        if (first) seenMsgIdsRef.current.delete(first);
      }
    }

    if (msg.type === 'JOIN' && isHostRef.current) {
      const curState = stateRef.current;
      const cleanName = (msg.name || '').toString().trim() || 'বন্ধু খেলোয়াড়';
      const existing = curState.players.find((p) => p.id === msg.id);
      if (existing) {
        const takenColors = new Set(
          curState.players.filter((p) => p.id !== msg.id).map((p) => p.color.toLowerCase())
        );
        const wantedColor =
          typeof msg.color === 'string' && !takenColors.has(msg.color.toLowerCase())
            ? msg.color
            : existing.color;
        const updatedState =
          existing.name !== cleanName ||
          (msg.token && existing.token !== msg.token) ||
          wantedColor !== existing.color
            ? {
                ...curState,
                players: curState.players.map((p) =>
                  p.id === msg.id
                    ? { ...p, name: cleanName, token: msg.token || p.token, color: wantedColor }
                    : p
                ),
              }
            : curState;
        if (updatedState !== curState) {
          syncAuthoritativeState(updatedState);
        }
        const welcome = {
          type: 'STATE_SYNC',
          state: updatedState,
          logs: logsRef.current.slice(0, 25),
          syncVer: syncVerRef.current,
        };
        if (conn && conn.open) {
          try {
            conn.send(welcome);
          } catch {}
        } else {
          try {
            bcRef.current?.postMessage({ ...welcome, __fromHost: true });
          } catch {}
          postRoomRelay({
            room: roomCodeRef.current,
            kind: 'HOST_SYNC',
            version: syncVerRef.current,
            state: updatedState,
            logs: logsRef.current.slice(0, 25),
          });
        }
      } else if (curState.started) {
        const rej = {
          type: 'JOIN_ERROR',
          targetId: msg.id,
          reason: 'এই রুমে খেলা ইতিমধ্যে শুরু হয়ে গেছে! নতুন রুমে যোগ দিন।',
        };
        if (conn && conn.open) {
          try {
            conn.send(rej);
          } catch {}
        }
        try {
          bcRef.current?.postMessage({ ...rej, __fromHost: true });
        } catch {}
        postRoomRelay({ room: roomCodeRef.current, kind: 'HOST_EVENT', msg: rej });
      } else if (curState.players.length >= 6) {
        const rej = {
          type: 'JOIN_ERROR',
          targetId: msg.id,
          reason: 'রুমটি পূর্ণ হয়ে গেছে (সর্বোচ্চ ৬ জন খেলোয়াড়)।',
        };
        if (conn && conn.open) {
          try {
            conn.send(rej);
          } catch {}
        }
        try {
          bcRef.current?.postMessage({ ...rej, __fromHost: true });
        } catch {}
        postRoomRelay({ room: roomCodeRef.current, kind: 'HOST_EVENT', msg: rej });
      } else {
        const usedColors = new Set(curState.players.map((p) => p.color.toLowerCase()));
        const usedTokens = new Set(curState.players.map((p) => p.token));
        const nextColor =
          (typeof msg.color === 'string' && !usedColors.has(msg.color.toLowerCase())
            ? msg.color
            : PLAYER_PALETTE.find((c) => !usedColors.has(c.toLowerCase()))) ||
          PLAYER_PALETTE[curState.players.length % PLAYER_PALETTE.length];
        const nextToken =
          TOKEN_LIST.find((t) => !usedTokens.has(t.id))?.id ||
          (TOKEN_LIST[curState.players.length % TOKEN_LIST.length].id as PlayerTokenType);

        const newPlayer: Player = {
          id: msg.id,
          name: cleanName,
          color: nextColor,
          token: msg.token || nextToken,
          money: curState.rules.startingCash,
          position: 0,
          isBot: false,
          inJail: false,
          jailTurns: 0,
          jailCards: 0,
          bankrupt: false,
        };
        const next = { ...curState, players: [...curState.players, newPlayer] };
        syncAuthoritativeState(next);
        const welcome = {
          type: 'STATE_SYNC',
          state: next,
          logs: logsRef.current.slice(0, 25),
          syncVer: syncVerRef.current,
        };
        if (conn && conn.open) {
          try {
            conn.send(welcome);
          } catch {}
        }
        addLog(`👋 ${cleanName} রুমে যোগ দিয়েছেন!`);
      }
    } else if (msg.type === 'STATE_SYNC' && !isHostRef.current) {
      if (!msg.state) return;
      const incomingVer = typeof msg.syncVer === 'number' ? msg.syncVer : 0;
      if (guestSyncedRef.current && incomingVer > 0 && incomingVer < syncVerRef.current) {
        return;
      }
      if (incomingVer > syncVerRef.current) {
        syncVerRef.current = incomingVer;
      }
      const wasStarted = stateRef.current.started;
      stateRef.current = msg.state;
      setState(msg.state);
      if (Array.isArray(msg.logs) && msg.logs.length > 0) {
        setLogs(msg.logs);
      }
      if (!wasStarted && msg.state.started) {
        soundEngine.playViral('start');
      }
      if (!guestSyncedRef.current) {
        guestSyncedRef.current = true;
        setGuestSynced(true);
        setNetStatus('connected');
        setNetMessage('হোস্টের রুমে যুক্ত হয়েছেন');
      }
    } else if (msg.type === 'JOIN_ERROR' && !isHostRef.current) {
      if (!msg.targetId || msg.targetId === localPlayerIdRef.current) {
        setNetStatus('error');
        setNetMessage(msg.reason || 'রুমে যোগ দেওয়া যায়নি।');
      }
    } else if (msg.type === 'LOG_PUSH' && !isHostRef.current) {
      if (msg.text) pushLocalLog(msg.text);
    } else if (msg.type === 'ANIM_ROLL' && !isHostRef.current) {
      setHasRolled(true);
      canvasRef.current?.rollDice(msg.d1, msg.d2);
    } else if (msg.type === 'ANIM_CARD' && !isHostRef.current) {
      soundEngine.playCard();
      if (msg.deckType === 'CHANCE' || msg.deckType === 'CHEST') {
        canvasRef.current?.animateCardDraw(msg.deckType);
      }
    } else if (msg.type === 'ANIM_JAIL' && !isHostRef.current) {
      if (msg.playerId && typeof msg.fromTile === 'number') {
        soundEngine.playPoliceEscortSiren();
        canvasRef.current?.animatePoliceEscort(msg.playerId, msg.fromTile);
      }
    } else if (msg.type === 'TRADE_PROMPT' && !isHostRef.current) {
      if (msg.trade?.toId === localPlayerIdRef.current) {
        setIncomingTrade(msg.trade);
      }
    } else if (msg.type === 'TRADE_DECLINE' && !isHostRef.current) {
      if (msg.toId === localPlayerIdRef.current) {
        pushLocalLog(`❌ ${msg.fromName || 'খেলোয়াড়'} আপনার চুক্তিতে রাজি হননি।`);
        if (msg.fromId) triggerPlayerBubble(msg.fromId, '❌ এখন না ভাই', 'chat');
      }
    } else if (msg.type === 'MEME_SFX') {
      soundEngine.playViral(msg.key);
      if (msg.senderId) {
        triggerPlayerBubble(msg.senderId, MEME_BUBBLE_LABELS[msg.key] || '🎵 সাউন্ড!', 'sfx');
      }
      if (isHostRef.current) {
        guestConnsRef.current.forEach((c) => {
          if (c !== conn && c.open) c.send(msg);
        });
        try {
          bcRef.current?.postMessage({ ...msg, __fromHost: true });
        } catch {}
      }
    } else if (msg.type === 'CHAT') {
      pushChatMessage(msg.senderId || '', msg.sender || 'খেলোয়াড়', msg.text);
      if (isHostRef.current) {
        guestConnsRef.current.forEach((c) => {
          if (c !== conn && c.open) c.send(msg);
        });
        try {
          bcRef.current?.postMessage({ ...msg, __fromHost: true });
        } catch {}
      }
    } else if (msg.type === 'ACTION' && isHostRef.current) {
      handleClientAction(msg.action);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addLog, pushChatMessage, pushLocalLog, syncAuthoritativeState, triggerPlayerBubble]);

  const handlePeerDataRef = useRef(handlePeerData);
  handlePeerDataRef.current = handlePeerData;

  // Initialize PeerJS + BroadcastChannel room transport
  useEffect(() => {
    let unmounted = false;
    let hostRetryTimer: NodeJS.Timeout | null = null;
    let guestConnectTimer: NodeJS.Timeout | null = null;
    let guestOpenTimeout: NodeJS.Timeout | null = null;
    let joinAckTimer: NodeJS.Timeout | null = null;

    const urlParams = new URLSearchParams(window.location.search);
    const joinCode = (
      urlParams.get('room') ||
      urlParams.get('rc') ||
      urlParams.get('code') ||
      urlParams.get('r') ||
      urlParams.get('roomId') ||
      ''
    ).trim();

    let code = '';
    let host = true;
    let myId = '';

    try {
      setIsLocalhostOrigin(
        window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
      );
    } catch {}

    if (joinCode) {
      code = joinCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      let wasHostInThisTab = false;
      try {
        wasHostInThisTab = sessionStorage.getItem(`bn_mono_host_${code}`) === '1';
      } catch {}
      host = wasHostInThisTab;
      if (host) {
        myId = 'local-host';
      } else {
        try {
          const savedGuestId = sessionStorage.getItem(`bn_mono_guest_${code}`);
          myId = savedGuestId || 'guest-' + Math.random().toString(36).substring(2, 7);
          sessionStorage.setItem(`bn_mono_guest_${code}`, myId);
        } catch {
          myId = 'guest-' + Math.random().toString(36).substring(2, 7);
        }
      }
    } else {
      host = true;
      code = Math.random().toString(36).substring(2, 7).toUpperCase();
      myId = 'local-host';
      try {
        sessionStorage.setItem(`bn_mono_host_${code}`, '1');
        if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
          const newUrl = new URL(window.location.href);
          newUrl.searchParams.set('room', code);
          window.history.replaceState({}, '', newUrl.toString());
        }
      } catch {}
    }

    isHostRef.current = host;
    roomCodeRef.current = code;
    localPlayerIdRef.current = myId;
    setIsHost(host);
    setRoomCode(code);
    setLocalPlayerId(myId);

    if (!host) {
      guestSyncedRef.current = false;
      setGuestSynced(false);
      let initialName = 'বন্ধু খেলোয়াড়';
      let initialToken: PlayerTokenType = 'car';
      let initialColor: string | undefined;
      try {
        const savedProf = sessionStorage.getItem(`bn_mono_profile_${code}`);
        if (savedProf) {
          const parsed = JSON.parse(savedProf);
          if (parsed?.name) initialName = parsed.name;
          if (parsed?.token) initialToken = parsed.token;
          if (parsed?.color) initialColor = parsed.color;
        }
      } catch {}
      profileRef.current = { name: initialName, token: initialToken, color: initialColor };
      setDraftName(initialName);
      setDraftToken(initialToken);
      if (initialColor) setDraftColor(initialColor);
      setNetStatus('connecting');
      setNetMessage(`রুম ${code}-এ সংযোগ হচ্ছে...`);
    } else {
      profileRef.current = { name: 'কোটিপতি বস', token: 'sports', color: PLAYER_PALETTE[0] };
      setDraftName('কোটিপতি বস');
      setDraftToken('sports');
      setDraftColor(PLAYER_PALETTE[0]);
      setNetStatus('connecting');
      setNetMessage('অনলাইন রুম চালু হচ্ছে...');
    }

    // Same-browser tab fallback channel (silent backup when WebRTC DataChannel is not yet open)
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel(`bn_mono_bc_${code}`);
        bcRef.current = bc;
        bc.onmessage = (ev) => {
          const data = ev.data;
          if (!data || typeof data !== 'object') return;
          if (host) {
            if (data.__fromHost) return;
            handlePeerDataRef.current(data);
          } else {
            if (!data.__fromHost) return;
            if (hostConnRef.current && hostConnRef.current.open) return;
            handlePeerDataRef.current(data);
          }
        };
      }
    } catch {}

    let hostRelayTimer: NodeJS.Timeout | null = null;
    let guestRelayTimer: NodeJS.Timeout | null = null;
    const relayAbortController = new AbortController();
    let hostPollBusy = false;
    let guestPollBusy = false;
    let lastGuestRelayJoin = 0;
    let lastGuestRelayPoll = 0;
    let hostTick = 0;

    let handleWakeSync: (() => void) | null = null;

    if (host) {
      const initVer = Math.max(Date.now(), syncVerRef.current + 1);
      syncVerRef.current = initVer;
      postRoomRelay({
        room: code,
        kind: 'HOST_SYNC',
        version: initVer,
        state: stateRef.current,
        logs: logsRef.current.slice(0, 25),
      });
      hostRelayTimer = setInterval(async () => {
        if (unmounted || hostPollBusy) return;
        hostPollBusy = true;
        hostTick++;
        try {
          if (hostTick % 3 === 0 && Date.now() - lastRelayPushAtRef.current >= 2400) {
            postRoomRelay({
              room: code,
              kind: 'HOST_SYNC',
              version: syncVerRef.current || Date.now(),
              state: stateRef.current,
              logs: logsRef.current.slice(0, 25),
            });
          }
          const res = await fetch(`/api/room?room=${encodeURIComponent(code)}&role=host`, {
            cache: 'no-store',
            signal: relayAbortController.signal,
          });
          if (!unmounted && res.ok) {
            const data = await res.json();
            if (Array.isArray(data?.inbox)) {
              for (const item of data.inbox) {
                if (item?.msg) handlePeerDataRef.current(item.msg);
              }
            }
          }
        } catch {}
        hostPollBusy = false;
      }, 900);
    } else {
      relaySeqRef.current = 0;
      syncVerRef.current = 0;
      const sendRelayJoin = () => {
        const prof = profileRef.current;
        const mid = `rjoin-${myId}-${Date.now().toString(36)}`;
        lastGuestRelayJoin = Date.now();
        postRoomRelay({
          room: code,
          kind: 'GUEST_MSG',
          mid,
          msg: {
            type: 'JOIN',
            mid,
            id: myId,
            name: prof.name.trim() || 'বন্ধু খেলোয়াড়',
            token: prof.token || 'car',
            color: prof.color,
          },
        });
      };
      sendRelayJoin();

      const pollGuestRelay = async (force = false) => {
        if (unmounted || guestPollBusy) return;
        const hasOpenP2P = Boolean(
          hostConnRef.current && hostConnRef.current.open && guestSyncedRef.current
        );
        const nowTs = Date.now();
        if (!force && hasOpenP2P && nowTs - lastGuestRelayPoll < 2400) return;

        guestPollBusy = true;
        lastGuestRelayPoll = nowTs;
        try {
          if (!guestSyncedRef.current && nowTs - lastGuestRelayJoin > 1800) {
            sendRelayJoin();
          }
          const res = await fetch(
            `/api/room?room=${encodeURIComponent(code)}&role=guest&after=${relaySeqRef.current}&ver=${syncVerRef.current}`,
            { cache: 'no-store', signal: relayAbortController.signal }
          );
          if (!unmounted && res.ok) {
            const data = await res.json();
            if (Array.isArray(data?.events)) {
              for (const ev of data.events) {
                if (ev?.msg && (!ev.seq || ev.seq > relaySeqRef.current)) {
                  handlePeerDataRef.current(ev.msg);
                }
              }
            }
            if (data?.found && data?.state) {
              const playersArr: Player[] = Array.isArray(data.state.players)
                ? data.state.players
                : [];
              const meInRoom = playersArr.some((p) => p.id === myId);
              if (guestSyncedRef.current || meInRoom) {
                handlePeerDataRef.current({
                  type: 'STATE_SYNC',
                  state: data.state,
                  logs: data.logs,
                  syncVer: typeof data.version === 'number' ? data.version : undefined,
                });
                if (typeof data.seq === 'number') {
                  relaySeqRef.current = data.seq;
                }
              } else if (data.state.started) {
                setNetStatus('error');
                setNetMessage('এই রুমে খেলা ইতিমধ্যে শুরু হয়ে গেছে! নতুন রুমে যোগ দিন।');
              }
            }
          }
        } catch {}
        guestPollBusy = false;
      };

      guestRelayTimer = setInterval(() => {
        pollGuestRelay(false);
      }, 850);

      handleWakeSync = () => {
        if (document.visibilityState === 'visible') {
          pollGuestRelay(true);
          if (peerRef.current && peerRef.current.disconnected && !peerRef.current.destroyed) {
            try {
              peerRef.current.reconnect();
            } catch {}
          }
        }
      };
      document.addEventListener('visibilitychange', handleWakeSync);
      window.addEventListener('focus', handleWakeSync);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const closeConnSilently = (c: any) => {
      if (!c) return;
      try {
        c.__bnClosedByUs = true;
        c.close?.();
      } catch {}
    };

    const cleanupPeerOnly = () => {
      if (hostRetryTimer) clearTimeout(hostRetryTimer);
      if (guestConnectTimer) clearTimeout(guestConnectTimer);
      if (guestOpenTimeout) clearTimeout(guestOpenTimeout);
      if (joinAckTimer) clearInterval(joinAckTimer);
      hostRetryTimer = null;
      guestConnectTimer = null;
      guestOpenTimeout = null;
      joinAckTimer = null;
      closeConnSilently(hostConnRef.current);
      hostConnRef.current = null;
      guestConnsRef.current.forEach((c) => closeConnSilently(c));
      guestConnsRef.current = [];
      try {
        peerRef.current?.destroy?.();
      } catch {}
      peerRef.current = null;
    };

    const handleBeforeUnload = () => {
      cleanupPeerOnly();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);

    const iceServers: RTCIceServer[] = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:stun.stunprotocol.org:3478' },
    ];
    if (process.env.NEXT_PUBLIC_TURN_URLS) {
      iceServers.push({
        urls: process.env.NEXT_PUBLIC_TURN_URLS.split(',').map((u) => u.trim()).filter(Boolean),
        username: process.env.NEXT_PUBLIC_TURN_USERNAME || undefined,
        credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL || undefined,
      });
    }

    const ICE_CONFIG = {
      iceServers,
      sdpSemantics: 'unified-plan' as const,
    };

    // Realtime Cloud MQTT Relay (Ultra-low latency, instant NAT/CGNAT bypass across mobile & desktop)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let mqttClient: any = null;
    let guestMqttJoinTimer: NodeJS.Timeout | null = null;
    const roomTopic = `bn_mono_room_${code}`;

    import('mqtt')
      .then((mqttModule) => {
        if (unmounted) return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const connect = mqttModule.connect || (mqttModule as any).default?.connect;
        if (!connect) return;

        const client = connect('wss://broker.emqx.io:8084/mqtt', {
          keepalive: 30,
          reconnectPeriod: 2500,
          connectTimeout: 7000,
          clientId: `bn_mono_${myId}_${Math.random().toString(36).slice(2, 7)}`,
          clean: true,
        });
        mqttClient = client;
        mqttClientRef.current = client;

        client.on('connect', () => {
          if (unmounted) return;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          client.subscribe(roomTopic, { qos: 0 }, (err: any) => {
            if (err || unmounted) return;
            if (host) {
              const initPayload = {
                type: 'STATE_SYNC',
                state: stateRef.current,
                logs: logsRef.current.slice(0, 25),
                syncVer: syncVerRef.current,
                senderId: myId,
                __fromHost: true,
              };
              client.publish(roomTopic, JSON.stringify(initPayload));
            } else {
              const prof = profileRef.current;
              const joinMsg = {
                type: 'JOIN',
                id: myId,
                name: prof.name.trim() || 'বন্ধু খেলোয়াড়',
                token: prof.token || 'car',
                color: prof.color,
                senderId: myId,
                __fromHost: false,
              };
              client.publish(roomTopic, JSON.stringify(joinMsg));

              if (guestMqttJoinTimer) clearInterval(guestMqttJoinTimer);
              let tries = 0;
              guestMqttJoinTimer = setInterval(() => {
                if (unmounted || guestSyncedRef.current || tries >= 8) {
                  if (guestMqttJoinTimer) clearInterval(guestMqttJoinTimer);
                  guestMqttJoinTimer = null;
                  return;
                }
                tries++;
                client.publish(roomTopic, JSON.stringify(joinMsg));
              }, 1800);
            }
          });
        });

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        client.on('message', (_top: string, rawPayload: any) => {
          if (unmounted) return;
          try {
            const parsed = JSON.parse(rawPayload.toString());
            if (!parsed || typeof parsed !== 'object') return;
            if (parsed.senderId === myId) return;
            handlePeerDataRef.current(parsed);
          } catch {}
        });
      })
      .catch(() => {});

    import('peerjs').then(({ default: Peer }) => {
      if (unmounted) return;
      let hostAttempt = 0;
      let guestAttempt = 0;
      let lastGuestReason = '';

      const startPeer = () => {
        if (unmounted) return;
        cleanupPeerOnly();

        const peerId = host
          ? `BN-MONO-${code}`
          : `BN-MONO-${code}-${myId}${guestAttempt > 0 ? '-' + guestAttempt : ''}`;

        const peer = new Peer(peerId, { debug: 0, config: ICE_CONFIG });
        peerRef.current = peer;

        const connectGuestToHost = () => {
          if (unmounted || peer.destroyed || peer.disconnected) return;
          if (hostConnRef.current && hostConnRef.current.open && guestSyncedRef.current) return;

          closeConnSilently(hostConnRef.current);
          hostConnRef.current = null;
          if (guestOpenTimeout) clearTimeout(guestOpenTimeout);
          if (joinAckTimer) clearInterval(joinAckTimer);

          if (!guestSyncedRef.current) {
            setNetStatus(guestAttempt > 0 ? 'reconnecting' : 'connecting');
            setNetMessage(
              lastGuestReason
                ? `${lastGuestReason} (${guestAttempt})`
                : guestAttempt > 0
                  ? `হোস্টের সাথে পুনরায় সংযোগ হচ্ছে (${guestAttempt})...`
                  : `রুম ${code}-এর হোস্টের সাথে সংযোগ হচ্ছে...`
            );
          }

          // Use default chunked BinaryPack serialization so large GameState syncs never exceed 16KB MTU
          const hostConn = peer.connect(`BN-MONO-${code}`, {
            reliable: true,
          });
          hostConnRef.current = hostConn;

          const sendJoin = () => {
            if (!hostConn.open) return;
            const prof = profileRef.current;
            try {
              hostConn.send({
                type: 'JOIN',
                id: myId,
                name: prof.name.trim() || 'বন্ধু খেলোয়াড়',
                token: prof.token || 'car',
                color: prof.color,
              });
            } catch {}
          };

          hostConn.on('open', () => {
            if (unmounted) return;
            if (guestOpenTimeout) clearTimeout(guestOpenTimeout);
            guestAttempt = 0;
            lastGuestReason = '';
            sendJoin();
            if (!guestSyncedRef.current) {
              setNetStatus('connected');
              setNetMessage('হোস্টের সাথে সংযুক্ত! রুম ডেটা আসছে...');
            }

            if (joinAckTimer) clearInterval(joinAckTimer);
            let ticks = 0;
            joinAckTimer = setInterval(() => {
              if (unmounted || guestSyncedRef.current || !hostConn.open || ticks >= 5) {
                if (joinAckTimer) clearInterval(joinAckTimer);
                joinAckTimer = null;
                return;
              }
              ticks++;
              sendJoin();
            }, 1400);
          });

          hostConn.on('data', (d) => handlePeerDataRef.current(d, hostConn));

          hostConn.on('close', () => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            if (unmounted || (hostConn as any).__bnClosedByUs) return;
            if (joinAckTimer) clearInterval(joinAckTimer);
            hostConnRef.current = null;
            if (guestAttempt < 8) {
              guestAttempt++;
              if (!guestSyncedRef.current) {
                setNetStatus('reconnecting');
                setNetMessage('হোস্টের সংযোগ বিচ্ছিন্ন — আবার চেষ্টা করা হচ্ছে...');
              }
              if (guestConnectTimer) clearTimeout(guestConnectTimer);
              guestConnectTimer = setTimeout(connectGuestToHost, 2000);
            } else if (!guestSyncedRef.current) {
              setNetStatus('error');
              setNetMessage('হোস্টের সাথে সংযোগ করা যায়নি। পুনরায় চেষ্টা করুন।');
            }
          });

          hostConn.on('error', () => {
            if (unmounted) return;
            if (guestOpenTimeout) clearTimeout(guestOpenTimeout);
            if (!guestSyncedRef.current && guestAttempt < 8) {
              guestAttempt++;
              if (guestConnectTimer) clearTimeout(guestConnectTimer);
              guestConnectTimer = setTimeout(connectGuestToHost, 2500);
            } else if (!guestSyncedRef.current) {
              setNetStatus('error');
              setNetMessage('হোস্টকে পাওয়া যাচ্ছে না। লিংক বা রুম কোড যাচাই করুন।');
            }
          });

          guestOpenTimeout = setTimeout(() => {
            if (unmounted || hostConn.open || guestSyncedRef.current) return;
            try {
              const prof = profileRef.current;
              bcRef.current?.postMessage({
                type: 'JOIN',
                id: myId,
                name: prof.name.trim() || 'বন্ধু খেলোয়াড়',
                token: prof.token || 'car',
                __fromHost: false,
              });
            } catch {}
            if (guestAttempt < 6) {
              guestAttempt++;
              connectGuestToHost();
            } else if (!guestSyncedRef.current) {
              setNetStatus('error');
              setNetMessage(`রুম ${code}-এর হোস্টকে পাওয়া যাচ্ছে না (হোস্ট ট্যাব খোলা আছে তো?)।`);
            }
          }, 12000);
        };

        peer.on('open', () => {
          if (unmounted) return;
          if (host) {
            hostAttempt = 0;
            setNetStatus('connected');
            setNetMessage(`রুম ${code} অনলাইন • বন্ধুরা যোগ দিতে পারবে`);
          } else {
            try {
              const prof = profileRef.current;
              bcRef.current?.postMessage({
                type: 'JOIN',
                id: myId,
                name: prof.name.trim() || 'বন্ধু খেলোয়াড়',
                token: prof.token || 'car',
                __fromHost: false,
              });
            } catch {}
            connectGuestToHost();
          }
        });

        peer.on('connection', (conn) => {
          if (!host) {
            closeConnSilently(conn);
            return;
          }
          // Replace any older connection object from the same remote peer ID (preserve handshaking siblings)
          guestConnsRef.current = guestConnsRef.current.filter(
            (c) => c && c.peer !== conn.peer
          );
          guestConnsRef.current.push(conn);
          conn.on('open', () => {
            try {
              conn.send({
                type: 'STATE_SYNC',
                state: stateRef.current,
                logs: logsRef.current.slice(0, 25),
                syncVer: syncVerRef.current,
              });
            } catch {}
          });
          conn.on('data', (d) => handlePeerDataRef.current(d, conn));
          conn.on('close', () => {
            guestConnsRef.current = guestConnsRef.current.filter((c) => c !== conn);
          });
          conn.on('error', () => {
            guestConnsRef.current = guestConnsRef.current.filter((c) => c !== conn);
          });
        });

        peer.on('disconnected', () => {
          if (unmounted || peer.destroyed) return;
          if (!guestSyncedRef.current) {
            setNetStatus('reconnecting');
            setNetMessage('সার্ভারের সাথে পুনরায় সংযোগ হচ্ছে...');
          }
          try {
            peer.reconnect();
          } catch {}
        });

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        peer.on('error', (err: any) => {
          if (unmounted) return;
          const errType = err?.type || '';
          if (host && errType === 'unavailable-id' && hostAttempt < 8) {
            hostAttempt++;
            setNetStatus('reconnecting');
            setNetMessage(`আগের রুম সেশন বন্ধ হচ্ছে (${hostAttempt})...`);
            if (hostRetryTimer) clearTimeout(hostRetryTimer);
            hostRetryTimer = setTimeout(startPeer, 1500);
          } else if (!host && errType === 'peer-unavailable') {
            if (guestSyncedRef.current) return;
            lastGuestReason = `রুম ${code}-এর হোস্টকে এখনো পাওয়া যাচ্ছে না`;
            if (guestAttempt < 10) {
              guestAttempt++;
              setNetStatus('reconnecting');
              setNetMessage(`${lastGuestReason} (${guestAttempt})...`);
              if (guestConnectTimer) clearTimeout(guestConnectTimer);
              guestConnectTimer = setTimeout(connectGuestToHost, 2200);
            } else {
              setNetStatus('error');
              setNetMessage(`রুম ${code} এখন অফলাইন বা হোস্ট রুম ছেড়েছেন।`);
            }
          } else if (!host && errType === 'unavailable-id' && guestAttempt < 6) {
            guestAttempt++;
            if (hostRetryTimer) clearTimeout(hostRetryTimer);
            hostRetryTimer = setTimeout(startPeer, 900);
          } else if (errType === 'network' || errType === 'server-error' || errType === 'socket-error') {
            if (!guestSyncedRef.current) {
              setNetStatus('reconnecting');
              setNetMessage('নেটওয়ার্ক সংযোগ বিচ্ছিন্ন — আবার চেষ্টা হচ্ছে...');
            }
            if (hostRetryTimer) clearTimeout(hostRetryTimer);
            hostRetryTimer = setTimeout(startPeer, 2500);
          }
        });
      };

      startPeer();
    });

    return () => {
      unmounted = true;
      relayAbortController.abort();
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
      if (handleWakeSync) {
        document.removeEventListener('visibilitychange', handleWakeSync);
        window.removeEventListener('focus', handleWakeSync);
      }
      if (hostRelayTimer) clearInterval(hostRelayTimer);
      if (guestRelayTimer) clearInterval(guestRelayTimer);
      if (guestMqttJoinTimer) clearInterval(guestMqttJoinTimer);
      try {
        mqttClient?.end?.(true);
      } catch {}
      mqttClientRef.current = null;
      if (auctionTimerRef.current) clearInterval(auctionTimerRef.current);
      if (memeTimerRef.current) clearTimeout(memeTimerRef.current);
      cleanupPeerOnly();
      try {
        bcRef.current?.close();
      } catch {}
      bcRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reconnectSeed]);

  // Lobby Handlers
  const handleUpdateProfile = (name: string, token: PlayerTokenType, color?: string) => {
    const nextColor = color || draftColor;
    setDraftName(name);
    setDraftToken(token);
    if (color) setDraftColor(color);
    profileRef.current = { name, token, color: nextColor };
    try {
      sessionStorage.setItem(
        `bn_mono_profile_${roomCode}`,
        JSON.stringify({ name, token, color: nextColor })
      );
    } catch {}

    const next = {
      ...state,
      players: state.players.map((p) =>
        p.id === localPlayerId ? { ...p, name, token, color: color || p.color } : p
      ),
    };
    if (isHost) {
      syncAuthoritativeState(next);
    } else {
      setState(next);
      broadcastToPeers({
        type: 'ACTION',
        action: {
          type: 'UPDATE_PROFILE',
          id: localPlayerId,
          name: name.trim() || 'বন্ধু খেলোয়াড়',
          token,
          color,
        },
      });
    }
  };

  const handleJoinRoomCode = (rawInput: string) => {
    let targetCode = rawInput.trim();
    if (!targetCode) return;
    try {
      if (targetCode.includes('http') || targetCode.includes('/') || targetCode.includes('?')) {
        const parsed = new URL(
          targetCode.startsWith('http')
            ? targetCode
            : `https://dummy.local/${targetCode.replace(/^\/+/, '')}`
        );
        const r =
          parsed.searchParams.get('room') ||
          parsed.searchParams.get('rc') ||
          parsed.searchParams.get('code') ||
          parsed.searchParams.get('r') ||
          parsed.searchParams.get('roomId');
        if (r) {
          targetCode = r.trim();
        } else {
          const pathPart = parsed.pathname.replace(/^\/+/, '').split('/')[0];
          if (pathPart && pathPart.length >= 3) {
            targetCode = pathPart;
          }
        }
      }
    } catch {}
    targetCode = targetCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (!targetCode) return;
    try {
      const u = new URL(window.location.origin + window.location.pathname);
      u.searchParams.set('room', targetCode);
      window.location.href = u.toString();
    } catch {
      window.location.search = `?room=${targetCode}`;
    }
  };

  const handleCreateNewRoom = () => {
    try {
      const u = new URL(window.location.origin + window.location.pathname);
      u.searchParams.delete('room');
      u.searchParams.delete('rc');
      u.searchParams.delete('code');
      window.location.href = u.toString();
    } catch {
      window.location.href = window.location.pathname;
    }
  };

  const handleAddBot = () => {
    if (!isHost || state.players.length >= 6) return;
    const usedNames = new Set(state.players.map((p) => p.name));
    const usedColors = new Set(state.players.map((p) => p.color.toLowerCase()));
    const usedTokens = new Set(state.players.map((p) => p.token));

    const botName =
      BOT_NAMES.find((n) => !usedNames.has(n)) || `বট-${state.players.length + 1}`;
    const botColor =
      PLAYER_PALETTE.find((c) => !usedColors.has(c.toLowerCase())) ||
      PLAYER_PALETTE[state.players.length % PLAYER_PALETTE.length];
    const botToken =
      TOKEN_LIST.find((t) => !usedTokens.has(t.id))?.id ||
      (TOKEN_LIST[state.players.length % TOKEN_LIST.length].id as PlayerTokenType);

    const newBot: Player = {
      id: 'bot-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      name: botName,
      color: botColor,
      token: botToken,
      money: state.rules.startingCash,
      position: 0,
      isBot: true,
      inJail: false,
      jailTurns: 0,
      jailCards: 0,
      bankrupt: false,
    };
    syncAuthoritativeState({ ...state, players: [...state.players, newBot] });
  };

  const handleRemovePlayer = (playerId: string) => {
    if (!isHost || state.players.length <= 1 || playerId === localPlayerId) return;
    const filtered = state.players.filter((p) => p.id !== playerId);
    if (filtered.length === state.players.length) return;
    syncAuthoritativeState({
      ...state,
      players: filtered,
      turnIndex: Math.min(state.turnIndex, filtered.length - 1),
    });
  };

  const handleUpdateRules = (updatedRules: Partial<HouseRules>) => {
    if (!isHost) return;
    syncAuthoritativeState({
      ...state,
      rules: { ...state.rules, ...updatedRules },
      players: state.players.map((p) => ({
        ...p,
        money: updatedRules.startingCash || p.money,
      })),
    });
  };

  const handleStartGame = () => {
    if (!isHost || state.players.length < 2) return;
    const next: GameState = {
      ...state,
      started: true,
      players: state.players.map((p, idx) => ({
        ...p,
        name: p.name.trim() || (idx === 0 ? 'কোটিপতি বস' : 'বন্ধু খেলোয়াড়'),
        money: state.rules.startingCash,
      })),
    };
    syncAuthoritativeState(next);
    soundEngine.playViral('start');
    addLog(lang === 'en' ? '🎲 Game started! Click on any board property to inspect deeds.' : '🎲 খেলা শুরু! বোর্ডের যেকোনো ঘরে ক্লিক করে জমির দলিল দেখতে পারবেন।');
  };

  const copyRoomInviteLink = async () => {
    let link = `Room Code: ${roomCode}`;
    try {
      if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
        const u = new URL(window.location.origin + window.location.pathname);
        u.searchParams.set('room', roomCode);
        link = u.toString();
      }
    } catch {}

    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(link);
        copied = true;
      }
    } catch {}

    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = link;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {}
    }

    if (copied) {
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 2200);
      addLog(lang === 'en' ? '🔗 Room invite link copied to clipboard!' : '🔗 রুম আমন্ত্রণ লিংক ক্লিপবোর্ডে কপি হয়েছে!');
    } else {
      addLog(`${lang === 'en' ? '🔗 Room Code' : '🔗 রুম কোড'}: ${roomCode}`);
    }

    if (navigator.share) {
      try {
        await navigator.share({
          title: lang === 'en' ? 'Bangla Monopoly 3D' : 'বাংলা মনোপলি ৩ডি',
          text: lang === 'en' ? `Join my Bangla Monopoly room (${roomCode})!` : `আমার বাংলা মনোপলি রুমে যোগ দিন (${roomCode})!`,
          url: link,
        });
      } catch {}
    }
  };

  const sendChatText = (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;
    const me = stateRef.current.players.find((p) => p.id === localPlayerIdRef.current);
    const sender = me ? me.name : 'খেলোয়াড়';
    pushChatMessage(localPlayerIdRef.current, sender, text);
    broadcastToPeers({ type: 'CHAT', senderId: localPlayerIdRef.current, sender, text });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sendChatText(chatInput);
    setChatInput('');
  };

  const handleRestartGame = () => {
    if (!isHostRef.current) {
      window.location.href = window.location.pathname;
      return;
    }
    if (auctionTimerRef.current) clearInterval(auctionTimerRef.current);
    setActiveCard(null);
    setIncomingTrade(null);
    setIsPropsModalOpen(false);
    setIsTradeModalOpen(false);
    setInspectedTileId(null);
    setAnimLock(false);

    const cur = stateRef.current;
    const resetState: GameState = {
      ...cur,
      started: false,
      turnNumber: 1,
      turnIndex: 0,
      turnPhase: 'ROLL',
      dice: [1, 1],
      doublesStreak: 0,
      freeParkingPot: 0,
      propertyOwners: {},
      houses: {},
      mortgaged: {},
      auction: null,
      pendingTrade: null,
      players: cur.players.map((p) => ({
        ...p,
        money: cur.rules.startingCash,
        position: 0,
        inJail: false,
        jailTurns: 0,
        jailCards: 0,
        bankrupt: false,
      })),
    };
    syncAuthoritativeState(resetState);
    addLog('🔄 নতুন ম্যাচ শুরু করার জন্য লবিতে ফিরে আসা হয়েছে!');
  };

  // Turn Actions Triggered by Local Player
  const onRollClicked = () => {
    if (isAnimatingRef.current) return;
    if (isHost) executeRollDice();
    else broadcastToPeers({ type: 'ACTION', action: { type: 'ROLL', playerId: localPlayerId } });
  };

  const onBuyClicked = () => {
    if (isHost) executeBuyProperty();
    else broadcastToPeers({ type: 'ACTION', action: { type: 'BUY', playerId: localPlayerId } });
  };

  const onPassClicked = () => {
    if (isHost) executePassOrAuction();
    else broadcastToPeers({ type: 'ACTION', action: { type: 'PASS', playerId: localPlayerId } });
  };

  const onEndTurnClicked = () => {
    if (isHost) executeEndTurn();
    else broadcastToPeers({ type: 'ACTION', action: { type: 'END_TURN', playerId: localPlayerId } });
  };

  const onBankruptClicked = () => {
    if (isHost) executeBankruptcy(localPlayerId);
    else broadcastToPeers({ type: 'ACTION', action: { type: 'BANKRUPT', playerId: localPlayerId } });
  };

  const setAndApplyCameraPreset = (preset: CameraPresetType) => {
    setCameraPreset(preset);
    canvasRef.current?.setCameraPreset(preset);
  };

  const curPlayer = state.players[state.turnIndex];
  const localPlayer = state.players.find((p) => p.id === localPlayerId);
  const myPropCount = Object.values(state.propertyOwners).filter(
    (oid) => oid === localPlayerId
  ).length;
  const isMyTurn = curPlayer && curPlayer.id === localPlayerId && !curPlayer.isBot;
  const curTile = curPlayer ? BOARD_TILES[curPlayer.position] : null;
  const alivePlayers = state.players.filter((p) => !p.bankrupt);
  const winnerPlayer = state.started && alivePlayers.length === 1 ? alivePlayers[0] : null;
  const activeSpeakers = state.players.filter((p) => Boolean(playerBubbles[p.id]));

  const renderCameraMenu = (align: 'left' | 'right') => (
    <div ref={cameraMenuRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setIsCameraMenuOpen((v) => !v);
          setIsOptionsMenuOpen(false);
        }}
        title={lang === 'en' ? 'Change camera view' : 'ক্যামেরা ভিউ পরিবর্তন করুন'}
        className={`rounded-xl px-2.5 py-1 text-[10px] sm:text-[11px] font-black flex items-center gap-1.5 whitespace-nowrap ${
          isCameraMenuOpen
            ? 'tactile-gold text-[#051c0c]'
            : 'tactile-emerald text-emerald-50'
        }`}
      >
        <span>
          {cameraPreset === 'top' ? '🛰️' : cameraPreset === 'follow' ? '🎯' : '🎥'}
        </span>
        <span className={align === 'left' ? 'inline' : 'hidden sm:inline'}>
          {cameraPreset === 'top'
            ? (lang === 'en' ? 'Top' : 'উপর')
            : cameraPreset === 'follow'
            ? (lang === 'en' ? 'Follow' : 'ফলো')
            : (lang === 'en' ? 'Classic' : 'ক্লাসিক')}
        </span>
        <span className="text-[9px]">▾</span>
      </button>

      {isCameraMenuOpen && (
        <div
          className={`absolute top-full mt-1.5 z-40 w-40 retro-panel-dark p-1.5 flex flex-col gap-1 shadow-[4px_4px_0_#000] animate-pop ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          <div className="text-[10px] font-black text-[#fde047] px-1 border-b border-[#2b6b3e]/50 pb-0.5">
            {lang === 'en' ? '📷 Camera View' : '📷 ক্যামেরা ভিউ'}
          </div>
          <button
            type="button"
            onClick={() => {
              setAndApplyCameraPreset('classic');
              setIsCameraMenuOpen(false);
            }}
            className={`retro-btn px-2 py-1 text-left text-[11px] font-bold ${
              cameraPreset === 'classic'
                ? 'bg-[#16a34a] text-white'
                : 'bg-[#173a22] hover:bg-[#235232] text-emerald-100'
            }`}
          >
            {lang === 'en' ? '🎥 Classic 3D' : '🎥 ক্লাসিক বোর্ড'}
          </button>
          <button
            type="button"
            onClick={() => {
              setAndApplyCameraPreset('top');
              setIsCameraMenuOpen(false);
            }}
            className={`retro-btn px-2 py-1 text-left text-[11px] font-bold ${
              cameraPreset === 'top'
                ? 'bg-[#16a34a] text-white'
                : 'bg-[#173a22] hover:bg-[#235232] text-emerald-100'
            }`}
          >
            {lang === 'en' ? '🛰️ Top-Down' : '🛰️ উপর থেকে'}
          </button>
          <button
            type="button"
            onClick={() => {
              setAndApplyCameraPreset(cameraPreset === 'follow' ? 'classic' : 'follow');
              setIsCameraMenuOpen(false);
            }}
            className={`retro-btn px-2 py-1 text-left text-[11px] font-bold ${
              cameraPreset === 'follow'
                ? 'bg-[#d97706] text-[#fde047]'
                : 'bg-[#173a22] hover:bg-[#235232] text-emerald-100'
            }`}
          >
            {lang === 'en' ? '🎯 Token Follow' : '🎯 গুটি ফলো'} {cameraPreset === 'follow' ? '(ON)' : ''}
          </button>
        </div>
      )}
    </div>
  );

  const renderOptionsMenu = (align: 'left' | 'right') => (
    <div ref={optionsMenuRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setIsOptionsMenuOpen((v) => !v);
          setIsCameraMenuOpen(false);
        }}
        title={lang === 'en' ? 'Room, audio & game options' : 'রুম, শব্দ ও খেলার অপশন'}
        className={`rounded-xl px-2.5 py-1 text-[10px] sm:text-[11px] font-black flex items-center gap-1.5 whitespace-nowrap ${
          isOptionsMenuOpen
            ? 'tactile-gold text-[#051c0c]'
            : 'tactile-purple text-white'
        }`}
      >
        <span>⚙️</span>
        <span className={align === 'left' ? 'inline' : 'hidden sm:inline'}>
          {lang === 'en' ? 'Options' : 'অপশন'}
        </span>
      </button>

      {isOptionsMenuOpen && (
        <div
          className={`absolute top-full mt-1.5 z-40 w-60 sm:w-64 max-w-[90vw] retro-panel-dark p-2.5 flex flex-col gap-2 shadow-[5px_5px_0_#000] animate-pop text-xs ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#2b6b3e]/60 pb-1.5">
            <span className="font-black text-[#fde047]">
              {lang === 'en' ? '⚙️ Game Options' : '⚙️ খেলার অপশন'}
            </span>
            <span className="retro-lcd px-1.5 py-0.5 text-[10px] font-mono font-bold">
              {lang === 'en' ? `Room: ${roomCode}` : `রুম: ${roomCode}`}
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggleLang}
            className="retro-btn bg-[#0d3d1f] hover:bg-[#15542c] text-amber-300 font-bold px-2.5 py-1.5 text-xs text-left flex items-center justify-between border border-emerald-400/30"
          >
            <span>🌐 {lang === 'en' ? 'Language: English' : 'ভাষা: বাংলা'}</span>
            <span className="text-[10px] text-white bg-black/40 px-1.5 py-0.5 rounded">
              {lang === 'en' ? 'বাংলায় রূপান্তর' : 'Switch to EN'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              copyRoomInviteLink();
              setIsOptionsMenuOpen(false);
            }}
            className="retro-btn bg-[#facc15] hover:bg-[#fde047] text-[#051c0c] font-black px-2.5 py-1.5 text-xs text-left flex items-center justify-between"
          >
            <span>{lang === 'en' ? '🔗 Copy Friends Invite Link' : '🔗 বন্ধুদের আমন্ত্রণ লিংক কপি'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const n = !soundEnabled;
              setSoundEnabled(n);
              soundEngine.setEnabled(n);
            }}
            className="retro-btn bg-[#173a22] hover:bg-[#235232] text-emerald-100 font-bold px-2.5 py-1.5 text-xs text-left flex items-center justify-between"
          >
            <span>
              {lang === 'en'
                ? (soundEnabled ? '🔊 Sound: ON' : '🔇 Sound: OFF')
                : (soundEnabled ? '🔊 সাউন্ড চালু আছে' : '🔇 সাউন্ড বন্ধ আছে')}
            </span>
            <span className="text-[10px] text-[#fde047]">{lang === 'en' ? 'Toggle' : 'বদলান'}</span>
          </button>

          {!localPlayer?.bankrupt && (
            <button
              type="button"
              onClick={() => {
                setIsOptionsMenuOpen(false);
                setIsBankruptModalOpen(true);
              }}
              className="retro-btn bg-gradient-to-r from-[#991b1b] to-[#7f1d1d] hover:from-[#b91c1c] hover:to-[#991b1b] text-[#fde047] font-black px-2.5 py-1.5 text-xs text-left flex items-center justify-between border border-rose-400/30 shadow-md"
            >
              <span>{lang === 'en' ? '🏳️ Declare Bankruptcy (Surrender)' : '🏳️ দেউলিয়া ঘোষণা (ম্যাচ শেষ)'}</span>
              <span className="text-[10px] text-white/90 bg-black/40 px-1.5 py-0.5 rounded font-mono">
                {lang === 'en' ? 'Forfeit' : 'বিদায়'}
              </span>
            </button>
          )}

          <div className="retro-inset p-2 space-y-1 text-[10px] text-emerald-100">
            <div className="font-black text-[#fde047]">
              {lang === 'en' ? '📜 Active Rules:' : '📜 চালু থাকা নিয়ম:'}
            </div>
            <div className="flex flex-wrap gap-1">
              <span className="bg-[#14532d] px-1.5 py-0.5 border border-black">
                {lang === 'en' ? `Start ৳${state.rules.startingCash}` : `শুরু ৳${state.rules.startingCash}`}
              </span>
              {state.rules.doubleRent && (
                <span className="bg-[#14532d] px-1.5 py-0.5 border border-black">
                  {lang === 'en' ? 'Double Rent' : 'ডাবল ভাড়া'}
                </span>
              )}
              {state.rules.freeParking && (
                <span className="bg-[#14532d] px-1.5 py-0.5 border border-black">
                  {lang === 'en' ? 'Jackpot Pot' : 'বিশ্রামাগার পট'}
                </span>
              )}
              {state.rules.auctions && (
                <span className="bg-[#14532d] px-1.5 py-0.5 border border-black">
                  {lang === 'en' ? 'Live Auction' : 'লাইভ নিলাম'}
                </span>
              )}
            </div>
            <div className="text-emerald-300/85 pt-0.5">
              {lang === 'en'
                ? '💡 Click any board space to view title deed.'
                : '💡 বোর্ডের যেকোনো ঘরে ক্লিক করলে জমির দলিল দেখা যাবে।'}
            </div>
          </div>

          {isHost && (
            <button
              type="button"
              onClick={() => {
                setIsOptionsMenuOpen(false);
                handleRestartGame();
              }}
              className="retro-btn bg-[#991b1b] hover:bg-[#b91c1c] text-white font-black px-2.5 py-1.5 text-xs"
            >
              {lang === 'en' ? '🔄 Return to Lobby / New Game' : '🔄 লবিতে ফিরুন / নতুন খেলা'}
            </button>
          )}
        </div>
      )}
    </div>
  );

  const renderTurnActions = (stacked: boolean, hideRollButton: boolean = false) => {
    if (!isMyTurn) {
      return (
        <div
          className={`retro-inset px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 truncate text-center ${
            stacked ? 'w-full' : 'max-w-[165px]'
          }`}
        >
          ⏳ {curPlayer?.name}...
        </div>
      );
    }

    const wCls = stacked ? 'w-full' : '';

    return (
      <>
        {state.turnPhase === 'ROLL' && (
          curPlayer.money < 0 ? (
            <button
              onClick={onBankruptClicked}
              className={`retro-btn bg-[#991b1b] hover:bg-[#b91c1c] text-[#fde047] font-black px-3 py-1.5 text-xs ${wCls}`}
            >
              {lang === 'en' ? '🏳️ Declare Bankrupt' : '🏳️ দেউলিয়া ঘোষণা'}
            </button>
          ) : (
            <div className={stacked ? 'flex items-center gap-1.5 w-full' : 'flex items-center gap-1'}>
              {hideRollButton ? (
                <div className="flex-1 bg-[#1b0c06]/85 border border-amber-400/25 rounded-xl px-2.5 py-2 text-[11px] font-black text-amber-300 text-center shadow-inner">
                  {isAnimating
                    ? (lang === 'en' ? '🎲 Rolling...' : '🎲 ছক্কা ঘুরছে...')
                    : (lang === 'en' ? '👇 Roll Dice below' : '👇 নিচে ছক্কা চালুন')}
                </div>
              ) : (
                <button
                  onClick={onRollClicked}
                  disabled={isAnimating}
                  className={`tactile-crimson disabled:opacity-50 text-[#fde047] font-black px-3 sm:px-4 py-2 text-xs sm:text-sm font-vintage rounded-xl ${
                    stacked ? 'flex-1' : ''
                  }`}
                >
                  {lang === 'en' ? '🎲 Roll Dice' : '🎲 ছক্কা চালুন'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsBankruptModalOpen(true)}
                title={lang === 'en' ? 'Declare Bankruptcy & Surrender' : 'দেউলিয়া ঘোষণা করে ম্যাচ শেষ করুন'}
                className="tactile-maroon text-rose-100 font-bold px-2.5 py-2 text-xs rounded-xl flex items-center justify-center flex-shrink-0"
              >
                <span>🏳️</span>
              </button>
            </div>
          )
        )}

        {state.turnPhase === 'ROLL' && !isAnimating && curPlayer?.inJail && (
          <div className={stacked ? 'grid grid-cols-2 gap-1 w-full' : 'flex items-center gap-1'}>
            {curPlayer.money >= 50 && (
              <button
                onClick={handleJailPay}
                className="retro-btn bg-[#d97706] hover:bg-[#f59e0b] text-white font-black px-2 py-1.5 text-[11px]"
              >
                {lang === 'en' ? '🔓 Bail (৳50)' : '🔓 জামিন (৳50)'}
              </button>
            )}
            {curPlayer.jailCards > 0 && (
              <button
                onClick={handleJailUseCard}
                className="retro-btn bg-[#4338ca] hover:bg-[#4f46e5] text-white font-black px-2 py-1.5 text-[11px]"
              >
                {lang === 'en' ? '🎫 Jail Card' : '🎫 জেল কার্ড'}
              </button>
            )}
          </div>
        )}

        {state.turnPhase === 'DECISION' && curTile && (
          <div className={stacked ? 'flex flex-col gap-1 w-full' : 'flex items-center gap-1'}>
            {curPlayer.money >= curTile.price && (
              <button
                onClick={onBuyClicked}
                className={`retro-btn ${
                  curPlayer.color.toLowerCase() === '#eab308' ? 'text-[#051c0c]' : 'text-white'
                } font-black px-2.5 py-1.5 text-xs flex items-center justify-center gap-1.5 border border-black/25 brightness-105 hover:brightness-115 shadow-lg ${wCls}`}
                style={{
                  backgroundColor: curPlayer.color,
                  boxShadow: `0 0 14px ${curPlayer.color}70`,
                }}
              >
                <span
                  className={`inline-flex items-center justify-center ${
                    curPlayer.color.toLowerCase() === '#eab308' ? 'bg-black/15' : 'bg-black/25'
                  } rounded px-1 py-0.2 text-xs`}
                >
                  {getTokenMeta(curPlayer.token).icon}
                </span>
                <span className="truncate">
                  {lang === 'en'
                    ? `Buy: ${getTileShort(curTile, lang)} (৳${curTile.price})`
                    : `কিনুন: ${curTile.short} (৳${curTile.price})`}
                </span>
              </button>
            )}
            <button
              onClick={onPassClicked}
              className={`retro-btn bg-[#facc15] hover:bg-[#fde047] text-[#041208] font-black px-2.5 py-1.5 text-xs ${wCls}`}
            >
              {state.rules.auctions
                ? (lang === 'en' ? '🔨 Auction' : '🔨 নিলাম')
                : (lang === 'en' ? '⏭️ Pass' : '⏭️ পাস')}
            </button>
          </div>
        )}

        {state.turnPhase === 'ACTION_DONE' && (
          <>
            {curPlayer.money < 0 ? (
              <button
                onClick={onBankruptClicked}
                className={`retro-btn bg-[#991b1b] hover:bg-[#b91c1c] text-[#fde047] font-black px-3 py-1.5 text-xs ${wCls}`}
              >
                {lang === 'en' ? '🏳️ Declare Bankrupt' : '🏳️ দেউলিয়া ঘোষণা'}
              </button>
            ) : (
              <div className={stacked ? 'flex items-center gap-1.5 w-full' : 'flex items-center gap-1'}>
                <button
                  onClick={onEndTurnClicked}
                  className={`tactile-jade text-white font-black px-3 sm:px-4 py-2 text-xs rounded-xl ${
                    stacked ? 'flex-1' : ''
                  }`}
                >
                  {lang === 'en' ? 'End Turn ⏭️' : 'পালা শেষ ⏭️'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsBankruptModalOpen(true)}
                  title={lang === 'en' ? 'Declare Bankruptcy & Surrender' : 'দেউলিয়া ঘোষণা করে ম্যাচ শেষ করুন'}
                  className="tactile-maroon text-rose-100 font-bold px-2.5 py-2 text-xs rounded-xl flex items-center justify-center flex-shrink-0"
                >
                  <span>🏳️</span>
                </button>
              </div>
            )}
          </>
        )}
      </>
    );
  };

  const renderChatDrawer = (sidebarMode: boolean) => {
    if (!isChatOpen) return null;
    return (
      <div
        className={`${
          sidebarMode
            ? 'fixed bottom-2 left-2 w-72 lg:w-80 h-72 z-40'
            : 'self-start w-full sm:w-96 max-h-[42dvh] sm:h-64 z-30'
        } retro-panel-dark pointer-events-auto flex flex-col animate-pop shadow-[5px_5px_0_#000]`}
      >
        <div className="retro-titlebar px-2.5 py-1 flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-1">
            <span className="text-[11px] font-black text-[#fde047]">💬 আড্ডা ও খবর</span>
            <span className="retro-lcd text-[10px] font-mono px-1.5 font-bold">
              পালা {state.turnNumber}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setChatTab('all')}
              className={`retro-btn px-1.5 py-0.5 text-[10px] font-black ${
                chatTab === 'all'
                  ? 'bg-[#facc15] text-[#051c0c]'
                  : 'bg-[#1e3a28] text-emerald-100'
              }`}
            >
              সব
            </button>
            <button
              type="button"
              onClick={() => setChatTab('chat')}
              className={`retro-btn px-1.5 py-0.5 text-[10px] font-black ${
                chatTab === 'chat'
                  ? 'bg-[#facc15] text-[#051c0c]'
                  : 'bg-[#1e3a28] text-emerald-100'
              }`}
            >
              মেসেজ ({chatMessages.length})
            </button>
            <button
              type="button"
              onClick={() => setIsChatOpen(false)}
              className="retro-btn bg-[#b91c1c] hover:bg-[#dc2626] text-white px-1.5 py-0.5 text-[10px] font-black"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="retro-inset flex-1 overflow-y-auto space-y-1.5 text-xs text-[#dcfce7] p-2 font-bengali">
          {chatTab === 'chat' ? (
            chatMessages.length === 0 ? (
              <div className="text-center text-emerald-300/70 py-6 text-[11px]">
                এখনো কোনো মেসেজ নেই। নিচে লিখুন অথবা খেলোয়াড়ের আইকনে ক্লিক করে চ্যাট করুন!
              </div>
            ) : (
              chatMessages.map((m) => {
                const tok = getTokenMeta(m.senderToken);
                return (
                  <div
                    key={m.id}
                    className="flex items-start gap-2 bg-[#0d2b17] border border-[#14532d] p-1.5"
                  >
                    <span
                      className="w-6 h-6 flex items-center justify-center border border-black text-sm flex-shrink-0"
                      style={{ backgroundColor: m.senderColor }}
                    >
                      {tok.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-[#fde047] text-[11px] truncate">
                          {m.senderName}
                        </span>
                        <span className="text-[9px] font-mono text-emerald-300/70 flex-shrink-0">
                          {m.time}
                        </span>
                      </div>
                      <div className="text-xs text-white break-words">{m.text}</div>
                    </div>
                  </div>
                );
              })
            )
          ) : (
            logs.map((log, i) => (
              <div key={i} className="leading-snug border-b border-[#14532d]/50 pb-1">
                {log}
              </div>
            ))
          )}
        </div>

        <div className="px-1.5 pt-1 bg-[#0b2313] flex gap-1 overflow-x-auto no-scrollbar border-t border-black/60">
          {[
            '💃 জমে ক্ষীর!',
            '🤣 গরিব মারার ফন্দি!',
            '😈 চিন তাপাক ডাম ডাম!',
            '🤝 চুক্তি করবা নাকি?',
            '😎 আলাদা লেভেলের চাল!',
          ].map(
            (q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendChatText(q)}
                className="retro-btn bg-[#1e3a28] hover:bg-[#2a543a] text-[#fde047] text-[10px] font-bold px-2 py-0.5 whitespace-nowrap flex-shrink-0"
              >
                {q}
              </button>
            )
          )}
        </div>

        <form
          onSubmit={handleSendChat}
          className="p-1.5 bg-[#0d2b17] flex gap-1 border-t border-black"
        >
          <input
            ref={chatInputRef}
            type="text"
            value={chatInput}
            maxLength={80}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="মেসেজ লিখুন..."
            className="flex-1 retro-inset-light px-2 py-1 text-xs font-semibold focus:outline-none font-bengali min-w-0"
          />
          <button
            type="submit"
            className="retro-btn bg-[#16a34a] hover:bg-[#22c55e] text-white font-black text-xs px-2.5 py-1 flex-shrink-0"
          >
            পাঠান
          </button>
        </form>
      </div>
    );
  };

  const maxNetWorth = Math.max(
    state.rules.startingCash,
    1000,
    ...state.players.map((pl) => {
      const propSum = Object.entries(state.propertyOwners)
        .filter(([, oid]) => oid === pl.id)
        .reduce((sum, [tid]) => sum + (BOARD_TILES[Number(tid)]?.price || 0), 0);
      return Math.max(0, pl.money + propSum);
    })
  );

  const curTileOwner =
    curTile && state.propertyOwners[curTile.id]
      ? state.players.find((pl) => pl.id === state.propertyOwners[curTile.id])
      : null;

  const renderPlayerCard = (p: Player, idx: number, sidebarCard: boolean) => {
    const isTurn = idx === state.turnIndex;
    const isMe = p.id === localPlayerId;
    const ownedTileIds = Object.entries(state.propertyOwners)
      .filter(([, oid]) => oid === p.id)
      .map(([tid]) => Number(tid));
    const propCount = ownedTileIds.length;
    const netWorth =
      p.money +
      ownedTileIds.reduce((sum, tid) => sum + (BOARD_TILES[tid]?.price || 0), 0);
    const wealthPct = Math.max(
      8,
      Math.min(100, Math.round((Math.max(0, netWorth) / maxNetWorth) * 100))
    );
    const posTile = BOARD_TILES[p.position];
    const tokenObj = getTokenMeta(p.token);
    const deltaInfo = cashDeltas[p.id];
    const bubbleInfo = playerBubbles[p.id];
    const hasIncomingFromThis = incomingTrade?.fromId === p.id;

    const localIsBankrupt = Boolean(localPlayer?.bankrupt);

    const isActiveTurn = isTurn && !p.bankrupt;

    return (
      <div
        key={p.id}
        className={`relative overflow-visible ${
          sidebarCard
            ? isActiveTurn
              ? 'px-2.5 py-2 mt-1 w-full'
              : 'px-2.5 py-1.5 w-full'
            : 'px-1.5 py-1 w-full min-w-0'
        } flex flex-col gap-1 transition-all duration-300 ${
          p.bankrupt
            ? 'lux-emerald-card opacity-45 grayscale'
            : isActiveTurn
            ? 'active-player-card z-10'
            : 'lux-emerald-card hover:border-emerald-400/40'
        }`}
      >
        {/* Active Player Animated Sweeping Gold Light Beam */}
        {isActiveTurn && (
          <div className="absolute inset-0 rounded-[13px] overflow-hidden pointer-events-none">
            <div className="w-16 h-full bg-gradient-to-r from-transparent via-amber-200/25 to-transparent active-gold-sweep" />
          </div>
        )}

        {/* Active Player Sparkling Corner Stars & Top Gold Border Turn Flow Pill (Desktop Sidebar) */}
        {isActiveTurn && sidebarCard && (
          <>
            <span
              className="pointer-events-none absolute -top-1.5 right-3 text-[11px] text-amber-200 drop-shadow-[0_0_6px_rgba(250,204,21,0.95)] sparkle-twinkle"
              aria-hidden="true"
            >
              ✦
            </span>
            <span
              className="pointer-events-none absolute -bottom-1.5 right-6 text-[9px] text-yellow-300 drop-shadow-[0_0_6px_rgba(250,204,21,0.9)] sparkle-twinkle"
              style={{ animationDelay: '0.55s' }}
              aria-hidden="true"
            >
              ✦
            </span>
            <span
              className="pointer-events-none absolute top-1/2 -left-1 text-[9px] text-amber-300 drop-shadow-[0_0_6px_rgba(250,204,21,0.9)] sparkle-twinkle"
              style={{ animationDelay: '1.05s' }}
              aria-hidden="true"
            >
              ✦
            </span>
            <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1 z-20">
              <span className="px-1.5 py-0.5 rounded-full bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 text-[#451a03] text-[8px] font-black uppercase tracking-wider border border-amber-100/90 shadow-[0_2px_8px_rgba(250,204,21,0.75)] whitespace-nowrap">
                {lang === 'en' ? `Turn ${state.turnNumber}` : `পালা ${state.turnNumber}`}
              </span>
              <span className="chevron-flow text-[10px] font-black text-amber-200 drop-shadow-[0_0_6px_rgba(250,204,21,0.9)]">
                »
              </span>
            </div>
          </>
        )}

        <div className="relative z-10 flex items-center gap-1.5 sm:gap-2 min-w-0">
          <div
            className={`relative ${
              sidebarCard ? 'w-9 h-9 text-base' : 'w-6 h-6 text-xs'
            } rounded-xl flex items-center justify-center flex-shrink-0 shadow-md ${
              isActiveTurn
                ? 'ring-2 ring-amber-300 border border-amber-100 shadow-[0_0_14px_rgba(250,204,21,0.65)]'
                : 'border border-white/25'
            }`}
            style={{ backgroundColor: p.color }}
            title={`${p.name} (${getTokenLabel(p.token, lang)})${p.inJail ? (lang === 'en' ? ' • In Jail' : ' • জেলে বন্দি') : ''}`}
          >
            <span>{tokenObj.icon}</span>
            {isActiveTurn && sidebarCard && (
              <span className="playing-now-pill absolute -bottom-1.5 -left-1.5 bg-gradient-to-r from-indigo-600 via-amber-500 to-rose-500 text-white text-[6.5px] font-black uppercase tracking-tight px-1.5 py-0.5 rounded-full border border-white/90 whitespace-nowrap leading-none shadow-md">
                {lang === 'en' ? 'PLAYING' : 'খেলছেন'}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1 leading-tight">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[11px] font-black text-white truncate drop-shadow-sm">
                {p.name}
              </span>
              {p.inJail && !p.bankrupt && (
                <span
                  className="text-[8px] font-black px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40 flex-shrink-0 whitespace-nowrap"
                  title={lang === 'en' ? 'In Jail' : 'জেলে বন্দি'}
                >
                  🔒{sidebarCard ? (lang === 'en' ? ' Jail' : ' জেল') : ''}
                </span>
              )}
              {isMe && (
                <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/45 flex-shrink-0">
                  {lang === 'en' ? 'YOU' : 'আপনি'}
                </span>
              )}
              {isActiveTurn && (
                <span className="relative inline-flex items-center justify-center w-3 h-3 flex-shrink-0 ml-0.5" aria-hidden="true">
                  <span className="absolute inset-0 rounded-full border border-orange-400/90 sonar-wave" />
                  <span
                    className="absolute inset-0 rounded-full border border-amber-300/80 sonar-wave"
                    style={{ animationDelay: '0.75s' }}
                  />
                  <span className="w-2 h-2 rounded-full bg-gradient-to-br from-amber-300 to-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.95)]" />
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
              <span
                className={`font-mono text-[11px] font-black whitespace-nowrap flex-shrink-0 ${
                  p.money < 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                ৳{p.money}
              </span>
              {deltaInfo && (
                <span
                  key={deltaInfo.key}
                  className={`animate-cash-float px-1 py-0.2 rounded text-[9px] font-mono font-black whitespace-nowrap flex-shrink-0 ${
                    deltaInfo.delta > 0
                      ? 'bg-emerald-500/90 text-emerald-950'
                      : 'bg-rose-600/95 text-white'
                  }`}
                >
                  {deltaInfo.delta > 0 ? `+৳${deltaInfo.delta}` : `-৳${Math.abs(deltaInfo.delta)}`}
                </span>
              )}
              <span className="text-[10px] text-amber-300 font-black font-mono whitespace-nowrap flex-shrink-0">
                🏠{propCount}
              </span>
              {sidebarCard && posTile && !p.bankrupt && (
                <span className="text-[9px] text-emerald-200/80 truncate min-w-0">
                  • 📍{getTileShort(posTile, lang)}
                </span>
              )}
            </div>
          </div>

          {!p.bankrupt && (
            <div className="flex items-center gap-1 flex-shrink-0">
              {isMe ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsPropsModalOpen(true)}
                    title="আপনার সম্পত্তি"
                    className={`tactile-jade rounded-xl text-white ${
                      sidebarCard ? 'p-1.5 text-[10px]' : 'p-1 text-[9px]'
                    } leading-none`}
                  >
                    🏠
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsChatOpen(true)}
                    title="মেসেজ ও আড্ডা"
                    className={`tactile-blue rounded-xl text-white ${
                      sidebarCard ? 'p-1.5 text-[10px]' : 'p-1 text-[9px]'
                    } leading-none`}
                  >
                    💬
                  </button>
                </>
              ) : (
                <>
                  {!localIsBankrupt && (
                    <button
                      type="button"
                      onClick={() =>
                        hasIncomingFromThis ? setIsTradeModalOpen(true) : openTradeWith(p.id)
                      }
                      title={`${p.name}-এর সাথে চুক্তি (Trade)`}
                      className={`rounded-xl leading-none ${
                        sidebarCard ? 'p-1.5 text-[10px]' : 'p-1 text-[9px]'
                      } ${
                        hasIncomingFromThis
                          ? 'tactile-gold text-slate-950 animate-pulse'
                          : 'tactile-blue text-white'
                      }`}
                    >
                      🤝
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => focusMessagePlayer(p)}
                    title={`${p.name}-কে মেসেজ দিন`}
                    className={`tactile-jade rounded-xl text-white ${
                      sidebarCard ? 'p-1.5 text-[10px]' : 'p-1 text-[9px]'
                    } leading-none`}
                  >
                    💬
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Owned Color Neighborhood Swatches (Desktop Sidebar) */}
        {sidebarCard && ownedTileIds.length > 0 && (
          <div className="relative z-10 flex items-center gap-1 flex-wrap pt-0.5">
            {ownedTileIds.slice(0, 11).map((tid) => (
              <span
                key={tid}
                title={BOARD_TILES[tid]?.name}
                className="w-3.5 h-1.5 rounded-full border border-white/30 shadow-sm"
                style={{ backgroundColor: BOARD_TILES[tid]?.color || '#22c55e' }}
              />
            ))}
            {ownedTileIds.length > 11 && (
              <span className="text-[9px] font-mono text-emerald-200/75">
                +{ownedTileIds.length - 11}
              </span>
            )}
          </div>
        )}

        {/* Inline Speech Bubble inside Left Sidebar (Zero board blocking!) */}
        {sidebarCard && bubbleInfo && (
          <div
            key={bubbleInfo.key}
            className={`relative z-10 animate-pop px-2 py-0.5 rounded-lg text-[10px] font-bold leading-tight truncate font-bengali border ${
              bubbleInfo.kind === 'sfx'
                ? 'bg-amber-300 text-slate-950 border-amber-500/50'
                : 'bg-white text-slate-900 border-emerald-300/60'
            }`}
          >
            {bubbleInfo.text}
          </div>
        )}

        {/* Relative Net-Worth Micro Bar */}
        {sidebarCard && !p.bankrupt && (
          <div className="relative z-10 w-full h-[3px] bg-black/45 rounded-full overflow-hidden mt-0.5">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isActiveTurn ? 'shadow-[0_0_8px_rgba(250,204,21,0.85)]' : ''
              }`}
              style={{
                width: `${wealthPct}%`,
                background: isActiveTurn
                  ? 'linear-gradient(90deg, #f59e0b 0%, #fef08a 55%, #f97316 100%)'
                  : p.color,
              }}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#07130c]">
      {/* 3D WebGL Canvas */}
      <BoardCanvas3D
        ref={canvasRef}
        state={state}
        cameraPreset={cameraPreset}
        lang={lang}
        onTileClick={(tid) => setInspectedTileId(tid)}
      />

      {/* Soft Modern Ambient Radial Vignette (Non-blocking) */}
      <div className="retro-scanlines pointer-events-none fixed inset-0 z-[5]" />

      {/* Pre-Game Lobby Modal */}
      <LobbyModal
        isOpen={!state.started}
        state={state}
        isHost={isHost}
        roomCode={roomCode}
        localPlayer={localPlayer}
        draftName={draftName}
        draftToken={draftToken}
        draftColor={draftColor}
        netStatus={netStatus}
        netMessage={netMessage}
        guestSynced={guestSynced}
        inviteCopied={inviteCopied}
        isLocalhost={isLocalhostOrigin}
        lang={lang}
        onToggleLang={handleToggleLang}
        onUpdateProfile={handleUpdateProfile}
        onAddBot={handleAddBot}
        onRemovePlayer={handleRemovePlayer}
        onUpdateRules={handleUpdateRules}
        onStartGame={handleStartGame}
        onCopyLink={copyRoomInviteLink}
        onReconnect={() => setReconnectSeed((s) => s + 1)}
        onJoinRoomCode={handleJoinRoomCode}
        onCreateNewRoom={handleCreateNewRoom}
      />

      {/* DESKTOP SIDE-SPACE HUD (Walnut, Emerald & Gold Tabletop Design in Empty Margins) */}
      {state.started && isDesktop && (
        <div className="relative z-10 flex h-[100dvh] w-screen justify-between items-stretch p-2.5 lg:p-3.5 gap-2 pointer-events-none">
          {/* LEFT SIDEBAR: Brand/Options + Animated Current Player Roster + Event Ticker */}
          <div className="w-[244px] lg:w-[274px] h-full flex flex-col justify-between gap-2 pointer-events-none flex-shrink-0">
            <div className="flex flex-col gap-2 min-h-0 flex-1">
              {/* Luxury Emerald Left Header Control Card */}
              <div className="relative z-30 lux-emerald-card p-2.5 flex flex-col gap-2 pointer-events-auto flex-shrink-0">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="monopoly-gold-plaque font-black px-2.5 py-0.5 rounded-lg text-[11px] vintage-title whitespace-nowrap tracking-wide">
                      {lang === 'en' ? 'MONOPOLY' : 'বাংলা মনোপলি'}
                    </span>
                    <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-[#092817] text-emerald-300 border border-emerald-400/25 shadow-inner">
                      3D
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleLang}
                      className="tactile-emerald text-emerald-50 px-2 py-0.5 rounded-lg flex flex-col items-center justify-center leading-tight min-w-[30px]"
                      title={lang === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
                    >
                      <span className="text-[7px] font-bold text-emerald-300/85 uppercase">
                        {lang === 'bn' ? 'GB' : 'BD'}
                      </span>
                      <span className="text-[10px] font-black leading-none">
                        {lang === 'bn' ? 'EN' : 'BN'}
                      </span>
                    </button>
                  </div>
                  {state.rules.freeParking && (
                    <span
                      title={lang === 'en' ? 'Jackpot pot' : 'বিশ্রামাগারে জমা টাকা'}
                      className={`bg-[#04140a] border border-emerald-400/20 px-2 py-0.5 font-mono font-bold text-[10px] whitespace-nowrap rounded-full shadow-inner ${
                        state.freeParkingPot > 0 ? 'text-amber-300 border-amber-400/45' : 'text-amber-200/80'
                      }`}
                    >
                      🪑 ৳{state.freeParkingPot}
                    </span>
                  )}
                </div>

                {/* Recessed Current Turn Detail Banner */}
                <div className="bg-[#041209] border border-emerald-400/15 shadow-inner rounded-xl px-2.5 py-1.5 flex items-center gap-2 text-[11px] font-bold text-amber-200 font-bengali">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0 animate-pulse shadow-[0_0_8px_currentColor]"
                    style={{ backgroundColor: curPlayer?.color || '#f97316', color: curPlayer?.color || '#f97316' }}
                  />
                  <span className="truncate flex-1 drop-shadow-sm">
                    {curPlayer?.name} • {curTile ? getTileShort(curTile, lang) : ''}
                    {curPlayer?.inJail ? (lang === 'en' ? ' 🔒 In Jail' : ' 🔒') : ''}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-1.5">
                  {renderCameraMenu('left')}
                  {renderOptionsMenu('left')}
                </div>
              </div>

              {/* Stacked Rich Player Roster (extra x/top padding so golden glow & PLAYING pill never clip) */}
              <div className="relative z-10 flex-1 flex flex-col gap-2 overflow-y-auto no-scrollbar px-1 pt-2 pb-1 pointer-events-auto">
                {state.players.map((p, idx) => renderPlayerCard(p, idx, true))}
              </div>
            </div>

            {/* Bottom-Left Event Ticker / Collapsible Chat Drawer */}
            <div className="pointer-events-auto flex-shrink-0">
              {!isChatOpen && logs[0] && (
                <button
                  type="button"
                  onClick={() => setIsChatOpen(true)}
                  className="w-full lux-emerald-card px-2.5 py-1.5 text-[10px] text-emerald-100 flex items-start gap-1.5 hover:border-amber-400/50 text-left leading-snug"
                  title={lang === 'en' ? 'Click to view all game events' : 'খেলার সব খবর দেখতে ক্লিক করুন'}
                >
                  <span className="text-amber-300 font-mono font-black flex-shrink-0">
                    {lang === 'en' ? `Turn ${state.turnNumber}:` : `পালা ${state.turnNumber}:`}
                  </span>
                  <span className="line-clamp-2 font-bengali">{logs[0]}</span>
                </button>
              )}
              {renderChatDrawer(true)}
            </div>
          </div>

          {/* CENTER BOARD GAP — Completely Open & Unblocked, with clear Bottom-Middle Roll Dice button in Web View */}
          <div className="flex-1 h-full flex flex-col justify-end items-center pb-2.5 pointer-events-none">
            {isMyTurn && state.turnPhase === 'ROLL' && curPlayer.money >= 0 && (
              <button
                type="button"
                onClick={onRollClicked}
                disabled={isAnimating}
                className="pointer-events-auto tactile-crimson disabled:opacity-50 text-[#fde047] font-black px-8 py-2.5 lg:px-10 lg:py-3 text-base lg:text-lg font-vintage rounded-2xl ring-2 ring-amber-300/85 hover:scale-105 active:scale-95 animate-pop"
              >
                {lang === 'en' ? '🎲 Roll Dice' : '🎲 ছক্কা চালুন'}
              </button>
            )}
          </div>

          {/* RIGHT SIDEBAR: Room Bar + Gold-Framed Emerald Current Space + Walnut Turn & 2x2 Action Tray */}
          <div className="w-[222px] lg:w-[254px] h-full flex flex-col justify-between items-end gap-2 pointer-events-none flex-shrink-0">
            {/* Top-Right Room/Invite Card + Live Reaction Card */}
            <div className="w-full flex flex-col gap-2 pointer-events-auto">
              <div className="lux-emerald-card p-2 flex items-center justify-between gap-1.5">
                <span
                  className="bg-[#04140a] border border-emerald-400/20 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold inline-flex items-center gap-1 text-emerald-300"
                  title={netMessage}
                >
                  <span>{netStatus === 'connected' ? '🟢' : netStatus === 'error' ? '🔴' : '🟡'}</span>
                  <span>{roomCode}</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={copyRoomInviteLink}
                    title={lang === 'en' ? 'Copy room link' : 'রুম লিংক কপি করুন'}
                    className={`px-2.5 py-1 text-[10px] font-black rounded-xl ${
                      inviteCopied
                        ? 'tactile-jade text-white'
                        : 'tactile-gold text-[#451a03]'
                    }`}
                  >
                    {inviteCopied
                      ? (lang === 'en' ? '✓ Copied' : '✓ কপি হয়েছে')
                      : (lang === 'en' ? '🔗 Invite' : '🔗 আমন্ত্রণ')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const n = !soundEnabled;
                      setSoundEnabled(n);
                      soundEngine.setEnabled(n);
                    }}
                    title={lang === 'en' ? 'Toggle Sound' : 'সাউন্ড চালু / বন্ধ'}
                    className="tactile-emerald text-white px-2 py-1 text-[10px] rounded-xl"
                  >
                    {soundEnabled ? '🔊' : '🔇'}
                  </button>
                </div>
              </div>

              {memeInfo && memeInfo.visible && (
                <div className="gold-frame-emerald p-2 text-center animate-pop">
                  <span className="text-[9px] font-black uppercase bg-rose-700/90 text-white inline-block px-2 py-0.5 rounded-full mb-1">
                    {memeInfo.tag}
                  </span>
                  <div className="text-[11px] font-bold text-amber-200 leading-snug font-bengali">
                    {memeInfo.text}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom-Right Gold-Trimmed Stack: Emerald Current Space + Walnut Dice Card + Walnut 2x2 Action Grid */}
            <div className="w-full flex flex-col gap-2 pointer-events-auto">
              {/* 1. Gold-Framed Emerald Current Space Card */}
              {curTile && (
                <button
                  type="button"
                  onClick={() => setInspectedTileId(curTile.id)}
                  className="gold-frame-emerald p-2.5 text-left hover:brightness-105 transition group w-full relative"
                  title={lang === 'en' ? 'Click to view full title deed' : 'সম্পূর্ণ দলিল দেখতে ক্লিক করুন'}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-3 h-10 rounded-full border border-white/45 flex-shrink-0 relative overflow-hidden"
                      style={{
                        backgroundColor: curTile.color,
                        boxShadow: `0 0 12px ${curTile.color}88, inset 0 2px 3px rgba(255,255,255,0.55)`,
                      }}
                    >
                      <span className="absolute top-1 left-0.5 right-0.5 h-2 rounded-full bg-white/45" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[9px] uppercase tracking-wider text-emerald-300 font-black flex justify-between items-center">
                        <span>{lang === 'en' ? 'CURRENT SPACE' : 'বর্তমান অবস্থান'}</span>
                        <span className="text-emerald-200 group-hover:text-amber-300">
                          {lang === 'en' ? 'DEED ↗' : 'দলিল ↗'}
                        </span>
                      </div>
                      <div className="text-[13px] font-black text-white truncate font-bengali drop-shadow-sm mt-0.5">
                        {getTileName(curTile, lang)}
                      </div>
                      <div className="text-[10px] text-emerald-100/90 font-medium truncate">
                        {curTileOwner
                          ? `${lang === 'en' ? 'Owner: ' : 'মালিক: '}${curTileOwner.name}`
                          : curTile.price > 0
                          ? `${lang === 'en' ? 'Price: ' : 'মূল্য: '}৳${curTile.price} • ${lang === 'en' ? 'Available' : 'উন্মুক্ত'}`
                          : (lang === 'en' ? 'Board Special Space' : 'বোর্ড স্পেশাল ঘর')}
                      </div>
                    </div>
                  </div>
                </button>
              )}

              {/* 2. Gold-Framed Walnut Wood Turn & Pipped Dice Console */}
              <div className="gold-frame-walnut p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between border-b border-amber-300/15 pb-2">
                  <div>
                    <div className="text-[12px] font-black text-amber-300 drop-shadow-sm">
                      🎲 {lang === 'en' ? `Turn ${state.turnNumber}` : `পালা ${state.turnNumber}`}
                    </div>
                    <div className="text-[10px] font-semibold text-emerald-200/90 mt-0.5">
                      {hasRolled ? (
                        <>
                          {lang === 'en' ? 'Total: ' : 'মোট: '}
                          <span className="font-mono font-black text-white">
                            {state.dice[0] + state.dice[1]}
                          </span>
                          {state.dice[0] === state.dice[1] ? (lang === 'en' ? ' • Doubles!' : ' • ডাবল!') : ''}
                        </>
                      ) : (
                        lang === 'en' ? 'Ready to roll' : 'চালার জন্য প্রস্তুত'
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <DieFace2D value={state.dice[0]} shaking={isAnimating} />
                    <DieFace2D value={state.dice[1]} shaking={isAnimating} />
                  </div>
                </div>

                {renderTurnActions(true, true)}
              </div>

              {/* 3. Gold-Framed Walnut Wood 2x2 Quick Actions Tray */}
              <div className="gold-frame-walnut p-2 grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setIsPropsModalOpen(true)}
                  title={lang === 'en' ? 'Your properties & building' : 'আপনার সম্পত্তি ও বাড়ি নির্মাণ'}
                  className="tactile-emerald text-white font-black px-1.5 py-2 rounded-xl text-[11px] flex items-center justify-center gap-1.5"
                >
                  <span>🏠</span>
                  <span>{lang === 'en' ? `Props (${myPropCount})` : `সম্পত্তি (${myPropCount})`}</span>
                </button>

                <button
                  onClick={() => openTradeWith(null, null)}
                  disabled={Boolean(localPlayer?.bankrupt)}
                  title={
                    localPlayer?.bankrupt
                      ? (lang === 'en' ? 'Trading disabled while bankrupt' : 'দেউলিয়া হওয়ার পর চুক্তি বন্ধ')
                      : (lang === 'en' ? 'Trade & Property Deals' : 'জমি বেচাকেনা ও চুক্তি')
                  }
                  className={`relative font-black px-1.5 py-2 rounded-xl text-[11px] flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed ${
                    incomingTrade
                      ? 'tactile-gold text-slate-950 animate-pulse'
                      : 'tactile-blue text-white'
                  }`}
                >
                  <span>🤝</span>
                  <span>{lang === 'en' ? 'Trade' : 'চুক্তি'}</span>
                  {incomingTrade && (
                    <span className="bg-rose-600 text-white text-[9px] px-1.5 rounded-full">
                      ১
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsChatOpen((prev) => !prev)}
                  title={lang === 'en' ? 'Messages & game event logs' : 'মেসেজ ও খেলার খবর'}
                  className={`relative px-1.5 py-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 ${
                    isChatOpen
                      ? 'tactile-gold text-slate-950'
                      : 'tactile-jade text-white'
                  }`}
                >
                  <span>💬</span>
                  <span>{lang === 'en' ? 'Chat' : 'আড্ডা'}</span>
                  {unreadChatCount > 0 && (
                    <span className="bg-rose-600 text-white text-[9px] font-mono font-black px-1.5 rounded-full leading-tight">
                      {unreadChatCount}
                    </span>
                  )}
                </button>

                <SoundboardBar
                  lang={lang}
                  onTriggerSound={(key) => {
                    triggerPlayerBubble(
                      localPlayerId,
                      MEME_BUBBLE_LABELS[key] || (lang === 'en' ? '🎵 Sound!' : '🎵 সাউন্ড!'),
                      'sfx'
                    );
                    broadcastToPeers({ type: 'MEME_SFX', key, senderId: localPlayerId });
                  }}
                  memeInfo={memeInfo}
                  popoverAlign="right"
                  showToast={false}
                  fullWidth
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MOBILE PORTRAIT HUD (Top/Bottom Empty Margins) */}
      {state.started && !isDesktop && (
        <div className="relative z-10 flex h-[100dvh] w-screen flex-col justify-between p-1.5 pointer-events-none">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="relative z-30 lux-emerald-card pointer-events-auto flex items-center justify-between gap-1 px-2 py-1">
              <div className="flex items-center gap-1 min-w-0 flex-1">
                <span className="monopoly-gold-plaque font-black px-1.5 py-0.5 rounded-md text-[10px] vintage-title whitespace-nowrap flex-shrink-0">
                  {lang === 'en' ? 'MONOPOLY' : 'বাংলা মনোপলি'}
                </span>
                <span className="bg-[#041209] border border-emerald-400/20 rounded-lg px-1.5 py-0.5 text-[10px] font-black text-amber-200 truncate font-bengali">
                  ► {curPlayer?.name}: {curTile ? getTileShort(curTile, lang) : ''}
                  {curPlayer?.inJail ? (lang === 'en' ? ' 🔒 Jail' : ' 🔒') : ''} ◄
                </span>
              </div>

              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  type="button"
                  onClick={handleToggleLang}
                  className="tactile-emerald text-emerald-50 text-[10px] font-black px-1.5 py-0.5 rounded-md"
                  title={lang === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
                >
                  <span>{lang === 'bn' ? '🇬🇧 EN' : '🇧🇩 BN'}</span>
                </button>
                {state.rules.freeParking && (
                  <span className="retro-lcd px-1.5 py-0.5 font-mono font-bold text-[10px] whitespace-nowrap">
                    🪑 ৳{state.freeParkingPot}
                  </span>
                )}
                {renderCameraMenu('right')}
                {renderOptionsMenu('right')}
              </div>
            </div>

            <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 gap-1.5 pointer-events-auto max-w-full">
              {state.players.map((p, idx) => renderPlayerCard(p, idx, false))}
            </div>

            {activeSpeakers.length > 0 && (
              <div className="flex flex-wrap gap-1 pointer-events-none">
                {activeSpeakers.slice(0, 2).map((sp) => {
                  const b = playerBubbles[sp.id];
                  const tok = getTokenMeta(sp.token);
                  return (
                    <div
                      key={b.key}
                      className={`animate-pop flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold border shadow-md max-w-[92vw] ${
                        b.kind === 'sfx'
                          ? 'bg-amber-300 text-slate-950 border-amber-500/60'
                          : 'bg-white text-slate-900 border-emerald-400/60'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full flex items-center justify-center text-[10px] flex-shrink-0"
                        style={{ backgroundColor: sp.color }}
                      >
                        {tok.icon}
                      </span>
                      <span className="font-black text-rose-800 flex-shrink-0">{sp.name}:</span>
                      <span className="truncate font-bengali">{b.text}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col items-center gap-1 w-full">
            {renderChatDrawer(false)}

            {!isChatOpen && logs[0] && (
              <button
                type="button"
                onClick={() => setIsChatOpen(true)}
                className="pointer-events-auto lux-emerald-card rounded-full px-3 py-0.5 text-[10px] text-emerald-100 max-w-[90vw] truncate flex items-center gap-1.5 hover:border-amber-400/50"
              >
                <span className="text-amber-300 font-mono font-black flex-shrink-0">
                  {lang === 'en' ? `Turn ${state.turnNumber}:` : `পালা ${state.turnNumber}:`}
                </span>
                <span className="truncate font-bengali">{logs[0]}</span>
              </button>
            )}

            <div className="gold-frame-walnut px-2 py-1.5 flex flex-wrap items-center justify-center gap-1.5 pointer-events-auto max-w-full">
              <button
                type="button"
                onClick={() => setIsChatOpen((prev) => !prev)}
                className={`relative rounded-xl px-2 py-1.5 text-xs font-black flex items-center gap-1 ${
                  isChatOpen ? 'tactile-gold text-slate-950' : 'tactile-jade text-white'
                }`}
              >
                <span>💬</span>
                {unreadChatCount > 0 && (
                  <span className="bg-rose-600 text-white text-[9px] font-mono font-black px-1.5 rounded-full leading-tight">
                    {unreadChatCount}
                  </span>
                )}
              </button>

              <SoundboardBar
                lang={lang}
                onTriggerSound={(key) => {
                  triggerPlayerBubble(
                    localPlayerId,
                    MEME_BUBBLE_LABELS[key] || (lang === 'en' ? '🎵 Sound!' : '🎵 সাউন্ড!'),
                    'sfx'
                  );
                  broadcastToPeers({ type: 'MEME_SFX', key, senderId: localPlayerId });
                }}
                memeInfo={memeInfo}
              />

              <div className="flex items-center gap-1">
                <DieFace2D value={state.dice[0]} shaking={isAnimating} size="sm" />
                <DieFace2D value={state.dice[1]} shaking={isAnimating} size="sm" />
              </div>

              {renderTurnActions(false)}

              <button
                onClick={() => setIsPropsModalOpen(true)}
                title={lang === 'en' ? 'Properties' : 'সম্পত্তি'}
                className="tactile-emerald text-white font-black px-2 py-1.5 text-xs rounded-xl flex items-center gap-1"
              >
                <span>🏠</span>
                <span className="font-mono">({myPropCount})</span>
              </button>

              <button
                onClick={() => openTradeWith(null, null)}
                disabled={Boolean(localPlayer?.bankrupt)}
                title={
                  localPlayer?.bankrupt
                    ? (lang === 'en' ? 'Trading disabled while bankrupt' : 'দেউলিয়া হওয়ার পর চুক্তি বন্ধ')
                    : (lang === 'en' ? 'Trade' : 'চুক্তি')
                }
                className={`relative font-black px-2 py-1.5 text-xs rounded-xl flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed ${
                  incomingTrade ? 'tactile-gold text-slate-950 animate-pulse' : 'tactile-blue text-white'
                }`}
              >
                <span>🤝</span>
                {incomingTrade && (
                  <span className="bg-rose-600 text-white text-[9px] px-1.5 rounded-full">
                    ১
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Title Deed Modal */}
      <DeedModal
        tileId={inspectedTileId}
        isOpen={inspectedTileId !== null}
        onClose={() => setInspectedTileId(null)}
        state={state}
        localPlayerId={localPlayerId}
        onTradeWithOwner={(ownerId, tid) => openTradeWith(ownerId, tid)}
        onModifyProperty={handleModifyProperty}
        lang={lang}
      />

      {/* Card Modal */}
      <CardModal
        isOpen={activeCard !== null}
        card={activeCard?.card || null}
        deckType={activeCard?.deck || 'CHANCE'}
        lang={lang}
        onConfirm={() => {
          setActiveCard(null);
          if (pendingCardRef.current) {
            const cb = pendingCardRef.current;
            pendingCardRef.current = null;
            cb();
          }
        }}
      />

      {/* Live Timed Auction Modal */}
      <AuctionModal
        isOpen={state.auction !== null}
        auction={state.auction}
        state={state}
        localPlayerId={localPlayerId}
        onBid={handlePlaceBid}
        lang={lang}
      />

      {/* Properties & Building Modal */}
      <PropertiesModal
        isOpen={isPropsModalOpen}
        onClose={() => setIsPropsModalOpen(false)}
        state={state}
        localPlayerId={localPlayerId}
        onModifyProperty={handleModifyProperty}
        onInspectTile={(tid) => {
          setIsPropsModalOpen(false);
          setInspectedTileId(tid);
        }}
        lang={lang}
      />

      {/* Trade Negotiation Modal */}
      <TradeModal
        isOpen={isTradeModalOpen}
        onClose={() => setIsTradeModalOpen(false)}
        state={state}
        localPlayerId={localPlayerId}
        initialTargetId={tradeTargetId}
        initialReqTileId={tradeReqTileId}
        onSendOffer={handleSendTradeOffer}
        incomingTrade={incomingTrade}
        lang={lang}
        onAcceptTrade={(t) => {
          setIncomingTrade(null);
          if (isHost) {
            executeTradeTransfer(t);
          } else {
            broadcastToPeers({ type: 'ACTION', action: { type: 'TRADE_ACCEPT', trade: t } });
          }
        }}
        onDeclineTrade={(t) => {
          setIncomingTrade(null);
          addLog(lang === 'en' ? 'Trade offer was declined.' : 'চুক্তির অফারটি বাতিল করা হলো।');
          const me = state.players.find((p) => p.id === localPlayerId);
          if (t) {
            if (isHost) {
              if (t.fromId !== localPlayerId) {
                broadcastToPeers({
                  type: 'TRADE_DECLINE',
                  toId: t.fromId,
                  fromId: localPlayerId,
                  fromName: me?.name || (lang === 'en' ? 'Player' : 'খেলোয়াড়'),
                });
              }
            } else {
              broadcastToPeers({
                type: 'ACTION',
                action: {
                  type: 'TRADE_DECLINE',
                  toId: t.fromId,
                  fromId: localPlayerId,
                  fromName: me?.name || (lang === 'en' ? 'Player' : 'খেলোয়াড়'),
                },
              });
            }
          }
        }}
      />

      {/* Victory Overlay Modal */}
      <VictoryModal
        isOpen={winnerPlayer !== null}
        winner={winnerPlayer}
        onRestart={handleRestartGame}
        lang={lang}
      />

      {/* Voluntary Bankruptcy / Surrender Confirmation Modal */}
      <BankruptModal
        isOpen={isBankruptModalOpen}
        onClose={() => setIsBankruptModalOpen(false)}
        onConfirm={onBankruptClicked}
        player={localPlayer}
        propCount={myPropCount}
        lang={lang}
      />
    </div>
  );
}
