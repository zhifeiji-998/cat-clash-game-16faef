'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');

const START_SIZE = 100;
const SIZE_STEP = 10;
const ELIMINATION_SIZE = 50;
const STARTING_MS = 1800;
const REVEAL_MS = 2200;
const OFFLINE_GRACE_MS = 3500;
const EMPTY_ROOM_TTL_MS = 30 * 60 * 1000;
const BOT_MIN_DELAY_MS = 400;
const BOT_MAX_DELAY_MS = 4200;

const MOVES = new Set(['hiss', 'laowu', 'oneige']);
const BEATS = {
  hiss: 'laowu',
  laowu: 'oneige',
  oneige: 'hiss',
};
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

/** @type {Map<string, any>} */
const rooms = new Map();
/** @type {Map<string, Set<import('node:http').ServerResponse>>} */
const connections = new Map();

function randomId(bytes = 18) {
  return crypto.randomBytes(bytes).toString('base64url');
}

function cleanName(value) {
  return String(value || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 8);
}

function normalizeCode(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 16 * 1024) {
        reject(Object.assign(new Error('请求太大'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (size === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('请求格式不正确'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function lanAddresses() {
  const result = [];
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.family !== 'IPv4' || entry.internal) continue;
      if (entry.address.startsWith('169.254.')) continue;
      result.push(entry.address);
    }
  }
  return [...new Set(result)];
}

function baseUrlFor(req) {
  const publicUrl = String(process.env.PUBLIC_URL || '').replace(/\/+$/, '');
  if (/^https?:\/\//i.test(publicUrl)) return publicUrl;

  const hostHeader = String(req.headers.host || `localhost:${PORT}`);
  const hostname = hostHeader.startsWith('[')
    ? hostHeader.slice(1, hostHeader.indexOf(']'))
    : hostHeader.split(':')[0];
  const loopback = ['localhost', '127.0.0.1', '::1'].includes(hostname);
  if (!loopback) {
    const forwarded = String(req.headers['x-forwarded-proto'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const protocol = forwarded === 'https' ? 'https' : 'http';
    return `${protocol}://${hostHeader}`;
  }
  const lan = lanAddresses()[0];
  return lan ? `http://${lan}:${PORT}` : `http://${hostHeader}`;
}

function inviteModeFor(base) {
  try {
    const hostname = new URL(base).hostname.toLowerCase();
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') return 'local';
    if (hostname === 'localhost.localdomain') return 'local';
    if (
      hostname.endsWith('.local') ||
      hostname.startsWith('10.') ||
      hostname.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(hostname) ||
      hostname.startsWith('169.254.')
    ) {
      return 'lan';
    }
    return 'internet';
  } catch {
    return 'local';
  }
}

function makeCode() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let code = '';
    for (let i = 0; i < 4; i += 1) {
      code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  throw new Error('无法生成房间邀请码');
}

function defaultName(index, requested) {
  const name = cleanName(requested);
  if (name) return name;
  return index === 0 ? '橘猫一号' : '奶牛二号';
}

function createPlayer(index, name) {
  return {
    id: randomId(12),
    token: randomId(24),
    name: defaultName(index, name),
    choice: null,
    size: START_SIZE,
    connected: false,
    rematchReady: false,
    stale: false,
  };
}

function clearTimer(room, key) {
  if (room.timers[key]) {
    clearTimeout(room.timers[key]);
    room.timers[key] = null;
  }
}

function setPhaseTimer(room, key, delay, callback) {
  clearTimer(room, key);
  room.timers[key] = setTimeout(() => {
    room.timers[key] = null;
    callback();
  }, delay);
  if (typeof room.timers[key].unref === 'function') room.timers[key].unref();
}

function resetMatch(room) {
  clearTimer(room, 'botMove');
  room.round = 1;
  room.phase = 'playing';
  room.roundWinnerId = null;
  room.matchWinnerId = null;
  room.roundEndsAt = null;
  room.phaseEndsAt = null;
  for (const player of room.players) {
    player.choice = null;
    player.size = START_SIZE;
    player.rematchReady = false;
  }
}

function beginStartingPhase(room) {
  clearTimer(room, 'phase');
  clearTimer(room, 'botMove');
  room.phase = 'starting';
  room.roundWinnerId = null;
  room.matchWinnerId = null;
  room.roundEndsAt = null;
  room.phaseEndsAt = Date.now() + STARTING_MS;
  for (const player of room.players) player.choice = null;

  setPhaseTimer(room, 'phase', STARTING_MS, () => {
    if (room.phase !== 'starting') return;
    room.phase = 'playing';
    room.phaseEndsAt = null;
    room.updatedAt = Date.now();
    if (room.mode === 'pve') scheduleBotMove(room);
    broadcast(room);
  });
}

function scheduleBotMove(room) {
  clearTimer(room, 'botMove');
  if (room.mode !== 'pve' || room.phase !== 'playing') return;
  const bot = room.players.find((player) => player.isBot);
  if (!bot || bot.choice) return;

  const delay = crypto.randomInt(BOT_MIN_DELAY_MS, BOT_MAX_DELAY_MS + 1);
  setPhaseTimer(room, 'botMove', delay, () => {
    if (room.phase !== 'playing' || !bot.connected || bot.choice) return;
    const moves = [...MOVES];
    bot.choice = moves[crypto.randomInt(0, moves.length)];
    const human = room.players.find((player) => !player.isBot);
    if (human && human.choice) {
      resolveRound(room);
    }
    broadcast(room);
  });
}

function publicPlayer(player, reveal) {
  if (!player) return null;
  return {
    id: player.id,
    name: player.name,
    size: player.size,
    connected: player.connected,
    isBot: Boolean(player.isBot),
    ready: Boolean(player.choice),
    choice: reveal ? player.choice : null,
    rematchReady: player.rematchReady,
  };
}

function stateFor(room, viewer) {
  const reveal = room.phase === 'reveal' || room.phase === 'finished';
  const viewerIndex = room.players.findIndex((player) => player.id === viewer.id);
  const viewerPlayer = room.players[viewerIndex];
  const opponentPlayer = room.players[viewerIndex === 0 ? 1 : 0] || null;

  return {
    code: room.code,
    mode: room.mode || 'pvp',
    phase: room.phase,
    round: room.round,
    startingSize: START_SIZE,
    sizeStep: SIZE_STEP,
    eliminationSize: ELIMINATION_SIZE,
    viewerId: viewer.id,
    seat: viewerIndex,
    you: {
      ...publicPlayer(viewerPlayer, reveal),
      choice: viewerPlayer.choice,
      connected: true,
    },
    opponent: publicPlayer(opponentPlayer, reveal),
    roundWinnerId: room.roundWinnerId,
    matchWinnerId: room.matchWinnerId,
    phaseEndsAt: room.phaseEndsAt,
    roundEndsAt: room.roundEndsAt,
    serverNow: Date.now(),
    inviteUrl: `${room.inviteBase}/?room=${room.code}`,
    inviteMode: room.inviteMode,
    lanMode: room.inviteMode === 'lan',
  };
}

function sendEvent(room, player) {
  const targets = connections.get(player.id);
  if (!targets || targets.size === 0) return;
  const payload = `event: state\ndata: ${JSON.stringify(stateFor(room, player))}\n\n`;
  for (const res of targets) {
    if (!res.writableEnded) res.write(payload);
  }
}

function broadcast(room) {
  room.updatedAt = Date.now();
  for (const player of room.players) sendEvent(room, player);
}

function playerFromRequest(room, payload) {
  const token = String(payload.token || '');
  return room.players.find((candidate) => {
    const a = Buffer.from(candidate.token);
    const b = Buffer.from(token);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}

function resolveRound(room) {
  clearTimer(room, 'botMove');
  const [first, second] = room.players;
  const a = first.choice;
  const b = second.choice;

  if (a === b) {
    room.roundWinnerId = null;
  } else if (BEATS[a] === b) {
    room.roundWinnerId = first.id;
    first.size += SIZE_STEP;
    second.size = Math.max(ELIMINATION_SIZE, second.size - SIZE_STEP);
  } else {
    room.roundWinnerId = second.id;
    second.size += SIZE_STEP;
    first.size = Math.max(ELIMINATION_SIZE, first.size - SIZE_STEP);
  }

  if (room.roundWinnerId) {
    const smallest = room.players.find((player) => player.id !== room.roundWinnerId);
    if (smallest && smallest.size <= ELIMINATION_SIZE) {
      room.matchWinnerId = room.roundWinnerId;
    }
  }

  room.phase = 'reveal';
  room.roundEndsAt = Date.now() + REVEAL_MS;
  room.phaseEndsAt = room.roundEndsAt;

  setPhaseTimer(room, 'phase', REVEAL_MS, () => {
    if (room.phase !== 'reveal') return;
    if (room.matchWinnerId) {
      room.phase = 'finished';
      room.roundEndsAt = null;
      room.phaseEndsAt = null;
    } else {
      room.round += 1;
      room.phase = 'playing';
      room.roundWinnerId = null;
      room.roundEndsAt = null;
      room.phaseEndsAt = null;
      for (const player of room.players) player.choice = null;
      if (room.mode === 'pve') scheduleBotMove(room);
    }
    broadcast(room);
  });
}

function handleAction(payload) {
  const code = normalizeCode(payload.code);
  const room = rooms.get(code);
  if (!room) return { status: 404, body: { error: '这个猫窝已经打烊啦' } };
  const player = playerFromRequest(room, payload);
  if (!player) return { status: 403, body: { error: '身份已失效，请重新加入' } };

  switch (payload.type) {
    case 'move': {
      if (room.phase !== 'playing') {
        return { status: 409, body: { error: '现在还不能出招' } };
      }
      if (!MOVES.has(payload.move)) {
        return { status: 400, body: { error: '不认识这个招式' } };
      }
      if (player.choice) {
        return { status: 409, body: { error: '这一回合已经出过招啦' } };
      }
      player.choice = payload.move;
      if (room.players.length === 2 && room.players.every((candidate) => candidate.choice)) {
        resolveRound(room);
      }
      broadcast(room);
      return { status: 200, body: { ok: true } };
    }

    case 'rematch': {
      if (room.phase !== 'finished') {
        return { status: 409, body: { error: '这局还没结束' } };
      }
      player.rematchReady = true;
      if (room.mode === 'pve') {
        const bot = room.players.find((candidate) => candidate.isBot);
        if (bot) bot.rematchReady = true;
      }
      if (room.players.length === 2 && room.players.every((candidate) => candidate.rematchReady)) {
        resetMatch(room);
        beginStartingPhase(room);
      }
      broadcast(room);
      return { status: 200, body: { ok: true } };
    }

    case 'leave': {
      leaveRoom(room, player);
      return { status: 200, body: { ok: true } };
    }

    default:
      return { status: 400, body: { error: '未知操作' } };
  }
}

function leaveRoom(room, player) {
  clearTimer(room, 'offline:' + player.id);
  clearTimer(room, 'botMove');
  const index = room.players.indexOf(player);
  if (index === -1) return;

  if (room.mode === 'pve') {
    for (const res of connections.get(player.id) || []) res.end();
    connections.delete(player.id);
    clearTimer(room, 'phase');
    rooms.delete(room.code);
    return;
  }

  for (const res of connections.get(player.id) || []) res.end();
  connections.delete(player.id);
  room.players.splice(index, 1);

  if (room.players.length === 0) {
    clearTimer(room, 'phase');
    rooms.delete(room.code);
    return;
  }

  clearTimer(room, 'phase');
  const survivor = room.players[0];
  survivor.size = START_SIZE;
  survivor.choice = null;
  survivor.rematchReady = false;
  room.phase = 'waiting';
  room.round = 1;
  room.roundWinnerId = null;
  room.matchWinnerId = null;
  room.roundEndsAt = null;
  room.phaseEndsAt = null;
  broadcast(room);
}

function handleCreate(payload, req) {
  const code = makeCode();
  const player = createPlayer(0, payload.name);
  const base = baseUrlFor(req);
  const mode = payload.mode === 'pve' ? 'pve' : 'pvp';
  const players = [player];
  if (mode === 'pve') {
    const bot = createPlayer(1, '随机猫猫');
    bot.isBot = true;
    bot.connected = true;
    players.push(bot);
  }
  const room = {
    code,
    mode,
    players,
    phase: mode === 'pve' ? 'starting' : 'waiting',
    round: 1,
    roundWinnerId: null,
    matchWinnerId: null,
    roundEndsAt: null,
    phaseEndsAt: null,
    inviteBase: base,
    inviteMode: inviteModeFor(base),
    timers: {},
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  rooms.set(code, room);
  if (mode === 'pve') beginStartingPhase(room);
  return {
    status: 201,
    body: {
      code,
      playerId: player.id,
      token: player.token,
      inviteUrl: `${base}/?room=${code}`,
      mode,
    },
  };
}

function handleJoin(payload) {
  const code = normalizeCode(payload.code);
  if (code.length !== 4) {
    return { status: 400, body: { error: '邀请码是 4 位字母或数字' } };
  }
  const room = rooms.get(code);
  if (!room) {
    return { status: 404, body: { error: '没找到这个猫窝，检查一下邀请码' } };
  }
  if (room.mode === 'pve') {
    return { status: 409, body: { error: '这是单人练习猫窝，不能加入双人对战' } };
  }
  let player = createPlayer(1, payload.name);
  if (room.players.length < 2) {
    const lonePlayer = room.players[0];
    if (room.players.length === 1 && lonePlayer.stale && !lonePlayer.connected) {
      // The creator closed the page before anyone joined. Let the newcomer
      // inherit the same invite code as a fresh host instead of entering a
      // one-sided match against an empty chair.
      clearTimer(room, 'offline:' + lonePlayer.id);
      player = createPlayer(0, payload.name);
      player.connected = true;
      room.players = [player];
      room.phase = 'waiting';
      room.round = 1;
      room.roundWinnerId = null;
      room.matchWinnerId = null;
      room.roundEndsAt = null;
      room.phaseEndsAt = null;
      broadcast(room);
      return {
        status: 200,
        body: {
          code,
          playerId: player.id,
          token: player.token,
          inviteUrl: `${room.inviteBase}/?room=${code}`,
          reclaimed: true,
        },
      };
    }
    room.players.push(player);
  } else {
    // A disconnected player keeps their seat during the reconnect grace period.
    // After that grace period, a new player may take the empty chair with the
    // same invite code so one closed tab cannot strand the opponent forever.
    const staleIndex = room.players.findIndex((candidate) => candidate.stale && !candidate.connected);
    if (staleIndex === -1) {
      return { status: 409, body: { error: '猫窝已满，两位猫猫正在对决' } };
    }
    const oldPlayer = room.players[staleIndex];
    clearTimer(room, 'offline:' + oldPlayer.id);
    room.players[staleIndex] = player;
  }
  player.connected = true;
  resetMatch(room);
  beginStartingPhase(room);
  broadcast(room);

  return {
    status: 200,
    body: {
      code,
      playerId: player.id,
      token: player.token,
      inviteUrl: `${room.inviteBase}/?room=${code}`,
    },
  };
}

function openEvents(req, res, url) {
  const code = normalizeCode(url.searchParams.get('room'));
  const room = rooms.get(code);
  if (!room) {
    json(res, 404, { error: '这个猫窝已经打烊啦' });
    return;
  }
  const player = playerFromRequest(room, {
    token: url.searchParams.get('token') || '',
  });
  if (!player) {
    json(res, 403, { error: '身份已失效' });
    return;
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 1500\n\n');

  if (!connections.has(player.id)) connections.set(player.id, new Set());
  connections.get(player.id).add(res);
  clearTimer(room, 'offline:' + player.id);
  player.connected = true;
  player.stale = false;

  const keepalive = setInterval(() => {
    if (!res.writableEnded) res.write(': keepalive\n\n');
  }, 15000);
  if (typeof keepalive.unref === 'function') keepalive.unref();

  res.on('close', () => {
    clearInterval(keepalive);
    const set = connections.get(player.id);
    if (set) {
      set.delete(res);
      if (set.size === 0) connections.delete(player.id);
    }
    if (!rooms.has(code) || !room.players.includes(player)) return;
    if (connections.has(player.id)) return;

    setPhaseTimer(room, 'offline:' + player.id, OFFLINE_GRACE_MS, () => {
      if (!rooms.has(code) || !room.players.includes(player)) return;
      if (connections.has(player.id)) return;
      player.connected = false;
      player.stale = true;
      broadcast(room);
    });
  });

  broadcast(room);
}

function serveStatic(req, res, pathname) {
  let relative = decodeURIComponent(pathname);
  if (relative === '/') relative = '/index.html';
  const normalized = path.normalize(relative).replace(/^([/\\])+/, '');
  const filePath = path.resolve(PUBLIC_DIR, normalized);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== PUBLIC_DIR) {
    json(res, 403, { error: '禁止访问' });
    return;
  }

  fs.stat(filePath, (statError, stat) => {
    if (statError || !stat.isFile()) {
      json(res, 404, { error: '页面不存在' });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  try {
    if (req.method === 'GET' && url.pathname === '/api/events') {
      openEvents(req, res, url);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/info') {
      const baseUrl = baseUrlFor(req);
      json(res, 200, {
        baseUrl,
        inviteMode: inviteModeFor(baseUrl),
        publicAccess: inviteModeFor(baseUrl) === 'internet',
        lanAddresses: lanAddresses(),
        port: PORT,
      });
      return;
    }

    if (req.method === 'POST' && url.pathname.startsWith('/api/')) {
      const payload = await readJson(req);
      let result;
      if (url.pathname === '/api/create') result = handleCreate(payload, req);
      else if (url.pathname === '/api/join') result = handleJoin(payload);
      else if (url.pathname === '/api/action') result = handleAction(payload);
      else result = { status: 404, body: { error: '接口不存在' } };
      json(res, result.status, result.body);
      return;
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      serveStatic(req, res, url.pathname);
      return;
    }

    json(res, 405, { error: '不支持的请求方式' });
  } catch (error) {
    console.error('[server]', error);
    if (!res.headersSent) {
      json(res, error.status || 500, { error: error.status ? error.message : '服务器开了个小差' });
    } else {
      res.end();
    }
  }
});

const housekeeping = setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    const anyConnected = room.players.some((player) => connections.has(player.id));
    if (!anyConnected && now - room.updatedAt > EMPTY_ROOM_TTL_MS) {
      clearTimer(room, 'phase');
      for (const player of room.players) clearTimer(room, 'offline:' + player.id);
      rooms.delete(code);
    }
  }
}, 5 * 60 * 1000);
housekeeping.unref();

server.listen(PORT, HOST, () => {
  const addresses = lanAddresses();
  console.log('');
  console.log('  猫猫拳服务器已启动！');
  console.log(`  本机打开：http://localhost:${PORT}`);
  if (addresses.length > 0) {
    console.log('  同一 WiFi / 热点下的其他设备打开：');
    for (const address of addresses) console.log(`  http://${address}:${PORT}`);
  } else {
    console.log('  暂未发现局域网地址，请确认电脑已连接 WiFi 或热点。');
  }
  if (process.env.PUBLIC_URL) {
    console.log(`  跨网络公网入口：${process.env.PUBLIC_URL}`);
    console.log('  不同 WiFi、手机流量下的玩家都可以直接打开这个地址。');
    console.log('');
  }
  console.log('');
  console.log('  按 Ctrl+C 停止服务器。');
  console.log('');
});
