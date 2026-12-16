export const clamp = (n: number, a: number, b: number) =>
  Math.min(b, Math.max(a, n));
export const places = [
  "Timber landing",
  "Sandbar",
  "Split fig",
  "Flooded forest",
  "Channel mouth",
  "Sheltered lake",
];
export const river = (z: number) =>
  12 * Math.sin(z / 63) + 9 * Math.sin(z / 41);
export const width = (z: number) =>
  24 + 5 * Math.cos(z / 39) + 18 * clamp((-z - 790) / 100, 0, 1);
export type Point = { x: number; z: number };
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const water = (p: Point, t: number) => ({
  depth: Math.max(0, (width(p.z) - Math.abs(p.x - river(p.z))) * 0.24),
  flow: 0.16 + 0.09 * Math.sin(p.z / 30),
  height: 0.035 * Math.sin(t * 2 + p.x * 0.6 + p.z * 0.45),
});
export const posts = [0, -165, -350, -550, -735, -944].map((z) => ({
  x: river(z),
  z,
}));
export const roots = posts.map(({ x, z }) => ({ x: x + 6, z: z - 7 }));
export const species = [
  ["Peacock bass", "#ad9a36", "Surface ambush • twitch a lure"],
  ["Tambaqui", "#526261", "Deep-bodied • try sinking bait"],
  ["Red piranha", "#c66a44", "Shoals • quick, short runs"],
  ["Silver arowana", "#b3c5ab", "Surface patrol • float"],
  ["Redtail catfish", "#594943", "Bottom feeder • strong runs"],
  ["Arapaima", "#566c54", "Watch for breaths • heavy outfit"],
];
export function population() {
  return posts.flatMap((p, i) =>
    [0, 1, 2, 3, 4, 2, ...(i === 2 || i === 5 ? [5] : [])].map((kind, j) => {
      const x =
          p.x +
          ((i === 2 || i === 5) && j === 0 ? -10 : 0) +
          [0, -9, 9, 12, -14, 10, 0][j],
        z = p.z - [11, 6, 9, 2, 12, 10, 15][j];
      return {
        id: i + "-" + j,
        kind,
        x,
        z,
        hx: x,
        hz: z,
        length:
          kind === 5
            ? i === 2
              ? 1.32
              : 2.37
            : [0.48, 0.66, 0.24, 0.72, 1][kind],
        cool: 0,
        heading: 0,
        depth: 0.2,
        alert: 0,
      };
    }),
  );
}
export type Fish = ReturnType<typeof population>[number];
export type Phase =
  "ready" | "load" | "flight" | "wait" | "inspect" | "take" | "fight" | "land";
