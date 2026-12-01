function createTableView(viewport, seats, badge, resetButton) {
  const phases = { lobby: 'Lobby', night: 'Night', discussion: 'Discussion', vote: 'Voting', end: 'Match ended' };
  let yaw = 0;
  let pitch = 0;
  let pointer;
  let seatKey = '';

  function look(horizontal, vertical) {
    yaw = Math.min(27, Math.max(-27, horizontal));
    pitch = Math.min(12, Math.max(-12, vertical));
    viewport.style.setProperty('--look-x', yaw + 'deg');
    viewport.style.setProperty('--look-y', pitch + 'deg');
    viewport.style.setProperty('--look-shift', -yaw * 1.15 + 'px');
    viewport.style.setProperty('--look-height', pitch * .75 + 'px');
  }

  function resize() {
    if (!viewport.clientWidth) return;
    viewport.style.setProperty('--table-scale', Math.min(1.12, Math.max(.48, viewport.clientWidth / 875)));
  }
  if (typeof ResizeObserver === 'function') new ResizeObserver(resize).observe(viewport);
  else window.addEventListener('resize', resize);

  resetButton.onclick = () => look(0, 0);
  viewport.addEventListener('pointerdown', event => {
    if (pointer || (event.pointerType === 'mouse' && event.button !== 0)) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch };
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add('looking');
  });
  viewport.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer?.id) return;
    look(pointer.yaw + (event.clientX - pointer.x) * .19,
      pointer.pitch - (event.clientY - pointer.y) * .13);
  });
  viewport.addEventListener('lostpointercapture', event => {
    if (event.pointerId !== pointer?.id) return;
    pointer = undefined;
    viewport.classList.remove('looking');
  });
  const keys = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] };
  viewport.addEventListener('keydown', event => {
    if (event.key === 'Home') {
      event.preventDefault();
      look(0, 0);
    } else if (Object.hasOwn(keys, event.key)) {
      event.preventDefault();
      const [x, y] = keys[event.key];
      look(yaw + x, pitch + y);
    }
  });

  return {
    reset() {
      look(0, 0);
      seatKey = '';
      seats.replaceChildren();
    },
    update(room, portrait) {
      resize();
      viewport.dataset.phase = room.phase;
      const phase = phases[room.phase];
      const text = room.round > 0 && room.phase !== 'end' ? phase + ' · Round ' + room.round : phase;
      if (badge.textContent !== text) badge.textContent = text;

      // Rotate join order so every browser places its own seat at the near edge.
      const own = room.players.findIndex(player => player.id === room.me);
      const others = room.players.slice(own + 1).concat(room.players.slice(0, own));
      const key = JSON.stringify(others.map(({ id, name, avatar, alive }) => [id, name, avatar, alive]));
      if (key === seatKey) return;
      seatKey = key;
      seats.replaceChildren(...others.map((player, index) => {
        const angle = 2 * Math.PI * (index + 1) / (others.length + 1);
        const x = Math.sin(angle) * 335;
        const z = Math.cos(angle) * 186;
        const seat = document.createElement('div');
        seat.className = 'table-seat';
        seat.classList.toggle('seat-out', !player.alive);
        seat.style.transform = 'translate3d(' + x + 'px, 0, ' + z + 'px)';
        const chair = document.createElement('div');
        chair.className = 'table-chair';
        const name = document.createElement('span');
        name.className = 'table-name';
        name.textContent = player.name;
        seat.append(chair, portrait(player.avatar), name);
        return seat;
      }));
      viewport.classList.toggle('crowded', others.length > 9);
    }
  };
}
