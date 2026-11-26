import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface RelayEvent {
  seq: number;
  msg: Record<string, unknown>;
}

interface InboxItem {
  mid: string;
  msg: Record<string, unknown>;
}

interface RoomRecord {
  seq: number;
  version: number;
  state: unknown;
  logs: string[];
  events: RelayEvent[];
  inbox: InboxItem[];
  updatedAt: number;
}

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;

declare global {
  // eslint-disable-next-line no-var
  var __bnMonoRoomStore: Map<string, RoomRecord> | undefined;
}

function getMemoryStore(): Map<string, RoomRecord> {
  if (!globalThis.__bnMonoRoomStore) {
    globalThis.__bnMonoRoomStore = new Map<string, RoomRecord>();
  }
  const now = Date.now();
  if (globalThis.__bnMonoRoomStore.size > 200) {
    globalThis.__bnMonoRoomStore.forEach((rec, key) => {
      if (now - rec.updatedAt > ROOM_TTL_MS) {
        globalThis.__bnMonoRoomStore?.delete(key);
      }
    });
  }
  return globalThis.__bnMonoRoomStore;
}

function getKvConfig(): { url: string; token: string } | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return { url: url.replace(/\/+$/, ''), token };
  return null;
}

async function kvGetRoom(code: string): Promise<RoomRecord | null> {
  const kv = getKvConfig();
  if (!kv) {
    const rec = getMemoryStore().get(code) || null;
    if (rec && Date.now() - rec.updatedAt > ROOM_TTL_MS) {
      getMemoryStore().delete(code);
      return null;
    }
    return rec;
  }
  try {
    const res = await fetch(`${kv.url}/get/${encodeURIComponent(`bn_mono_room:${code}`)}`, {
      headers: { Authorization: `Bearer ${kv.token}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: string | null };
    if (!data?.result) return null;
    return JSON.parse(data.result) as RoomRecord;
  } catch {
    return null;
  }
}

async function kvSetRoom(code: string, rec: RoomRecord): Promise<void> {
  const kv = getKvConfig();
  if (!kv) {
    getMemoryStore().set(code, rec);
    return;
  }
  try {
    await fetch(
      `${kv.url}/set/${encodeURIComponent(`bn_mono_room:${code}`)}?EX=7200`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kv.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(JSON.stringify(rec)),
        cache: 'no-store',
      }
    );
  } catch {
    getMemoryStore().set(code, rec);
  }
}

function normalizeRoomCode(raw: string | null): string {
  return (raw || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 16);
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = normalizeRoomCode(searchParams.get('room'));
  const role = searchParams.get('role') || 'guest';
  const after = Number(searchParams.get('after') || '0') || 0;
  const clientVer = Number(searchParams.get('ver') || '0') || 0;

  if (!code) {
    return NextResponse.json({ ok: true, found: false });
  }

  const rec = await kvGetRoom(code);
  if (!rec) {
    return NextResponse.json({ ok: true, found: false });
  }

  if (role === 'host') {
    const inbox = rec.inbox.slice();
    if (inbox.length > 0) {
      rec.inbox = [];
      rec.updatedAt = Date.now();
      await kvSetRoom(code, rec);
    }
    return NextResponse.json({
      ok: true,
      found: true,
      seq: rec.seq,
      version: rec.version || 0,
      inbox,
    });
  }

  const recentEvents = rec.events.filter((ev) => ev.seq > after);
  const stateChanged = Boolean(rec.state) && ((rec.version || 0) !== clientVer || rec.seq !== after);
  return NextResponse.json({
    ok: true,
    found: Boolean(rec.state),
    seq: rec.seq,
    version: rec.version || 0,
    state: stateChanged ? rec.state : undefined,
    logs: after === 0 ? rec.logs : undefined,
    events: recentEvents,
  });
}

export async function POST(req: NextRequest) {
  let body: {
    room?: string;
    kind?: string;
    version?: number;
    state?: unknown;
    logs?: string[];
    msg?: Record<string, unknown>;
    mid?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
  }

  const code = normalizeRoomCode(body.room || null);
  const kind = body.kind || '';
  if (!code || !kind) {
    return NextResponse.json({ ok: false, error: 'Missing room or kind' }, { status: 400 });
  }

  const now = Date.now();
  let rec = await kvGetRoom(code);
  if (!rec) {
    rec = {
      seq: 0,
      version: 0,
      state: null,
      logs: [],
      events: [],
      inbox: [],
      updatedAt: now,
    };
  }

  if (kind === 'HOST_SYNC') {
    const incomingVer = typeof body.version === 'number' ? body.version : now;
    const isNewer = incomingVer > (rec.version || 0) || !rec.state;
    if (isNewer) {
      rec.seq += 1;
      rec.version = incomingVer;
      rec.state = body.state ?? rec.state;
      if (Array.isArray(body.logs)) {
        rec.logs = body.logs.slice(0, 30);
      }
      rec.updatedAt = now;
      await kvSetRoom(code, rec);
    } else if (now - rec.updatedAt > 5000) {
      rec.updatedAt = now;
      await kvSetRoom(code, rec);
    }
    return NextResponse.json({ ok: true, seq: rec.seq, version: rec.version });
  }

  if (kind === 'HOST_EVENT' && body.msg) {
    rec.seq += 1;
    rec.events = [...rec.events, { seq: rec.seq, msg: body.msg }].slice(-30);
    rec.updatedAt = now;
    await kvSetRoom(code, rec);
    return NextResponse.json({ ok: true, seq: rec.seq });
  }

  if (kind === 'GUEST_MSG' && body.msg) {
    const mid =
      (body.mid || (body.msg.mid as string) || '').toString() ||
      `${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    if (!rec.inbox.some((item) => item.mid === mid)) {
      rec.inbox = [...rec.inbox, { mid, msg: { ...body.msg, mid } }].slice(-40);
      rec.updatedAt = now;
      await kvSetRoom(code, rec);
    }
    return NextResponse.json({ ok: true, queued: true });
  }

  return NextResponse.json({ ok: true });
}
