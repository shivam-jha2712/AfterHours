const lifetime = 8 * 60 * 60 * 1000;
const inactiveAfter = 30_000;
const heartbeatInterval = 8_000;
const phaseSeconds = { night: 20, discussion: 30, vote: 35, end: 0 };
const defaultOptionalRoles = { jester: true, sheriff: true };
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const roleInfo = {
  Mafia: 'At night, choose one player to eliminate. If the Mafia ties on a target, nobody is eliminated.',
  Medic: 'At night, choose one player to protect from the Mafia. You can protect yourself.',
  Jester: 'Act like Mafia and try to get eliminated. If you are eliminated in play, you win on your own.',
  Sheriff: 'You can shoot one suspect during Discussion or Voting. Hit Mafia to win for the Crew team. Hit anyone else and you are eliminated.'
};

function normalizeOldMatch(room) {
  for (const player of room.players) {
    if (player.role === 'Saboteur') player.role = 'Mafia';
    if (player.role === 'Crew' || player.role === 'Analyst') delete player.role;
  }
  if (room.winner === 'Spies') room.winner = 'Mafia';
  room.log = room.log.map(entry => entry
    .replace(/( was eliminated) \(Medic\)\.$/, '$1.')
    .replace(/( was removed)\. Role: Medic\.$/, '$1.'));
}
function canChat(room, player) {
  return room.phase === 'lobby' || room.phase === 'end' ||
    (player.alive && ['discussion', 'vote'].includes(room.phase));
}

function canShoot(room, player) {
  return player.role === 'Sheriff' && player.alive && ['discussion', 'vote'].includes(room.phase);
}

function mafiaCount(room) {
  return room.mafiaCount ?? (room.players.length > 8 ? 2 : 1);
}

function minimumPlayers(room) {
  // Crew must begin with more players than Mafia.
  return Math.max(4, 2 * mafiaCount(room) + 1);
}

function isInactive(player, now) {
  return now - player.lastSeen >= inactiveAfter;
}

