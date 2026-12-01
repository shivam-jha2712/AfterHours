function createGameAudio(button, status, slider, level) {
  const music = new Audio('/audio/moil.mp3');
  const effects = new Audio();
  music.preload = 'none';
  music.loop = true;

  effects.volume = .48;
  effects.preload = 'none';
  let previous;
  let pending = false;
  let fanfare = false;
  let musicContext, gain;
  const volumeKey = 'after-hours-music-volume';

  music.volume = .5;
  const hasNativeVolume = music.volume === .5;
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  try {
    const saved = localStorage.getItem(volumeKey);
    if (saved !== null && /^\d{1,3}$/.test(saved) && Number(saved) <= 100) slider.value = saved;
  } catch {}

  function applyVolume() {
    const value = Number(slider.value);
    const volume = value / 100 * (fanfare ? .28 : 1);
    if (hasNativeVolume) music.volume = volume;
    if (gain) gain.gain.setTargetAtTime(volume, musicContext.currentTime, .02);
    music.muted = value === 0;
    slider.parentElement.style.setProperty('--burn', value + '%');
    level.textContent = value + '%';
  }

  function enableVolumeFallback() {
    if (hasNativeVolume || !AudioEngine) return;
    if (!musicContext) {
      musicContext = new AudioEngine();
      const source = musicContext.createMediaElementSource(music);
      gain = musicContext.createGain();
      source.connect(gain);
      gain.connect(musicContext.destination);
    }
    applyVolume();
    return musicContext.resume();
  }

  slider.addEventListener('input', () => {
    applyVolume();
    try { localStorage.setItem(volumeKey, slider.value); } catch {}
  });
  applyVolume();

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
      if (music.error) music.load();
      await Promise.all([enableVolumeFallback(), music.play()]);
      status.textContent = 'Sound enabled.';
    } catch {
      music.pause();
      status.textContent = 'Sound could not start. Try enabling it again.';
    } finally {
      pending = false;
      reflect();
    }
  };
  music.addEventListener('pause', reflect);
  music.addEventListener('playing', reflect);
  music.addEventListener('error', reflect);

  function finishFanfare() {
    if (!fanfare) return;
    fanfare = false;
    applyVolume();
  }

  effects.addEventListener('ended', finishFanfare);
  effects.addEventListener('error', finishFanfare);
  effects.addEventListener('pause', finishFanfare);

  function cue(name) {
    if (music.paused || music.error) return;
    effects.src = '/audio/' + name + '.wav';
    fanfare = name.endsWith('-win');
    applyVolume();
    effects.play().catch(finishFanfare);
  }

  return {
    update(room, code) {
      const next = room && { code, phase: room.phase, round: room.round, logLength: room.log.length };
      if ((!next || (previous?.phase === 'end' && next.phase !== 'end')) && fanfare) effects.pause();
      if (next && previous?.code === code &&
          (previous.phase !== next.phase || previous.round !== next.round)) {
        const entry = room.log[0] || '';
        const eliminated = next.logLength > previous.logLength && entry.includes(' was eliminated');
        if (next.phase === 'end' && room.winner) cue(room.winner === 'Mafia' ? 'mafia-win' : 'crew-win');
        else if (eliminated) cue('elimination');
        else if (['night', 'discussion', 'vote'].includes(next.phase)) cue(next.phase);
      }
      previous = next;
    }
  };
}
