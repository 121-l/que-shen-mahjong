import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { AI_PROFILES, pickRandomLine } from '../shared/aiProfiles.ts';
import {
  applyClaimResponse,
  applyDingque,
  applyDiscard,
  applySelfGang,
  applySelfHu,
  createRoomGameState,
  DEFAULT_RULES,
  pushBubble,
  sanitizeStateForSeat,
  startNewRound,
  stepAI,
} from '../shared/engine.ts';
import type { ClientMessage, GameState, PlayerState, ServerMessage } from '../shared/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 3001);

interface ClientConn {
  ws: WebSocket;
  clientId: string;
  roomId: string | null;
  seat: number;
}

interface Room {
  id: string;
  hostSeat: number;
  state: GameState;
  conns: Map<number, ClientConn>;
  aiTimer: ReturnType<typeof setTimeout> | null;
  lastActivity: number;
}

const rooms = new Map<string, Room>();
const allConns = new Set<ClientConn>();

function generateRoomId(): string {
  for (let i = 0; i < 50; i++) {
    const id = String(100000 + Math.floor(Math.random() * 900000));
    if (!rooms.has(id)) return id;
  }
  return String(Date.now()).slice(-6);
}

function send(ws: WebSocket, msg: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoomState(room: Room) {
  room.lastActivity = Date.now();
  for (const [seat, conn] of room.conns.entries()) {
    send(conn.ws, {
      type: 'state_update',
      hostSeat: room.hostSeat,
      state: sanitizeStateForSeat(room.state, seat),
    });
  }
}

function broadcastBubble(room: Room, bubble: NonNullable<GameState['bubbles'][number]>) {
  for (const conn of room.conns.values()) {
    send(conn.ws, { type: 'chat_bubble', bubble });
  }
}

function clearAiTimer(room: Room) {
  if (room.aiTimer) {
    clearTimeout(room.aiTimer);
    room.aiTimer = null;
  }
}

function scheduleAiIfNeeded(room: Room) {
  clearAiTimer(room);
  const { phase, pendingClaim, currentSeat, players } = room.state;

  const needsAi =
    (phase === 'dingque' && players.some((p) => p.isAI && p.dingque === null)) ||
    (phase === 'claim' &&
      !!pendingClaim &&
      Object.keys(pendingClaim.optionsBySeat)
        .map(Number)
        .some((s) => players[s]?.isAI && !pendingClaim.respondedSeats[s])) ||
    (phase === 'play' && !!players[currentSeat]?.isAI && !players[currentSeat]?.hasHu);

  if (!needsAi) return;

  const delay = phase === 'claim' ? 420 : phase === 'dingque' ? 350 : 650;
  room.aiTimer = setTimeout(() => {
    room.aiTimer = null;
    if (!rooms.has(room.id)) return;
    const prevBubbleCount = room.state.bubbles.length;
    const res = stepAI(room.state);
    if (res.acted) {
      room.state = res.state;
      broadcastRoomState(room);
      if (room.state.bubbles.length > prevBubbleCount) {
        const latest = room.state.bubbles[room.state.bubbles.length - 1];
        broadcastBubble(room, latest);
      }
      scheduleAiIfNeeded(room);
    }
  }, delay);
}

function makeHumanPlayer(seat: number, clientId: string, name: string, avatar?: string): PlayerState {
  return {
    seat,
    id: clientId,
    name: name.trim().slice(0, 12) || `雀友${seat + 1}`,
    isAI: false,
    avatar: avatar || '🀄',
    accentColor: ['#eab308', '#10b981', '#3b82f6', '#ec4899'][seat % 4],
    titleTag: seat === 0 ? '房主' : '联机雀友',
    dialect: 'mandarin',
    hand: [],
    drawnTile: null,
    melds: [],
    discards: [],
    score: 1000,
    dingque: null,
    hasHu: false,
    connected: true,
    ready: true,
    gangCount: { ming: 0, an: 0, bu: 0 },
  };
}

function findNextFreeSeat(room: Room): number {
  const used = new Set(room.state.players.map((p) => p.seat));
  for (let s = 0; s < 4; s++) {
    if (!used.has(s)) return s;
  }
  return -1;
}

function sortPlayers(room: Room) {
  room.state.players.sort((a, b) => a.seat - b.seat);
}

function handleMessage(conn: ClientConn, raw: string) {
  let msg: ClientMessage;
  try {
    msg = JSON.parse(raw) as ClientMessage;
  } catch {
    send(conn.ws, { type: 'error', message: '消息格式无效' });
    return;
  }

  if (msg.type === 'ping') {
    send(conn.ws, { type: 'pong' });
    return;
  }

  if (msg.type === 'create_room') {
    // Leave previous room if any
    if (conn.roomId) leaveRoom(conn);

    const roomId = generateRoomId();
    const state = createRoomGameState(roomId, { ...DEFAULT_RULES, ...(msg.rules ?? {}) });
    const hostPlayer = makeHumanPlayer(0, msg.clientId, msg.playerName, msg.avatar);
    state.players.push(hostPlayer);

    const room: Room = {
      id: roomId,
      hostSeat: 0,
      state,
      conns: new Map([[0, conn]]),
      aiTimer: null,
      lastActivity: Date.now(),
    };
    rooms.set(roomId, room);
    conn.clientId = msg.clientId;
    conn.roomId = roomId;
    conn.seat = 0;

    send(conn.ws, {
      type: 'room_joined',
      roomId,
      seat: 0,
      hostSeat: 0,
      state: sanitizeStateForSeat(room.state, 0),
    });
    return;
  }

  if (msg.type === 'join_room') {
    const roomId = msg.roomId.trim();
    const room = rooms.get(roomId);
    if (!room) {
      send(conn.ws, { type: 'error', message: `未找到房间 ${roomId}，请检查房号或确认房主已建房` });
      return;
    }

    // Reconnect by clientId?
    const existing = room.state.players.find((p) => !p.isAI && p.id === msg.clientId);
    if (existing) {
      existing.connected = true;
      existing.name = msg.playerName.trim().slice(0, 12) || existing.name;
      conn.clientId = msg.clientId;
      conn.roomId = roomId;
      conn.seat = existing.seat;
      room.conns.set(existing.seat, conn);
      send(conn.ws, {
        type: 'room_joined',
        roomId,
        seat: existing.seat,
        hostSeat: room.hostSeat,
        state: sanitizeStateForSeat(room.state, existing.seat),
      });
      broadcastRoomState(room);
      return;
    }

    if (room.state.phase !== 'waiting') {
      send(conn.ws, { type: 'error', message: '该房间对局已经开始，无法中途加入' });
      return;
    }

    // Try free seat or replace an AI seat
    let seat = findNextFreeSeat(room);
    if (seat === -1) {
      const aiPlayer = room.state.players.find((p) => p.isAI);
      if (!aiPlayer) {
        send(conn.ws, { type: 'error', message: '房间已满（4/4）' });
        return;
      }
      seat = aiPlayer.seat;
      room.state.players = room.state.players.filter((p) => p.seat !== seat);
    }

    const player = makeHumanPlayer(seat, msg.clientId, msg.playerName, msg.avatar);
    room.state.players.push(player);
    sortPlayers(room);
    conn.clientId = msg.clientId;
    conn.roomId = roomId;
    conn.seat = seat;
    room.conns.set(seat, conn);

    send(conn.ws, {
      type: 'room_joined',
      roomId,
      seat,
      hostSeat: room.hostSeat,
      state: sanitizeStateForSeat(room.state, seat),
    });
    broadcastRoomState(room);
    return;
  }

  if (msg.type === 'leave_room') {
    leaveRoom(conn);
    send(conn.ws, { type: 'left_room' });
    return;
  }

  if (!conn.roomId) {
    send(conn.ws, { type: 'error', message: '尚未加入任何房间' });
    return;
  }
  const room = rooms.get(conn.roomId);
  if (!room) {
    conn.roomId = null;
    send(conn.ws, { type: 'error', message: '房间已关闭' });
    return;
  }

  switch (msg.type) {
    case 'update_rules': {
      if (conn.seat !== room.hostSeat || room.state.phase !== 'waiting') return;
      room.state.rules = { ...room.state.rules, ...msg.rules };
      broadcastRoomState(room);
      break;
    }
    case 'fill_ai': {
      if (conn.seat !== room.hostSeat || room.state.phase !== 'waiting') return;
      const usedProfiles = new Set(room.state.players.map((p) => p.aiProfileId).filter(Boolean));
      while (room.state.players.length < 4) {
        const seat = findNextFreeSeat(room);
        if (seat === -1) break;
        const prof = AI_PROFILES.find((p) => !usedProfiles.has(p.id)) ?? AI_PROFILES[seat % AI_PROFILES.length];
        usedProfiles.add(prof.id);
        room.state.players.push({
          seat,
          id: `ai_${prof.id}_${seat}`,
          name: prof.name,
          isAI: true,
          aiProfileId: prof.id,
          avatar: prof.avatar,
          accentColor: prof.accentColor,
          titleTag: prof.titleTag,
          dialect: prof.dialect,
          hand: [],
          drawnTile: null,
          melds: [],
          discards: [],
          score: 1000,
          dingque: null,
          hasHu: false,
          connected: true,
          ready: true,
          gangCount: { ming: 0, an: 0, bu: 0 },
        });
      }
      sortPlayers(room);
      broadcastRoomState(room);
      break;
    }
    case 'kick_ai': {
      if (conn.seat !== room.hostSeat || room.state.phase !== 'waiting') return;
      room.state.players = room.state.players.filter((p) => !(p.seat === msg.seat && p.isAI));
      broadcastRoomState(room);
      break;
    }
    case 'toggle_ready': {
      const p = room.state.players.find((pl) => pl.seat === conn.seat);
      if (p && room.state.phase === 'waiting') {
        p.ready = !p.ready;
        broadcastRoomState(room);
      }
      break;
    }
    case 'start_game': {
      if (conn.seat !== room.hostSeat) return;
      if (room.state.players.length < 4) {
        send(conn.ws, { type: 'error', message: '需要凑齐 4 位玩家（可点击「一键补AI」）' });
        return;
      }
      sortPlayers(room);
      room.state = startNewRound(room.state);
      broadcastRoomState(room);
      scheduleAiIfNeeded(room);
      break;
    }
    case 'next_round': {
      if (room.state.phase !== 'round_end') return;
      room.state = startNewRound(room.state);
      broadcastRoomState(room);
      scheduleAiIfNeeded(room);
      break;
    }
    case 'action_dingque': {
      room.state = applyDingque(room.state, conn.seat, msg.suit);
      broadcastRoomState(room);
      scheduleAiIfNeeded(room);
      break;
    }
    case 'action_discard': {
      room.state = applyDiscard(room.state, conn.seat, msg.tile);
      broadcastRoomState(room);
      scheduleAiIfNeeded(room);
      break;
    }
    case 'action_self_gang': {
      room.state = applySelfGang(room.state, conn.seat, msg.tile, msg.gangType);
      broadcastRoomState(room);
      scheduleAiIfNeeded(room);
      break;
    }
    case 'action_self_hu': {
      room.state = applySelfHu(room.state, conn.seat);
      broadcastRoomState(room);
      scheduleAiIfNeeded(room);
      break;
    }
    case 'action_claim': {
      room.state = applyClaimResponse(room.state, conn.seat, msg.option);
      broadcastRoomState(room);
      scheduleAiIfNeeded(room);
      break;
    }
    case 'send_chat': {
      const text = (msg.text || '').trim().slice(0, 48);
      if (!text && !msg.emoji) return;
      const bubble = pushBubble(room.state, conn.seat, text || msg.emoji || '', 'chat', msg.emoji);
      broadcastBubble(room, bubble);
      // Playful AI retort!
      const ais = room.state.players.filter((p) => p.isAI);
      if (ais.length > 0 && Math.random() < 0.72) {
        const speaker = ais[Math.floor(Math.random() * ais.length)];
        setTimeout(() => {
          if (!rooms.has(room.id)) return;
          const reply = pushBubble(
            room.state,
            speaker.seat,
            pickRandomLine(speaker.aiProfileId, 'reactToEmoji'),
            'taunt',
          );
          broadcastBubble(room, reply);
        }, 700 + Math.floor(Math.random() * 600));
      }
      break;
    }
  }
}

function leaveRoom(conn: ClientConn) {
  if (!conn.roomId) return;
  const room = rooms.get(conn.roomId);
  if (room) {
    room.conns.delete(conn.seat);
    const player = room.state.players.find((p) => p.seat === conn.seat);
    if (room.state.phase === 'waiting') {
      room.state.players = room.state.players.filter((p) => p.seat !== conn.seat);
      if (room.hostSeat === conn.seat) {
        const nextHuman = room.state.players.find((p) => !p.isAI);
        if (nextHuman) room.hostSeat = nextHuman.seat;
      }
    } else if (player) {
      player.connected = false;
    }

    if (room.conns.size === 0) {
      clearAiTimer(room);
      // Keep room briefly for reconnect during active game, or drop immediately if waiting
      if (room.state.phase === 'waiting') {
        rooms.delete(room.id);
      }
    } else {
      broadcastRoomState(room);
    }
  }
  conn.roomId = null;
}

const MIME_MAP: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/health') {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(
      JSON.stringify({
        ok: true,
        rooms: rooms.size,
        connections: allConns.size,
        uptime: Math.round(process.uptime()),
      }),
    );
    return;
  }

  // Static PWA serving when dist/ exists (single-port production deployment)
  if (fs.existsSync(DIST_DIR)) {
    const safeRel = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.join(DIST_DIR, safeRel === '/' ? 'index.html' : safeRel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_MAP[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' || urlPath.endsWith('sw.js') ? 'no-cache' : 'public, max-age=3600',
    });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('QueShen Mahjong WebSocket Server Running');
});

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  const conn: ClientConn = {
    ws,
    clientId: '',
    roomId: null,
    seat: -1,
  };
  allConns.add(conn);

  ws.on('message', (data) => {
    handleMessage(conn, data.toString());
  });

  ws.on('close', () => {
    allConns.delete(conn);
    leaveRoom(conn);
  });

  ws.on('error', () => {
    allConns.delete(conn);
    leaveRoom(conn);
  });
});

// Cleanup stale idle rooms every 10 min
setInterval(() => {
  const now = Date.now();
  for (const [id, room] of rooms.entries()) {
    if (room.conns.size === 0 && now - room.lastActivity > 30 * 60 * 1000) {
      clearAiTimer(room);
      rooms.delete(id);
    }
  }
}, 10 * 60 * 1000).unref();

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🀄 雀神茶馆联机服务已启动: http://0.0.0.0:${PORT} (WebSocket: /ws)`);
});