function snapshot(room, me) {
  const now = Date.now();
  const canSeeMafia = p => p.role === 'Mafia' &&
    (room.phase === 'end' || !p.alive || me.role === 'Mafia');
  const { phase, round, ends, log, winner, winnerName, winReason } = room;
  return {
    phase, round, ends, log, winner, winnerName, winReason, host: room.host === me.id,
    mafiaCount: mafiaCount(room), minimumPlayers: minimumPlayers(room),
    optionalRoles: room.optionalRoles ?? defaultOptionalRoles,
    chat: room.chat || [], canChat: canChat(room, me), avatar: me.avatar ?? 0,
    me: me.id, role: me.role, instruction: roleInfo[me.role], alive: me.alive,
    acted: Boolean(room.actions[me.id]), canShoot: canShoot(room, me),
    players: room.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? 0, alive: p.alive, inactive: isInactive(p, now),
      role: canSeeMafia(p) ? p.role : undefined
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

function setPhase(room, phase) {
  room.phase = phase;
  room.ends = Date.now() + phaseSeconds[phase] * 1000;
  room.actions = Object.create(null);
}

function finishMatch(room, winner) {
  room.winner = winner;
  setPhase(room, 'end');
}

function checkWin(room) {
  const living = room.players.filter(p => p.alive);
  const mafia = living.filter(p => p.role === 'Mafia').length;
  if (mafia && mafia < living.length - mafia) return false;
  finishMatch(room, mafia ? 'Mafia' : 'Crew');
  return true;
}

function eliminate(room, player, note = '') {
  player.alive = false;
  if (player.role === 'Jester') {
    room.log.unshift(player.name + ' was eliminated and won as the Jester.');
    room.winnerName = player.name;
    finishMatch(room, 'Jester');
    return;
  }
  const reveal = player.role === 'Mafia' ? ' (Mafia)' : '';
  room.log.unshift(player.name + ' was eliminated' + reveal + note + '.');
}

function clearActionsFor(room, id) {
  delete room.actions[id];
  for (const [actor, selection] of Object.entries(room.actions)) {
    if (selection === id) delete room.actions[actor];
  }
}

function advance(room) {
  const find = id => room.players.find(p => p.id === id);
  const actions = Object.entries(room.actions).filter(([, target]) => target !== null);
  const targets = role => actions.filter(([actor]) => find(actor).role === role).map(([, target]) => target);
  if (room.phase === 'night') {
    const target = find(choose(targets('Mafia')));
    const protectedIds = targets('Medic');
    if (target && !protectedIds.includes(target.id)) eliminate(room, target);
    else room.log.unshift('Everyone survived the night.');
    if (room.phase !== 'end' && !checkWin(room)) setPhase(room, 'discussion');
  } else if (room.phase === 'discussion') {
    setPhase(room, 'vote');
  } else if (room.phase === 'vote') {
    const target = find(choose(actions.map(([, id]) => id)));
    if (target) eliminate(room, target);
    else room.log.unshift('The vote had no winner. Everyone stays.');
    if (room.phase !== 'end' && !checkWin(room)) {
      room.round++;
      setPhase(room, 'night');
    }
  }
}

function closeVotingIfReady(room) {
  if (room.phase === 'vote' && room.players.every(p => !p.alive || room.actions[p.id])) {
    advance(room);
  }
}

function start(room) {
  const count = room.players.length;
  const roles = Array(mafiaCount(room)).fill('Mafia');
  const { jester, sheriff } = room.optionalRoles ?? defaultOptionalRoles;
  roles.push('Medic');
  if (sheriff) roles.push('Sheriff');
  if (jester) roles.push('Jester');
  while (roles.length < count) roles.push(undefined);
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
  room.players.forEach((p, i) => {
    p.role = roles[i];
    p.alive = true;
  });
  room.round = 1;
  room.log = [];
  delete room.clues;
  room.winner = null;
  delete room.winnerName;
  delete room.winReason;
  setPhase(room, 'night');
}

function player(name, avatar) {
  return { name, avatar, id: crypto.randomUUID(), token: crypto.randomUUID(), alive: true, lastSeen: Date.now() };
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
    const { jester = defaultOptionalRoles.jester, sheriff = defaultOptionalRoles.sheriff } = body;
    if (typeof jester !== 'boolean' || typeof sheriff !== 'boolean') {
      return json({ error: 'Choose whether to enable the Jester and Sheriff.' }, 400);
    }
    const selected = body.mafiaCount ?? null;
    if (selected !== null && ![1, 2, 3].includes(selected)) {
      return json({ error: 'Choose Auto, 1, 2, or 3 Mafia members.' }, 400);
    }
    const me = player(name, avatar);
    const room = { players: [me], host: me.id, mafiaCount: selected, optionalRoles: { jester, sheriff }, phase: 'lobby', round: 0, ends: 0, actions: {}, log: [] };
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
    normalizeOldMatch(room);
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
    const now = Date.now();
    for (const p of room.players) {
      if (p.lastSeen === undefined) {
        p.lastSeen = now;
        changed = true;
      }
    }
    if (now - me.lastSeen >= heartbeatInterval) {
      me.lastSeen = now;
      changed = true;
    }
    if (['night', 'discussion', 'vote'].includes(room.phase) && Date.now() >= room.ends) {
      advance(room);
      changed = true;
    }
    if (action === 'kick') {
      if (room.host !== me.id) return json({ error: 'Only the host can remove players.' }, 403);
      const member = room.players.find(p => p.id === target && p.id !== room.host);
      if (!member || !isInactive(member, now)) {
        return json({ error: 'That player is no longer eligible to be removed.' }, 409);
      }
      room.players = room.players.filter(p => p.id !== member.id);
      clearActionsFor(room, member.id);
      room.log.unshift(member.name + ' was removed for inactivity.');
      if (['night', 'discussion', 'vote'].includes(room.phase) && !checkWin(room)) closeVotingIfReady(room);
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
      if (room.host !== me.id || !['lobby', 'end'].includes(room.phase)) {
        return json({ error: 'Only the host can start a match from the lobby or results.' }, 409);
      }
      const required = minimumPlayers(room);
      if (room.players.length < required) {
        return json({ error: 'This Mafia setting needs at least ' + required + ' players.' }, 409);
      }
      start(room);
      changed = true;
    }
    if (action === 'shoot') {
      if (!canShoot(room, me) || phase !== room.phase || round !== room.round) {
        return json({ error: 'The Sheriff can only shoot during live discussion or voting.' }, 409);
      }
      const suspect = room.players.find(p => p.id === target && p.id !== me.id && p.alive);
      if (!suspect) return json({ error: 'Choose another player who is still in.' }, 409);
      if (suspect.role === 'Mafia') {
        eliminate(room, suspect, ' by the Sheriff');
        room.winReason = 'sheriff-shot';
        finishMatch(room, 'Crew');
      } else {
        eliminate(room, me, ' after shooting an innocent player');
        clearActionsFor(room, me.id);
        if (!checkWin(room)) closeVotingIfReady(room);
      }
      changed = true;
    }
    if (action === 'pick' && phase === room.phase && round === room.round && me.alive) {
      const other = room.players.find(p => p.id === target && p.alive);
      const allowed = other && (room.phase === 'vote' ? other.id !== me.id :
        room.phase === 'night' && (me.role === 'Medic' || (me.role === 'Mafia' && other.role !== 'Mafia')));
      if (!allowed || room.actions[me.id]) return json({ error: 'That choice is unavailable.' }, 409);
      room.actions[me.id] = target;
      closeVotingIfReady(room);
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
    if (path === '/') return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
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
