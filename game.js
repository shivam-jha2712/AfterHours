const lifetime = 8 * 60 * 60 * 1000;
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const roleLabel = role => role === 'Saboteur' ? 'Spy' : role;
const roleInfo = {
  Saboteur: 'Pick one player outside your team to remove tonight. If the Spies tie on a target, nobody is removed.',
  Analyst: 'Investigate one player each night. Only you see the result.',
  Medic: 'Protect one player from the Spies tonight. You can choose yourself.',
  Crew: 'Wait during the night. Discuss what happened during the day and vote out the Spies.'
};

function canChat(room, player) {
  return room.phase === 'lobby' || room.phase === 'end' ||
    (player.alive && ['discussion', 'vote'].includes(room.phase));
}

function snapshot(room, me) {
  const canSeeRole = p => room.phase === 'end' || !p.alive || (me.role === 'Saboteur' && p.role === me.role);
  const { phase, round, ends, log, winner } = room;
  return {
    phase, round, ends, log, winner, host: room.host === me.id,
    chat: room.chat || [], canChat: canChat(room, me), avatar: me.avatar ?? 0,
    me: me.id, role: me.role, roleLabel: roleLabel(me.role), instruction: roleInfo[me.role], alive: me.alive,
    acted: Object.hasOwn(room.actions, me.id), clue: room.clues[me.id],
    players: room.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? 0, alive: p.alive,
      role: canSeeRole(p) ? p.role : undefined,
      roleLabel: canSeeRole(p) ? roleLabel(p.role) : undefined
    }))
  };
}

function choose(ids) {
  const counts = new Map();
  for (const id of ids) counts.set(id, (counts.get(id) || 0) + 1);
  const max = Math.max(0, ...counts.values());
  const leaders = [...counts].filter(([, count]) => count === max);
  return leaders.length === 1 ? leaders[0][0] : null;
}

function setPhase(room, phase, seconds) {
  room.phase = phase;
  room.ends = Date.now() + seconds * 1000;
  room.actions = Object.create(null);
}

function checkWin(room) {
  const living = room.players.filter(p => p.alive);
  const sabotage = living.filter(p => p.role === 'Saboteur').length;
  if (sabotage && sabotage < living.length - sabotage) return false;
  room.winner = sabotage ? 'Spies' : 'Crew';
  setPhase(room, 'end', 0);
  return true;
}

function eliminate(room, player) {
  player.alive = false;
  return player.name + ' was removed. Role: ' + roleLabel(player.role) + '.';
}

function advance(room) {
  const find = id => room.players.find(p => p.id === id);
  const actions = Object.entries(room.actions);
  const targets = role => actions.filter(([actor]) => find(actor).role === role).map(([, target]) => target);
  if (room.phase === 'night') {
    const target = find(choose(targets('Saboteur')));
    const protectedIds = targets('Medic');
    for (const [actor, id] of actions) {
      if (find(actor).role === 'Analyst' && find(id)) {
        const subject = find(id);
        room.clues[actor] = 'Round ' + room.round + ': ' + subject.name + (subject.role === 'Saboteur' ? ' is a Spy.' : ' is on the crew.');
      }
    }
    room.log.unshift(target && !protectedIds.includes(target.id) ? eliminate(room, target) : 'Everyone survived the night.');
    if (!checkWin(room)) setPhase(room, 'discussion', 75);
  } else if (room.phase === 'discussion') {
    setPhase(room, 'vote', 35);
  } else if (room.phase === 'vote') {
    const target = find(choose(actions.map(([, id]) => id)));
    room.log.unshift(target ? eliminate(room, target) : 'The vote had no winner. Everyone stays.');
    if (!checkWin(room)) {
      room.round++;
      setPhase(room, 'night', 45);
    }
  }
}

function start(room) {
  const count = room.players.length;
  const roles = Array(Math.max(1, Math.floor(count / 4))).fill('Saboteur');
  roles.push('Medic');
  while (roles.length < count) roles.push('Crew');
  const rng = new Uint32Array(1);
  for (let i = roles.length - 1; i > 0; i--) {
    const positions = i + 1;
    const limit = Math.floor(2 ** 32 / positions) * positions;
    let draw;
    do {
      draw = crypto.getRandomValues(rng)[0];
    } while (draw >= limit);
    const j = draw % positions;
    [roles[i], roles[j]] = [roles[j], roles[i]];
  }
  room.players.forEach((p, i) => { p.role = roles[i]; p.alive = true; });
  room.round = 1;
  room.log = [];
  room.clues = {};
  room.winner = null;
  setPhase(room, 'night', 45);
}

function player(name, avatar) {
  return { name, avatar, id: crypto.randomUUID(), token: crypto.randomUUID(), alive: true };
}

