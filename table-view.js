function createTableView(viewport, canvas, status, badge, resetButton) {
  const phases = { lobby: 'Lobby', night: 'Night', discussion: 'Discussion', vote: 'Voting', end: 'Match ended' };
  let yaw = 0;
  let pitch = 0;
  let pointer;
  let seatKey = '';
  let scenePhase;
  let scene;
  let loading;
  let room;

  function look(horizontal, vertical) {
    yaw = Math.min(75, Math.max(-75, horizontal));
    pitch = Math.min(25, Math.max(-25, vertical));
    scene?.look(yaw, pitch);
  }

  function resize() {
    scene?.resize(viewport.clientWidth, viewport.clientHeight);
  }
  if (typeof ResizeObserver === 'function') new ResizeObserver(resize).observe(viewport);
  else window.addEventListener('resize', resize);

  function show(data) {
    if (scenePhase !== data.phase) {
      scene.phase(data.phase);
      scenePhase = data.phase;
    }
    const own = data.players.findIndex(player => player.id === data.me);
    const others = data.players.slice(own + 1).concat(data.players.slice(0, own));
    const key = JSON.stringify(others.map(({ id, name, avatar, alive }) => [id, name, avatar, alive]));
    if (key !== seatKey) {
      seatKey = key;
      scene.updateSeats(others);
    }
  }

  function openScene() {
    if (loading) return;
    loading = import('/table-scene-v3.js').then(({ createScene }) => {
      scene = createScene(canvas);
      resize();
      look(yaw, pitch);
      if (room) show(room);
      status.hidden = true;
    }).catch(() => {
      status.textContent = 'The 3D room could not load. You can still use the player list and game controls below.';
      resetButton.disabled = true;
    });
  }

  resetButton.onclick = () => look(0, 0);
  viewport.addEventListener('pointerdown', event => {
    if (pointer || (event.pointerType === 'mouse' && event.button !== 0)) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch };
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add('looking');
  });
  viewport.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer?.id) return;
    look(pointer.yaw + (event.clientX - pointer.x) * .29,
      pointer.pitch - (event.clientY - pointer.y) * .16);
  });
  viewport.addEventListener('lostpointercapture', event => {
    if (event.pointerId !== pointer?.id) return;
    pointer = undefined;
    viewport.classList.remove('looking');
  });
  const keys = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] };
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
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    status.textContent = 'Reconnecting the 3D room...';
    status.hidden = false;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (!scene) return;
    if (room) {
      seatKey = '';
      show(room);
    }
    resize();
    status.hidden = true;
  });

  return {
    reset() {
      room = undefined;
      look(0, 0);
      seatKey = '';
      scene?.updateSeats([]);
    },
    update(data) {
      room = data;
      const phase = phases[data.phase];
      const text = data.round > 0 && data.phase !== 'end' ? phase + ' · Round ' + data.round : phase;
      if (badge.textContent !== text) badge.textContent = text;
      if (scene) show(data);
      else openScene();
    }
  };
}
