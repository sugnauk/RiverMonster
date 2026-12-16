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
  n.connect(ctx.destination);
  n.start();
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