async function api(request, db) {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (request.headers.get('Origin') && request.headers.get('Origin') !== new URL(request.url).origin) {
    return json({ error: 'Invalid origin.' }, 403);
  }
  const raw = await request.text();
  if (raw.length > 2048) return json({ error: 'Request too large.' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: 'Invalid request.' }, 400); }
  if (!body || typeof body !== 'object') return json({ error: 'Invalid request.' }, 400);
  const { action, code, token, target, phase, round } = body;
  const avatar = Number.isInteger(body.avatar) && body.avatar >= 0 && body.avatar < 16 ? body.avatar : 0;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (['create', 'join'].includes(action) && (!name || name.length > 24)) return json({ error: 'Enter a nickname of 1 to 24 characters.' }, 400);
  if (action === 'create') {
    const me = player(name, avatar);
    const room = { players: [me], host: me.id, phase: 'lobby', round: 0, ends: 0, actions: {}, clues: {}, log: [] };
    for (let i = 0; i < 16; i++) {
      const pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0');
      const created = await db.prepare('INSERT INTO rooms (code, expires, state) VALUES (?, ?, ?) ON CONFLICT(code) DO UPDATE SET expires = excluded.expires, state = excluded.state, version = rooms.version + 1 WHERE rooms.expires <= ?')
        .bind(pin, Date.now() + lifetime, JSON.stringify(room), Date.now()).run();
      if (created.meta.changes) return json({ code: pin, token: me.token, state: snapshot(room, me) });
    }
    return json({ error: 'All rooms are busy. Try again.' }, 503);
  }
  if (typeof code !== 'string' || !/^\d{4}$/.test(code)) return json({ error: 'Enter the 4-digit room code.' }, 400);
  for (let i = 0; i < 12; i++) {
    const row = await db.prepare('SELECT version, state FROM rooms WHERE code = ? AND expires > ?').bind(code, Date.now()).first();
    if (!row) return json({ error: 'Room expired or code was incorrect.' }, 404);
    const room = JSON.parse(row.state);
    let me = room.players.find(p => p.token === token);
    let changed = false;
    if (action === 'join' && !me) {
      if (room.phase !== 'lobby' || room.players.length >= 16) return json({ error: 'This room is full or already playing.' }, 409);
      if (room.players.some(p => p.name.toLowerCase() === name.toLowerCase())) return json({ error: 'Choose a different nickname.' }, 409);
      me = player(name, avatar);
      room.players.push(me);
      changed = true;
    }
    if (!me) return json({ error: 'Your seat could not be restored.' }, 403);
    if (['night', 'discussion', 'vote'].includes(room.phase) && Date.now() >= room.ends) {
      advance(room);
      changed = true;
    }
    if (action === 'chat') {
      if (!canChat(room, me)) return json({ error: 'Chat is currently read-only for you.' }, 409);
      const message = typeof body.message === 'string' ? body.message.trim().replace(/\s+/g, ' ') : '';
      if (!message || message.length > 220) return json({ error: 'Enter a message of 1 to 220 characters.' }, 400);
      const now = Date.now();
      if (now - (me.lastChat || 0) < 1500) return json({ error: 'Wait a moment before sending another message.' }, 429);
      me.lastChat = now;
      room.chat = (room.chat || []).slice(-29);
      room.chat.push({ id: crypto.randomUUID(), player: me.id, name: me.name, avatar: me.avatar ?? 0, message });
      changed = true;
    }
    if (action === 'start') {
      if (room.host !== me.id || !['lobby', 'end'].includes(room.phase) || room.players.length < 4) {
        return json({ error: 'The host can start with 4 to 16 players.' }, 409);
      }
      start(room);
      changed = true;
    }
    if (action === 'pick' && phase === room.phase && round === room.round && me.alive) {
      const other = room.players.find(p => p.id === target && p.alive);
      const allowed = other && (room.phase === 'vote' ? other.id !== me.id :
        room.phase === 'night' && (me.role === 'Medic' || (me.role === 'Analyst' && other.id !== me.id) ||
          (me.role === 'Saboteur' && other.role !== 'Saboteur')));
      if (!allowed || Object.hasOwn(room.actions, me.id)) return json({ error: 'That choice is unavailable.' }, 409);
      room.actions[me.id] = target;
      changed = true;
    }
    if (changed) {
      const result = await db.prepare('UPDATE rooms SET state = ?, version = version + 1 WHERE code = ? AND version = ?')
        .bind(JSON.stringify(room), code, row.version).run();
      if (!result.meta.changes) continue;
    }
    return json({ code, token: me.token, state: snapshot(room, me) });
  }
  return json({ error: 'The room is busy. Try again.' }, 503);
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/') return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    if (Object.hasOwn(assets, path)) {
      const { type, data } = assets[path];
      const bytes = Uint8Array.from(atob(data), character => character.charCodeAt(0));
      const headers = new Headers({ 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' });
      if (type.startsWith('audio/')) {
        headers.set('Accept-Ranges', 'bytes');
        const requested = request.headers.get('Range');
        if (requested) {
          const match = /^bytes=(\d*)-(\d*)$/.exec(requested);
          const start = match?.[1] ? Number(match[1]) : Math.max(0, bytes.length - Number(match?.[2]));
          const end = match?.[1] && match[2] ? Math.min(bytes.length - 1, Number(match[2])) : bytes.length - 1;
          if (!match || !Number.isSafeInteger(start) || start > end) {
            headers.set('Content-Range', 'bytes */' + bytes.length);
            return new Response(null, { status: 416, headers });
          }
          headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + bytes.length);
          headers.set('Content-Length', end - start + 1);
          return new Response(request.method === 'HEAD' ? null : bytes.slice(start, end + 1), { status: 206, headers });
        }
      }
      headers.set('Content-Length', bytes.length);
      return new Response(request.method === 'HEAD' ? null : bytes, { headers });
    }
    if (path !== '/api') return new Response('Not found', { status: 404 });
    try { return await api(request, env.DB); }
    catch (error) {
      console.error(error);
      return json({ error: 'The game server is temporarily unavailable.' }, 500);
    }
  }
};








