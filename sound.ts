let ctx: AudioContext | undefined;
export function audio() {
  if (ctx || !window.AudioContext) return;
  ctx = new AudioContext();
  const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
    d = b.getChannelData(0);
  let v = 0;
  for (let i = 0; i < d.length; i++) {
    v = v * 0.94 + (Math.random() - 0.5) * 0.06;
    d[i] = v * 0.35;
  }
  const n = ctx.createBufferSource();
  n.loop = true;
  n.buffer = b;
  waterGain = ctx.createGain();
  n.connect(waterGain).connect(ctx.destination);
  n.start();
  const rain = ctx.createBufferSource(),
    white = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate),
    samples = white.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  rain.buffer = white;
  rain.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 3100;
  filter.Q.value = 0.53;
  rainGain = ctx.createGain();
  rainGain.gain.value = 0;
  rain.connect(filter).connect(rainGain).connect(ctx.destination);
  rain.start();
}
export function tone(hz: number, duration = 0.23, pan = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(),
    a = ctx.createGain(),
    p = ctx.createStereoPanner();
  p.pan.value = pan;
  o.frequency.value = hz;
  o.frequency.exponentialRampToValueAtTime(
    hz * 0.65,
    ctx.currentTime + duration,
  );
  a.gain.value = 0.046;
  a.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  o.connect(a).connect(p).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + duration);
}
export function mute(pause: boolean) {
  if (ctx) void (pause ? ctx.suspend() : ctx.resume());
}
let engine: OscillatorNode | undefined, motorGain: GainNode | undefined;
let rainGain: GainNode | undefined;
let waterGain: GainNode | undefined;
export function ambience(
  speed: number,
  rain: boolean,
  under: boolean,
  rapids = 0,
) {
  if (!ctx) return;
  if (!engine) {
    engine = ctx.createOscillator();
    motorGain = ctx.createGain();
    motorGain.gain.value = 0;
    engine.type = "triangle";
    engine.connect(motorGain).connect(ctx.destination);
    engine.start();
  }
  engine.frequency.setTargetAtTime(
    42 + Math.abs(speed) * 3,
    ctx.currentTime,
    0.13,
  );
  motorGain!.gain.setTargetAtTime(speed ? 0.052 : 0, ctx.currentTime, 0.18);
  rainGain?.gain.setTargetAtTime(
    under ? 0 : (rain ? 0.035 : 0) + rapids * 0.021,
    ctx.currentTime,
    0.45,
  );
  waterGain?.gain.setTargetAtTime(
    under ? 0.28 : (rain ? 1 : 0.44) + rapids * 0.67,
    ctx.currentTime,
    0.25,
  );
}

// Short, spatialised calls leave quiet gaps between the mechanical and river cues.
let nextBird = 0,
  nextPing = 0,
  nextTick = 0;
export function riverSound(
  night: boolean,
  storm: boolean,
  under: boolean,
  payout: number,
  ping?: { angle: number; range: number },
) {
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  if (ping && now >= nextPing) {
    nextPing = now + Math.min(2, 0.32 + ping.range / 170);
    tone(ping.range < 34 ? 1200 : 720, 0.12, Math.sin(ping.angle));
  }
  if (payout > 0.08 && now >= nextTick) {
    nextTick = now + Math.max(0.032, 0.12 / (1 + payout));
    tone(360 + payout * 150, 0.043, 0.19);
  }
  if (now < nextBird || storm || under || payout > 0.1) return;
  nextBird = now + 4 + Math.random() * 9;
  const side = Math.random() * 1.6 - 0.8;
  const pitch = (night ? 310 : 1560) * (1 + Math.random() * 0.32);
  for (let i = 0; i < (night ? 2 : 3); i++) {
    const start = now + i * (night ? 0.34 : 0.16),
      o = ctx.createOscillator(),
      a = ctx.createGain(),
      p = ctx.createStereoPanner();
    o.frequency.setValueAtTime(pitch * (i === 1 ? 1.2 : 1), start);
    o.frequency.exponentialRampToValueAtTime(
      pitch * (night ? 0.59 : 1.62),
      start + 0.12,
    );
    p.pan.value = side;
    a.gain.setValueAtTime(0.00001, start);
    a.gain.exponentialRampToValueAtTime(night ? 0.013 : 0.007, start + 0.032);
    a.gain.exponentialRampToValueAtTime(0.00001, start + 0.17);
    o.connect(a).connect(p).connect(ctx.destination);
    o.start(start);
    o.stop(start + 0.18);
  }
}
