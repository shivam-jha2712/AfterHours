function createGameAudio(button, status) {
  const music = new Audio('/audio/moil.mp3');
  const effects = new Audio();
  music.preload = 'none';
  music.loop = true;
  music.volume = .5;
  effects.volume = .48;
  effects.preload = 'none';
  let previous;
  let pending = false;

  function reflect() {
    if (pending) return;
    const playing = !music.paused && !music.error;
    button.textContent = playing ? 'Mute sound' : 'Enable sound';
    button.setAttribute('aria-pressed', String(playing));
  }

  button.onclick = async () => {
    if (pending) return;
    if (!music.paused) {
      music.pause();
      effects.pause();
      status.textContent = 'Sound muted.';
      reflect();
      return;
    }
    pending = true;
    button.textContent = 'Starting sound...';
    status.textContent = '';
    try {
      music.muted = false;
      if (music.error) music.load();
      await music.play();
      status.textContent = 'Sound enabled.';
    } catch {
      status.textContent = 'Sound could not start. Try enabling it again.';
    } finally {
      pending = false;
      reflect();
    }
  };
  music.addEventListener('pause', reflect);
  music.addEventListener('playing', reflect);
  music.addEventListener('error', reflect);

  function cue(name) {
    if (music.paused || music.error) return;
    effects.src = '/audio/' + name + '.wav';
    effects.play().catch(() => {});
  }

  return {
    update(room, code) {
      const next = room && { code, phase: room.phase, round: room.round, logLength: room.log.length };
      if (next && previous?.code === code &&
          (previous.phase !== next.phase || previous.round !== next.round)) {
        const entry = room.log[0] || '';
        const eliminated = next.logLength > previous.logLength && entry.includes(' was removed. Role: ');
        if (eliminated) cue('elimination');
        else if (['night', 'discussion', 'vote', 'end'].includes(next.phase)) cue(next.phase);
      }
      previous = next;
    }
  };
}