export class Game {
  x = 0;
  z = 0;
  yaw = 0;
  t = 0;
  fish = population();
  phase: Phase = "ready";
  age = 0;
  line = 0;
  drag = 23;
  capacity = 75;
  force = 0;
  energy = 1;
  slack = 0;
  over = 0;
  wear = 0;
  reel = false;
  lift = false;
  free = false;
  auto = false;
  fast = false;
  noise = false;
  rig = 1;
  method = 0;
  style = 0;
  target?: Fish;
  hook = { x: 0, z: 0, depth: 0 };
  range = 0;
  angle = 0;
  snag?: Point;
  note = "";
  until = 0;
  records: Record<string, number> = {};
  events: string[] = [];
  get limit() {
    return [24, 46, 92][this.rig];
  }
  get preview() {
    return this.style === 0
      ? 11
      : this.style === 1
        ? 4 + 6 * Math.min(1, this.age)
        : 5 + (25 - this.rig * 2) * Math.min(1, this.age / 1.3);
  }
  say(s: string) {
    this.note = s;
    this.until = this.t + 4;
  }
  set(p: Phase) {
    this.phase = p;
    this.age = 0;
    this.events.push(p);
    if (this.events.length > 10) this.events.shift();
  }
  press() {
    if (this.phase === "ready") this.set("load");
    else this.reel = true;
  }
  up() {
    this.reel = false;
    if (this.phase === "load") {
      this.range = this.preview;
      this.angle = this.yaw;
      this.set("flight");
    }
  }
  strike() {
    if (this.phase === "take") {
      this.set("fight");
      this.energy = 1;
      this.line = dist(this, this.hook);
      this.slack = this.over = 0;
    } else if (this.phase === "inspect")
      this.reset("Too early • wait for the float to dive");
  }
  reset(reason: string) {
    if (this.target) this.target.cool = 4;
    this.say(reason);
    this.target = undefined;
    this.snag = undefined;
    this.wear = this.line = this.force = 0;
    this.reel = false;
    this.set("ready");
  }
  release() {
    if (this.phase !== "land" || !this.target) return;
    const f = this.target;
    this.records[f.id] = (this.records[f.id] || 0) + 1;
    this.reset(
      species[f.kind][0] + " released • " + Math.round(f.length * 100) + " cm",
    );
    f.cool = 9;
  }
  get canLand() {
    return (
      this.phase === "fight" &&
      this.energy < 0.18 &&
      dist(this, this.hook) < 3.3 &&
      Math.cos(
        this.yaw - Math.atan2(this.hook.x - this.x, this.z - this.hook.z),
      ) > 0.35 &&
      this.slack < 1
    );
  }
  step(dt = 1 / 60) {
    this.t += dt;
    this.age += dt;
    const h = this.hook;
    for (const f of this.fish) {
      if (f === this.target && ["fight", "land"].includes(this.phase)) continue;
      f.cool = Math.max(0, f.cool - dt);
      f.alert =
        this.noise && dist(f, this) < 20 ? 5 : Math.max(0, f.alert - dt);
      const a = this.t * 0.47 + f.hx,
        near = dist(f, h);
      const interested =
        ["wait", "inspect", "take"].includes(this.phase) &&
        (!this.target || this.target === f) &&
        !f.cool &&
        !f.alert &&
        near < (f.kind === 5 ? 10 : 6) &&
        Math.abs(f.depth - h.depth) < (f.kind === 5 ? 3 : 1.7);
      let dx = f.hx + Math.sin(a) * 2 - f.x,
        dz = f.hz + Math.cos(a) * 1.4 - f.z;
      if (f.alert) {
        dx = f.x - this.x;
        dz = f.z - this.z;
      } else if (interested) {
        dx = h.x - f.x;
        dz = h.z - f.z;
      } else if (f.cool > 3) {
        dx = f.x - this.x;
        dz = f.z - this.z;
      }
      const v = Math.min(
        Math.hypot(dx, dz),
        dt * (f.alert || f.cool > 3 ? 2 : interested ? 1.8 : 0.85),
      );
      f.heading = Math.atan2(dx, dz);
      f.x += Math.sin(f.heading) * v;
      f.z += Math.cos(f.heading) * v;
      f.x = clamp(
        f.x,
        river(f.z) - width(f.z) + 1,
        river(f.z) + width(f.z) - 1,
      );
      f.depth =
        f.kind === 5
          ? 0.04 + Math.max(0, Math.sin(this.t * 0.4)) * 1.3
          : [0.18, 1.5, 0.28, 0.1, 3.4][f.kind];
      if (interested && near < 0.38 && this.phase === "wait") {
        this.target = f;
        this.set("inspect");
      }
    }
    if (this.phase === "flight") {
      let u = Math.min(1, this.age / 0.75);
      this.line = u * this.range;
      h.x = this.x + Math.sin(this.angle) * this.line;
      h.z = this.z - Math.cos(this.angle) * this.line;
      h.depth = -4 * u * (1 - u) * 3;
      if (u === 1) {
        if (!water(h, this.t).depth)
          return this.reset("On the bank • aim for open water");
        this.set("wait");
      }
    }
    if (["wait", "inspect", "take"].includes(this.phase)) {
      const w = water(h, this.t);
      h.depth = Math.min(
        w.depth,
        this.method === 0
          ? 0.25
          : this.method === 1
            ? h.depth + dt * 1.2
            : this.reel
              ? 0.18
              : Math.min(0.9, h.depth + dt * 0.4),
      );
      h.z += w.flow * dt;
      h.x += 0.04 * dt;
      if (this.reel) {
        let r = dist(h, this);
        if (r < 1) return this.reset("Retrieved");
        h.x += ((this.x - h.x) * dt * 2) / r;
        h.z += ((this.z - h.z) * dt * 2) / r;
      }
      this.line = dist(this, h) + 0.3;
      if (this.target && dist(this.target, h) > 1.5) {
        this.target = undefined;
        this.set("wait");
      }
      if (
        this.phase === "inspect" &&
        this.age > (this.method === 2 ? 0.65 : 1.35)
      )
        this.set("take");
      if (this.phase === "take") {
        if (this.auto && this.age > 0.55) this.strike();
        else if (this.age > 3)
          this.reset("Missed take • right click as the float dives");
      }
    }
    if (this.phase !== "fight" || !this.target) return;
    const f = this.target,
      r = Math.max(0.01, dist(f, this)),
      a = Math.atan2(f.x - this.x, f.z - this.z);
    const run = Math.sin(this.age * 1.4 + f.kind) > 0.2;
    const power =
      [19, 26, 12, 23, 39, 68][f.kind] *
      (0.15 + 0.85 * this.energy) *
      (run ? 1.6 : 0.42);
    const bend =
      (run ? 0.45 * Math.sin(this.age) : -0.23) *
      (r < 3.4 ? this.energy * this.energy : 1);
    const drag = this.free ? 1 : this.drag;
    const pull = this.reel && !this.free && power < drag ? 2.1 : 0;
    this.line = Math.max(2.95, this.line - dt * pull);
    const path = this.snag ? dist(this, this.snag) + dist(f, this.snag) : r;
    this.force = clamp(
      (path - this.line + (this.lift ? 0.45 : 0)) * 54 + power,
      0,
      drag,
    );
    if (this.force >= drag)
      this.line +=
        dt *
        Math.min(
          4,
          Math.max(0, (power - drag) * 0.08 + (path - this.line) * 3),
        );
    const vel = clamp((power - this.force) * 0.14, -3, 4);
    f.x += (Math.sin(a) * vel + Math.cos(a) * bend) * dt;
    f.z += (Math.cos(a) * vel - Math.sin(a) * bend) * dt;
    f.x = clamp(
      f.x,
      river(f.z) - width(f.z) + 0.5,
      river(f.z) + width(f.z) - 0.5,
    );
    f.heading = a + (vel < 0 ? Math.PI : 0);
    f.depth = Math.max(0.03, 0.25 + 0.4 * Math.sin(this.age * 2));
    Object.assign(h, { x: f.x, z: f.z, depth: f.depth });
    this.energy = clamp(
      this.energy -
        dt *
          (this.fast ? 4 : 1) *
          (this.force > 4 || (r < 3.3 && this.reel && !this.free)
            ? f.kind === 5
              ? 0.012
              : 0.085
            : -0.03),
      0,
      1,
    );
    this.slack = this.line > r + 2 ? this.slack + dt : 0;
    this.over = this.force > this.limit ? this.over + dt : 0;
    this.snag = roots.find((o) => dist(this, o) + dist(o, f) - r < 0.09);
    this.wear += this.snag ? dt : 0;
    if (this.line >= this.capacity) this.reset("Spool empty • increase drag");
    else if (this.over > 0.45)
      this.reset("Overload • lower drag or borrow heavier line");
    else if (this.slack > 3) this.reset("Slack line • reel sooner");
    else if (this.wear > 8)
      this.reset("Root abrasion • move sideways to clear");
  }
}
