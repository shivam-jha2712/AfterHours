const rate = 16000;

function track(seconds, notes) {
  const samples = new Float32Array(Math.round(seconds * rate));
  for (const [start, duration, midi, volume] of notes) {
    const frequency = 440 * 2 ** ((midi - 69) / 12);
    const offset = Math.round(start * rate);
    for (let i = 0; i < duration * rate && offset + i < samples.length; i++) {
      const t = i / rate;
      const phase = 2 * Math.PI * frequency * t;
      const envelope = Math.min(1, t / .025, (duration - t) / .09) * Math.exp(-1.8 * t);
      samples[offset + i] += (Math.sin(phase) + .24 * Math.sin(2 * phase)) * volume * envelope;
    }
  }
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples.length * 2, 40);
  for (const [i, sample] of samples.entries()) {
    wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, sample)) * 32767), 44 + i * 2);
  }
  return wav;
}

export function audioAssets() {
  const notes = [];
  const chords = [[45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 62, 65], [40, 56, 59, 64]];
  for (const [index, [bass, a, b, c]] of chords.entries()) {
    const start = index * 3;
    notes.push([start, 2, bass, .30], [start + .12, 1.2, a, .23],
      [start + .76, 1.2, c, .17], [start + 1.52, 1.3, b, .20],
      [start + 2.26, .72, a, .15]);
  }
  const motifs = {
    night: [57, 52, 45],
    elimination: [57, 48, 38],
    discussion: [55, 60, 64],
    vote: [52, 57, 52],
    end: [45, 52, 57, 64]
  };
  return {
    music: track(12, notes),
    ...Object.fromEntries(Object.entries(motifs).map(([name, riff]) => [
      name, track(1.15, riff.map((note, index) => [index * .17, .6, note, .52]))
    ]))
  };
}
