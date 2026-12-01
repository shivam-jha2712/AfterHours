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
  const motifs = {
    night: [57, 52, 45],
    elimination: [57, 48, 38],
    discussion: [55, 60, 64],
    vote: [52, 57, 52]
  };
  const cues = Object.fromEntries(Object.entries(motifs).map(([name, riff]) => [
      name, track(1.15, riff.map((note, index) => [index * .17, .6, note, .52]))
    ]));
  cues['crew-win'] = track(4.9, [
    [0,.9,48,.28],[0,.9,60,.33],[.27,.9,64,.36],[.54,.9,67,.40],[.83,1.2,72,.45],
    [1.12,1.2,53,.27],[1.12,.98,69,.34],[1.48,.85,72,.36],[1.85,1,74,.43],
    [2.20,2.5,48,.25],[2.20,2.4,64,.25],[2.34,2.1,67,.27],[2.5,2.22,76,.43]
  ]);
  cues['mafia-win'] = track(5.1, [
    [0,1.4,36,.42],[.18,1.22,55,.31],[.65,1.1,54,.36],[1.12,1.17,49,.42],
    [1.56,1.82,37,.35],[1.74,.93,56,.32],[2.06,.93,53,.36],[2.41,1.5,48,.43],
    [2.65,2.25,36,.43],[2.86,1.8,43,.28],[3.02,1.85,51,.34],[3.26,1.55,54,.28]
  ]);
  return cues;
}
