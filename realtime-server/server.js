const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const ROOM_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

const ROLE_ORDER = ['sheriff', 'deputy', 'outlaw', 'renegade'];
const PRESETS = {
  4: { sheriff: 1, deputy: 0, outlaw: 2, renegade: 1 },
  5: { sheriff: 1, deputy: 1, outlaw: 2, renegade: 1 },
  6: { sheriff: 1, deputy: 1, outlaw: 3, renegade: 1 },
  7: { sheriff: 1, deputy: 2, outlaw: 3, renegade: 1 },
  8: { sheriff: 1, deputy: 2, outlaw: 3, renegade: 2 },
  9: { sheriff: 1, deputy: 2, outlaw: 4, renegade: 2 },
  10: { sheriff: 1, deputy: 3, outlaw: 4, renegade: 2 },
  11: { sheriff: 1, deputy: 3, outlaw: 5, renegade: 2 },
  12: { sheriff: 1, deputy: 3, outlaw: 5, renegade: 3 },
  13: { sheriff: 1, deputy: 4, outlaw: 5, renegade: 3 },
  14: { sheriff: 1, deputy: 4, outlaw: 6, renegade: 3 },
  15: { sheriff: 1, deputy: 4, outlaw: 7, renegade: 3 },
  16: { sheriff: 1, deputy: 5, outlaw: 7, renegade: 3 }
};

function getRecommendedCounts(count) {
  const n = Math.max(4, Math.min(16, Number(count) || 4));
  return { ...PRESETS[n] };
}

function totalCounts(counts) {
  return ROLE_ORDER.reduce((sum, k) => sum + (Number(counts[k]) || 0), 0);
}

function generateRoomCode(rooms) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[crypto.randomInt(chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
}

function shuffleSecure(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const rooms = new Map();

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  let pathname = decodeURIComponent(urlObj.pathname);

  if (pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }

  // Support /room/XXXX friendly paths by serving index.html
  if (pathname === '/' || pathname.startsWith('/room/')) {
    pathname = '/index.html';
  }

  const filePath = path.resolve(PUBLIC_DIR, pathname.replace(/^\/+/, ''));
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache'
  });
  fs.createReadStream(filePath).pipe(res);
});

const wss = new WebSocketServer({ server, path: '/ws' });

function sendJson(ws, payload) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

function buildStateForClient(room, clientMeta) {
  const isRecap = room.stage === 'recap';
  const isSheriffPublic = room.stage === 'sheriff' || isRecap;

  const selfPlayer = clientMeta.playerId
    ? room.players.find((p) => p.id === clientMeta.playerId) || null
    : null;

  return {
    type: 'state',
    roomCode: room.code,
    stage: room.stage,
    counts: room.counts,
    customCounts: room.customCounts,
    options: room.options,
    hostPlaying: room.hostPlaying,
    you: selfPlayer
      ? {
          id: selfPlayer.id,
          name: selfPlayer.name,
          isHost: selfPlayer.isHost,
          roleId: selfPlayer.roleId,
          acknowledged: selfPlayer.acknowledged
        }
      : clientMeta.role === 'host'
        ? {
            id: null,
            name: room.hostName,
            isHost: true,
            roleId: null,
            acknowledged: true
          }
        : null,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isHost: p.isHost,
      connected: p.connected,
      acknowledged: p.acknowledged,
      roleId:
        isRecap || (isSheriffPublic && p.roleId === 'sheriff')
          ? p.roleId
          : null
    }))
  };
}

function broadcastRoom(room) {
  room.updatedAt = Date.now();
  for (const client of room.clients) {
    sendJson(client.ws, buildStateForClient(room, client));
  }
}

function syncCountsIfAuto(room) {
  if (!room.customCounts && room.stage === 'lobby') {
    room.counts = getRecommendedCounts(room.players.length);
  }
}

