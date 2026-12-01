function createGameAudio(button) {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const preferenceKey = 'after-hours-sound';
  let wanted = false;
  let context, master, music, effects, interval;
  let nextBeat = 0;
  let beat = 0;
  let previous;

  try { wanted = localStorage.getItem(preferenceKey) === 'on'; } catch {}
  const active = () => context?.state === 'running' && wanted;
  const chords = [[45, 52, 55, 59], [41, 48, 52, 55], [43, 50, 53, 57], [40, 47, 50, 56]];
  const riffs = {
    night: [52, 48, 45],
    elimination: [45, 36, 31],
    discussion: [55, 60, 64],
    vote: [52, 57, 52],
    end: [45, 52, 57, 64]
  };

  function reflect() {
    button.textContent = active() ? 'Sound on' : 'Sound off';
    button.setAttribute('aria-pressed', String(active()));
  }

  function tone(destination, note, time, duration, volume, shape = 'sine') {
    const wave = context.createOscillator();
    const envelope = context.createGain();
    wave.type = shape;
    wave.frequency.value = 440 * 2 ** ((note - 69) / 12);
    envelope.gain.setValueAtTime(.0001, time);
    envelope.gain.exponentialRampToValueAtTime(volume, time + .035);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
    wave.connect(envelope).connect(destination);
    wave.start(time);
    wave.stop(time + duration + .02);
  }

  function fillMusic() {
    if (!active() || document.hidden) return;
    const now = context.currentTime;
    if (nextBeat < now) nextBeat = now + .04;
    while (nextBeat < now + .32) {
      const chord = chords[Math.floor(beat / 4) % chords.length];
      const position = beat % 4;
      if (position === 0) tone(music, chord[0], nextBeat, 1.5, .09);
      if (position !== 1) tone(music, chord[position] + 12, nextBeat, .95, .046, 'triangle');
      if (position === 2) tone(music, chord[1], nextBeat + .12, .7, .033);
      nextBeat += .76;
      beat++;
    }
  }

  function cue(name) {
    if (!active() || document.hidden) return;
    const start = context.currentTime + .02;
    riffs[name].forEach((note, index) => tone(effects, note, start + index * .15, .62, .12, 'triangle'));
  }

  async function sync() {
    if (!AudioEngine || !wanted) return;
    if (!context) {
      context = new AudioEngine();
      master = context.createGain();
      music = context.createGain();
      effects = context.createGain();
      music.gain.value = .42;
      effects.gain.value = .62;
      master.gain.value = .6;
      music.connect(master);
      effects.connect(master);
      master.connect(context.destination);
    }
    await context.resume();
    clearInterval(interval);
    interval = setInterval(fillMusic, 140);
    fillMusic();
    reflect();
  }

  button.disabled = !AudioEngine;
  button.onclick = async () => {
    wanted = !active();
    try { localStorage.setItem(preferenceKey, wanted ? 'on' : 'off'); } catch {}
    try {
      if (wanted) await sync();
      else {
        clearInterval(interval);
        await context?.suspend();
      }
    } catch {
      wanted = false;
    }
    reflect();
  };
  document.addEventListener('click', event => {
    if (wanted && !context && event.target !== button) sync().catch(reflect);
  });
  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    master.gain.setTargetAtTime(document.hidden ? .0001 : .6, context.currentTime, .03);
  });
  reflect();

  return {
    update(room, code) {
      const next = room && { code, phase: room.phase, round: room.round, logLength: room.log.length };
      if (next && previous?.code === code &&
          (previous.phase !== next.phase || previous.round !== next.round)) {
        const entry = room.log[0] || '';
        const eliminated = next.logLength > previous.logLength && entry.includes(' was removed. Role: ');
        if (eliminated) cue('elimination');
        else if (Object.hasOwn(riffs, next.phase)) cue(next.phase);
      }
      previous = next;
    }
  };
}