function uniqueName(room, desiredName, excludePlayerId = null) {
  const base = String(desiredName || '').trim().slice(0, 16) || '플레이어';
  const taken = new Set(
    room.players.filter((p) => p.id !== excludePlayerId).map((p) => p.name)
  );
  if (!taken.has(base)) return base;
  for (let i = 2; i <= 20; i++) {
    const candidate = `${base.slice(0, 13)} ${i}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base.slice(0, 11)}_${crypto.randomInt(100)}`;
}

wss.on('connection', (ws) => {
  const client = {
    ws,
    roomCode: null,
    role: null, // 'host' | 'guest'
    playerId: null
  };

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'ping') {
      sendJson(ws, { type: 'pong' });
      return;
    }

    // 1. Host creates a new room
    if (msg.type === 'host_create') {
      const code = generateRoomCode(rooms);
      const hostToken = crypto.randomBytes(16).toString('hex');
      const hostPlaying = msg.hostPlaying !== false;
      const hostName = String(msg.hostName || '방장').trim().slice(0, 16) || '방장';
      const hostPlayerId = 'p_host';

      const room = {
        code,
        hostToken,
        hostName,
        hostPlaying,
        stage: 'lobby',
        counts: getRecommendedCounts(8),
        customCounts: false,
        options: {
          showGuide: msg.showGuide !== false,
          autoRevealSheriff: msg.autoRevealSheriff !== false
        },
        players: hostPlaying
          ? [
              {
                id: hostPlayerId,
                token: hostToken,
                name: hostName,
                isHost: true,
                connected: true,
                roleId: null,
                acknowledged: false
              }
            ]
          : [],
        clients: new Set(),
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      rooms.set(code, room);
      client.roomCode = code;
      client.role = 'host';
      client.playerId = hostPlaying ? hostPlayerId : null;
      room.clients.add(client);

      sendJson(ws, {
        type: 'room_created',
        roomCode: code,
        hostToken
      });
      broadcastRoom(room);
      return;
    }

    // 2. Host reconnects to an existing room
    if (msg.type === 'host_reconnect') {
      const code = String(msg.roomCode || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room || room.hostToken !== msg.hostToken) {
        sendJson(ws, { type: 'error', code: 'ROOM_NOT_FOUND', message: '기존 방이 만료되었거나 찾을 수 없습니다.' });
        return;
      }

      client.roomCode = code;
      client.role = 'host';
      const hostPlayer = room.players.find((p) => p.isHost);
      client.playerId = hostPlayer ? hostPlayer.id : null;
      if (hostPlayer) hostPlayer.connected = true;
      room.clients.add(client);

      sendJson(ws, {
        type: 'room_created',
        roomCode: code,
        hostToken: room.hostToken
      });
      broadcastRoom(room);
      return;
    }

    // 3. Guest joins or reconnects
    if (msg.type === 'guest_join') {
      const code = String(msg.roomCode || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        sendJson(ws, { type: 'error', code: 'ROOM_NOT_FOUND', message: '방을 찾을 수 없습니다. 방 코드를 다시 확인해주세요.' });
        return;
      }

      let player = null;
      if (msg.playerToken) {
        player = room.players.find((p) => !p.isHost && p.token === msg.playerToken) || null;
      }

      if (player) {
        // Reconnect existing player even mid-game!
        player.connected = true;
        if (room.stage === 'lobby' && msg.name && String(msg.name).trim()) {
          player.name = uniqueName(room, msg.name, player.id);
        }
      } else {
        if (room.stage !== 'lobby') {
          sendJson(ws, {
            type: 'error',
            code: 'GAME_ALREADY_STARTED',
            message: '이미 역할 분배가 시작된 방입니다. 다음 판을 기다려주세요.'
          });
          return;
        }
        if (room.players.length >= 16) {
          sendJson(ws, {
            type: 'error',
            code: 'ROOM_FULL',
            message: '최대 16명까지 입장할 수 있습니다.'
          });
          return;
        }

        const id = `p_${crypto.randomBytes(5).toString('hex')}`;
        const token = crypto.randomBytes(12).toString('hex');
        const name = uniqueName(room, msg.name);
        player = {
          id,
          token,
          name,
          isHost: false,
          connected: true,
          roleId: null,
          acknowledged: false
        };
        room.players.push(player);
        syncCountsIfAuto(room);
      }

      client.roomCode = code;
      client.role = 'guest';
      client.playerId = player.id;
      room.clients.add(client);

      sendJson(ws, {
        type: 'joined',
        roomCode: code,
        playerId: player.id,
        playerToken: player.token,
        name: player.name
      });
      broadcastRoom(room);
      return;
    }

    // Subsequent actions require active room membership
    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room) {
      sendJson(ws, { type: 'error', code: 'NOT_IN_ROOM', message: '방에 연결되어 있지 않습니다.' });
      return;
    }

    // 4. Player acknowledges viewing their secret role
    if (msg.type === 'player_ack') {
      const player = room.players.find((p) => p.id === client.playerId);
      if (player && !player.acknowledged) {
        player.acknowledged = true;
        broadcastRoom(room);
      }
      return;
    }

    // Host-only commands below
    if (client.role !== 'host') return;

    if (msg.type === 'host_update_settings') {
      if (typeof msg.hostName === 'string') {
        const clean = msg.hostName.trim().slice(0, 16) || '방장';
        room.hostName = clean;
        const hp = room.players.find((p) => p.isHost);
        if (hp && room.stage === 'lobby') {
          hp.name = uniqueName(room, clean, hp.id);
        }
      }

      if (typeof msg.hostPlaying === 'boolean' && room.stage === 'lobby') {
        room.hostPlaying = msg.hostPlaying;
        const idx = room.players.findIndex((p) => p.isHost);
        if (msg.hostPlaying && idx === -1) {
          const hp = {
            id: 'p_host',
            token: room.hostToken,
            name: uniqueName(room, room.hostName),
            isHost: true,
            connected: true,
            roleId: null,
            acknowledged: false
          };
          room.players.unshift(hp);
          client.playerId = hp.id;
        } else if (!msg.hostPlaying && idx !== -1) {
          room.players.splice(idx, 1);
          client.playerId = null;
        }
        syncCountsIfAuto(room);
      }

      if (msg.options && typeof msg.options === 'object') {
        if (typeof msg.options.showGuide === 'boolean') {
          room.options.showGuide = msg.options.showGuide;
        }
        if (typeof msg.options.autoRevealSheriff === 'boolean') {
          room.options.autoRevealSheriff = msg.options.autoRevealSheriff;
        }
      }

      if (typeof msg.customCounts === 'boolean') {
        room.customCounts = msg.customCounts;
        if (!room.customCounts) {
          room.counts = getRecommendedCounts(room.players.length);
        }
      }

      if (msg.counts && typeof msg.counts === 'object' && room.stage === 'lobby') {
        room.customCounts = true;
        room.counts = {
          sheriff: Math.max(1, Math.min(12, Number(msg.counts.sheriff) || 1)),
          deputy: Math.max(0, Math.min(12, Number(msg.counts.deputy) || 0)),
          outlaw: Math.max(0, Math.min(12, Number(msg.counts.outlaw) || 0)),
          renegade: Math.max(0, Math.min(12, Number(msg.counts.renegade) || 0))
        };
      }

      broadcastRoom(room);
      return;
    }

    if (msg.type === 'host_kick' && room.stage === 'lobby') {
      const targetId = msg.playerId;
      const idx = room.players.findIndex((p) => p.id === targetId && !p.isHost);
      if (idx !== -1) {
        room.players.splice(idx, 1);
        for (const c of room.clients) {
          if (c.playerId === targetId) {
            sendJson(c.ws, { type: 'kicked', message: '방장에 의해 대기실에서 제외되었습니다.' });
            c.roomCode = null;
            c.playerId = null;
            room.clients.delete(c);
          }
        }
        syncCountsIfAuto(room);
        broadcastRoom(room);
      }
      return;
    }

    if (msg.type === 'host_deal') {
      const n = room.players.length;
      if (n < 4) {
        sendJson(ws, { type: 'error', code: 'TOO_FEW_PLAYERS', message: '최소 4명 이상 입장해야 역할을 분배할 수 있습니다.' });
        return;
      }
      const counts = room.customCounts ? room.counts : getRecommendedCounts(n);
      if (totalCounts(counts) !== n) {
        sendJson(ws, {
          type: 'error',
          code: 'COUNT_MISMATCH',
          message: `역할 총합(${totalCounts(counts)}명)과 입장 인원(${n}명)이 다릅니다.`
        });
        return;
      }

      const deck = [];
      for (const r of ROLE_ORDER) {
        for (let i = 0; i < counts[r]; i++) deck.push(r);
      }
      const shuffled = shuffleSecure(deck);
      room.counts = { ...counts };
      room.players.forEach((p, i) => {
        p.roleId = shuffled[i];
        p.acknowledged = false;
      });
      room.stage = 'dealt';
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'host_reveal_sheriff' && room.stage === 'dealt') {
      room.stage = 'sheriff';
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'host_end_game' && (room.stage === 'dealt' || room.stage === 'sheriff')) {
      room.stage = 'recap';
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'host_next_round') {
      room.stage = 'lobby';
      room.players.forEach((p) => {
        p.roleId = null;
        p.acknowledged = false;
      });
      if (!room.customCounts) {
        room.counts = getRecommendedCounts(room.players.length);
      }
      broadcastRoom(room);
      return;
    }
  });

  ws.on('close', () => {
    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room) return;
    room.clients.delete(client);
    if (client.playerId) {
      const p = room.players.find((pl) => pl.id === client.playerId);
      if (p) {
        const stillConnected = [...room.clients].some((c) => c.playerId === client.playerId);
        p.connected = stillConnected;
      }
    }
    broadcastRoom(room);
  });
});

// Cleanup expired rooms every 15 minutes
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.updatedAt > ROOM_TTL_MS && room.clients.size === 0) {
      rooms.delete(code);
    }
  }
}, 15 * 60 * 1000).unref();

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Bang! Realtime Room Server listening on http://0.0.0.0:${PORT}`);
});
