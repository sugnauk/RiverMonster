import { Expedition } from "./expedition.ts";
import { Duel } from "./duel.ts";
import { quarry } from "./tracking.ts";
import { Career, regions, rankAt, roll, colourForm } from "./atlas.ts";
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
// Fixed habitat geometry is shared by the boat, fishing line and renderer.
export const timber = Array.from({ length: 16 }, (_, i) => ({
  x: roots[3].x + 1.5 + (i % 4) * 3 + Math.sin(i * 13),
  z: roots[3].z - 12 + Math.floor(i / 4) * 7 + Math.cos(i * 7) * 2,
}));
export const cover = [...roots, ...timber];
export function boatBlocked(p: Point) {
  return cover.some((r) => dist(r, p) < 1.6);
}
export function breathDepth(t: number, lake: boolean) {
  // Each patrol has a separate rhythm. Their windows periodically overlap.
  const phase =
    t * (lake ? 0.34 : 0.415) +
    (lake ? 1.45 : 0) +
    0.34 * Math.sin(t * (lake ? 0.21 : 0.13));
  return 0.025 + Math.max(0, Math.sin(phase) + 0.36) * 1.08;
}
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
        rank: 0,
        form: "",
        x,
        z,
        hx: x,
        hz: z,
        length:
          kind === 5
            ? i === 2
              ? 1.32
              : 2.37
            : Math.round(
                [48, 66, 24, 72, 100][kind] *
                  (i === 0 ? 1 : 0.82 + ((i * 17 + j * 11) % 41) / 100),
              ) / 100,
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
  expedition = new Expedition();
  fish = population();
  tour = new Career();
  amazon = this.fish;
  velocity = 0;
  duel = new Duel();
  get hunting() {
    return this.tour.region === 1 && !this.fast && !this.practice;
  }
  get runSite() {
    return [3, 2, 5][
      (Math.floor(roll(this.tour.seed) * 3) + this.tour.current.escapes) % 3
    ];
  }
  get wake() {
    const p = posts[this.runSite];
    const a =
      (roll(this.tour.seed + this.tour.current.escapes + 78) - 0.5) * 0.84;
    return { x: p.x + Math.sin(a) * 14, z: p.z - Math.cos(a) * 14 };
  }
  get scent() {
    if (!this.tour.current.solved)
      return "I · Identify the hunter from two clues";
    const d = dist(this, this.wake);
    if (d > 38)
      return this.z > this.wake.z
        ? "Shattered baitfish drifting from upstream · I"
        : "Fresh scales below this reach · I";
    if (this.noise || this.trophy.alert > 0)
      return "Motor spooked the shoal · coast quietly";
    if (
      this.method !== 2 ||
      (this.bait !== 4 && !(this.tour.supplied && this.bait === 0)) ||
      this.rig !== 2
    )
      return "Fit a heavy lure and minnow · I";
    const a = Math.atan2(this.wake.x - this.x, this.z - this.wake.z) - this.yaw;
    if (this.phase === "ready" || this.phase === "load")
      return (
        "Baitfish scattering " +
        (Math.abs(Math.sin(a)) < 0.1 && Math.cos(a) > 0
          ? "ahead"
          : Math.sin(a) < 0
            ? "left"
            : "right") +
        " · cast beyond the boil"
      );
    if (dist(this.hook, this.wake) > 5)
      return "Outside the feeding lane · retrieve";
    return this.chase > 0
      ? "Following · stop reeling"
      : "Twitch the lure, then pause";
  }
  get bearingError() {
    if (!this.target) return 0;
    const a =
      Math.atan2(this.target.x - this.x, this.z - this.target.z) - this.yaw;
    return Math.atan2(Math.sin(a), Math.cos(a));
  }
  offAngle = 0;
  chase = 0;
  swayX = 0;
  swayY = 0;
  loadPenalty = false;
  tactic = "";
  counters = 0;
  lastCounter = -1;
  counterHint = "";
  opportunity = -1;
  wasLift = false;
  challengeDistance = 0;
  lastEvent = -1;
  get event() {
    return this.tour.event(this.t);
  }
  get trophy() {
    return this.fish.find((f) => f.id === this.tour.info.id)!;
  }
  get local() {
    return this.tour.info;
  }
  get pursuit() {
    return this.tour.region !== 0 || this.tour.current.arrived;
  }
  identify(f: Fish) {
    return this.local.fish[f.kind];
  }
  populate(i: number, load = false) {
    const c = this.tour;
    c.region = i;
    this.fish = i ? population() : this.amazon;
    const info = this.local;
    if (!load) {
      c.current.arrived = true;
      c.visits++;
      c.guide = false;
      c.stock = false;
      c.technique = 0;
      this.tracked = -1;
    }
    for (const [j, f] of this.fish.entries()) {
      if (i && f.id === info.id) {
        f.hx = f.x = posts[info.site].x;
        f.hz = f.z = posts[info.site].z - 14;
        f.length = info.cm / 100;
      } else if (i && f.id[0] === String(info.site) && f.kind === 0) {
        f.x = f.hx = posts[info.site].x - 11;
      }
      if (i && f.id === "2-6") {
        f.hx = f.x = posts[2].x + 10;
        f.hz = f.z = posts[2].z - 17;
        f.length = info.cm * 0.005;
      }
      if (i || (!load && !this.records[f.id] && f.kind !== 5)) {
        this.vary(f, c.seed + i * 24571 + j * 479 + c.visits * 333);
      }
    }
    if (!load) {
      Object.assign(this, posts[0]);
      this.yaw = 0;
      this.style = this.method = this.bait = 0;
      this.rig = 1;
      this.drag = 23;
      this.castRange = 11;
      this.reset("Expedition started");
    }
  }
  vary(f: Fish, seed: number) {
    if (f === this.trophy) {
      f.rank = 4;
      f.form = this.local.legend;
      f.length = this.local.cm / 100;
      return;
    }
    if (!this.tour.region && f.kind === 5) return;
    f.rank = rankAt(roll(seed));
    f.form = colourForm(f.rank, seed);
    const base =
      f.kind === 5
        ? this.local.cm * 0.005
        : [0.48, 0.66, 0.24, 0.72, 1][f.kind];
    f.length =
      Math.round(
        100 *
          base *
          ([0.57, 1.03, 1.43, 1.79, 2.15, 2.52][f.rank] +
            roll(seed + 1) * (f.rank === 0 ? 0.44 : 0.27)),
      ) / 100;
  }
  get bonus() {
    return this.event === 4 ? 1.4 : this.event === 7 ? 1.15 : 1;
  }
  get trophyMode() {
    return this.pursuit && this.target === this.trophy;
  }
  medal(f: Fish) {
    if (!this.tour.region && f.id === "5-6") return 4;
    return f === this.trophy && this.pursuit ? 4 : f.rank;
  }
  prize(f: Fish) {
    const rank = this.medal(f);
    return rank > (this.tour.current.honours[f.kind] || 0)
      ? [0, 0, 8, 18, 45, 100][rank]
      : 0;
  }
  record(f: Fish, manual = false) {
    const c = this.tour,
      e = c.current;
    c.funding += this.prize(f);
    e.honours[f.kind] = Math.max(e.honours[f.kind] || 0, this.medal(f));
    const n = Math.round(f.length * 100);
    if (quarry(this) === f && !c.tagged[f.kind]) {
      c.tagged[f.kind] = n;
      c.recovered++;
      c.listening = false;
      c.funding += c.recovered === 6 ? 75 : 20;
    }
    if (!e.best[f.kind]) c.funding += 5;
    e.best[f.kind] = Math.max(e.best[f.kind] || 0, n);
    e.catches++;
    if (f.kind === this.local.side && !e.side) {
      e.side = true;
      c.funding += 15;
    }
    if (f === this.trophy) {
      e.target = true;
      e.handling ||= manual || this.peak <= this.limit * 0.8;
      e.variant = this.local.legend;
    }
    if (f.rank >= 2 && f !== this.trophy) {
      e.variant = f.form;
      c.funding += f.rank * 2;
    }
  }
  peak = 0;
  fightTime = 0;
  phase: Phase = "ready";
  age = 0;
  line = 0;
  drag = 23;
  owned: number[] = [];
  tracked = -1;
  bait = 0;
  castRange = 11;
  minute = 330;
  get hour() {
    return ((((this.minute + this.t / 12) % 1440) + 1440) % 1440) / 60;
  }
  get capacity() {
    if (this.tour.challenge && this.tour.current.arrived) return 48;
    return (
      (this.owned.includes(2) ? 110 : 75) + (this.tour.technique === 7 ? 25 : 0)
    );
  }
  get abrasionLimit() {
    return this.owned.includes(1) ? 14 : 8;
  }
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
  running = false;
  practice = false;
  score = 0;
  attempts = 0;
  attraction(kind: number) {
    if (this.practice) return 0;
    if ((kind === 4 && this.method !== 1) || (kind === 3 && this.method === 1))
      return 0;
    const taste = [
      [1, 1, 1, 1, 1, 1],
      [0.25, 1.55, 0.35, 0.25, 0.2, 0.3],
      [0.5, 0.25, 1.4, 0.2, 1.5, 0.55],
      [0.4, 0.3, 0.25, 1.6, 0, 0.3],
      [1.4, 0.2, 0.6, 0.5, 0.8, 1.3],
    ][this.bait][kind];
    const prime = this.hour >= 16 || this.hour < 7;
    return (
      taste *
      (kind === 5 ? 10 : 6) *
      (kind === 4 && prime ? 1.2 : kind === 3 && !prime ? 1.15 : 1)
    );
  }
  get goal() {
    return [8, 14, 19, 10, 23][this.attempts % 5];
  }
  get limit() {
    return [24, 46, 92][this.rig];
  }
  get preview() {
    return this.style === 0
      ? this.castRange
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
    if (this.expedition.active && this.phase === "ready") {
      if (this.expedition.village) return;
      if (this.expedition.condition <= 0)
        return this.say("Repair the rod in your field book");
      if (this.bait && this.method !== 2 && !this.expedition.bait)
        return this.say("Out of bait · use mixed bait or visit the market");
    }
    if (this.phase === "ready") this.set("load");
    else this.reel = true;
  }
  up() {
    this.reel = false;
    if (this.phase === "load") {
      this.range = this.preview;
      this.angle = this.yaw;
      if (this.expedition.active) {
        const e = this.expedition;
        this.angle +=
          e.wind * (this.range / 20) +
          (this.style ? Math.max(0, this.age - 1.32) * 0.09 : 0);
        e.castStart = this.t;
        e.measured = false;
        e.cast++;
        if (this.bait && this.method !== 2) e.bait--;
      }
      this.set("flight");
    }
  }
  strike() {
    if (this.phase === "take") {
      if (this.expedition.active)
        this.expedition.setQuality =
          1 - Math.min(0.65, Math.abs(this.age - 0.38) * 0.91);
      this.counters = 0;
      this.lastCounter = -1;
      this.opportunity = -1;
      this.counterHint = "";
      this.wasLift = this.lift;
      this.peak = this.fightTime = 0;
      this.offAngle = 0;
      this.duel = new Duel();
      this.duel.start(roll(this.tour.seed + Math.floor(this.t * 17)));
      this.set("fight");
      this.energy = 1;
      this.line = dist(this, this.hook);
      this.slack = this.over = 0;
    } else if (this.phase === "inspect")
      this.reset(
        this.method
          ? "Too early • wait for a firm pull"
          : "Too early • wait for the float to dive",
      );
  }
  reset(reason: string) {
    if (
      this.expedition.active &&
      this.target &&
      ["take", "inspect", "fight"].includes(this.phase)
    ) {
      const e = this.expedition;
      e.current(this).losses++;
      e.memory[this.target.id] = this.t + 22;
      e.condition = Math.max(
        0,
        e.condition - (this.phase === "fight" ? 12 : 2),
      );
    }
    this.chase = 0;
    if (
      this.hunting &&
      this.target === this.trophy &&
      ["fight", "take", "inspect"].includes(this.phase)
    ) {
      this.tour.current.escapes++;
      reason += " · Fish moved • I";
    }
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
    if (this.expedition.active) {
      const e = this.expedition,
        d = e.current(this);
      e.memory[f.id] = this.t + 50;
      e.condition = Math.max(0, e.condition - 3);
      if (f === this.trophy) {
        d.tag = true;
        d.cm = Math.round(f.length * 100);
        d.kg =
          Math.round(
            f.length ** 3 *
              [13, 12, 17, 8, 11, 9, 12, 14, 17, 10][this.tour.region] *
              10,
          ) / 10;
        d.seconds = Math.round(this.fightTime);
      } else {
        e.cash += 25;
        if (f.length < 0.4) e.bait++;
      }
    }
    if (!this.tour.region && !f.id.startsWith("wild"))
      this.records[f.id] = (this.records[f.id] || 0) + 1;
    this.reset(
      species[f.kind][0] + " released • " + Math.round(f.length * 100) + " cm",
    );
    f.cool = 9;
  }
  get canLand() {
    return (
      this.phase === "fight" &&
      this.energy <
        (this.expedition.active && this.expedition.guide ? 0.22 : 0.18) &&
      dist(this, this.hook) <
        (this.expedition.active && this.expedition.guide ? 3.8 : 3.3) &&
      Math.cos(
        this.yaw - Math.atan2(this.hook.x - this.x, this.z - this.hook.z),
      ) > 0.35 &&
      this.slack < 1
    );
  }
  step(dt = 1 / 60) {
    this.swayX *= Math.exp(-dt * 6);
    this.swayY *= Math.exp(-dt * 6);
    this.t += dt;
    const ex = this.expedition;
    if (ex.active && ex.village) return;
    ex.update(this, dt, river, width);
    if (
      ex.active &&
      this.line > 0 &&
      this.t - ex.castStart >= 298 &&
      this.phase !== "land"
    )
      return this.reset("The fish broke away · make a fresh cast");

    if (ex.active && this.phase === "fight") {
      if (this.t - ex.castStart >= 295 || this.age > 238)
        return this.reset("Fish reached deep cover · try a shorter cast");
      if (ex.heat >= 1)
        return this.reset("Drag overheated · ease off during runs");
      if (!ex.stamina && this.lift)
        return this.reset("Grip failed · lower the rod between pumps");
      if (this.slack > 1.4 + ex.setQuality)
        return this.reset("Hook slipped · strike on the firm pull");
    }
    if (
      ex.active &&
      this.phase === "wait" &&
      (this.age > 45 || this.t - ex.castStart > 55)
    )
      return this.reset("No take · change depth or move towards feeding fish");

    const c = this.tour;
    const flow = this.event;
    if (flow !== this.lastEvent && this.pursuit && !this.practice) {
      this.lastEvent = flow;
      if (flow === 7) {
        const f = this.fish.find(
          (f) =>
            f.id.endsWith("-5") &&
            dist(f, this) < 34 &&
            !f.cool &&
            f !== this.target,
        );
        if (f && !this.records[f.id]) {
          const seed = c.seed + Math.floor(this.t) * 127 + c.visits;
          this.vary(f, seed);
          f.rank = Math.max(2, f.rank);
          f.form = colourForm(f.rank, seed);
          f.length = Math.max(f.length, 0.35);
          f.hx = posts[+f.id[0]].x + 8;
          f.hz = posts[+f.id[0]].z - 5;
          this.say("Rare fish nearby • look right for gold ripples");
        }
      }
    }
    this.tactic = "";

    this.age += dt;
    const h = this.hook;
    const quarryFish = this.hunting ? this.trophy : undefined;
    if (quarryFish && this.phase !== "fight" && this.phase !== "land") {
      const w = this.wake;
      if (dist(quarryFish, w) > 52) {
        Object.assign(quarryFish, w);
        quarryFish.alert = 0;
      }
      quarryFish.hx = w.x;
      quarryFish.hz = w.z;
      if (this.phase === "wait" && this.reel && dist(h, w) < 5) this.chase = 5;
      else this.chase = Math.max(0, this.chase - dt);
    } else if (
      this.tour.region === 1 &&
      this.fast &&
      this.phase === "ready" &&
      dist(this.trophy, posts[3]) > 50
    ) {
      const f = this.trophy;
      f.hx = f.x = posts[3].x;
      f.hz = f.z = posts[3].z - 14;
    }
    const signal = c.listening ? quarry(this) : undefined;
    const activeFish = ex.active ? this.fish.concat(ex.near) : this.fish;
    for (const f of activeFish) {
      if (f === this.target && ["fight", "land"].includes(this.phase)) continue;
      if (ex.active && ex.memory[f.id] > this.t && f !== this.trophy)
        f.cool = Math.max(1, f.cool);
      f.cool = Math.max(0, f.cool - dt);
      f.alert =
        this.noise && dist(f, this) < 20 ? 5 : Math.max(0, f.alert - dt);
      const a = this.t * [0.47, 0.19, 0.86, 0.31, 0.14, 0.4][f.kind] + f.hx,
        near = dist(f, h);
      const huntingLane =
        quarryFish && dist(h, this.wake) < 5 && this.method === 2;
      const marked =
        ex.active &&
        ex.packed(this) &&
        dist(h, this.hunting ? this.wake : this.trophy) < 9;
      const interested =
        (!ex.active ||
          ((f !== this.trophy || ex.packed(this)) &&
            (!marked || f === this.trophy))) &&
        (!huntingLane || f === quarryFish || !c.current.solved) &&
        (f !== quarryFish ||
          (c.current.solved &&
            this.rig === 2 &&
            (this.bait === 4 || (c.supplied && this.bait === 0)) &&
            huntingLane &&
            (this.phase !== "wait" || (this.chase > 0 && !this.reel)))) &&
        ["wait", "inspect", "take"].includes(this.phase) &&
        (!this.target || this.target === f) &&
        !f.cool &&
        !f.alert &&
        !(
          signal?.kind === 2 &&
          f.kind === 2 &&
          f !== signal &&
          dist(signal, h) < 5
        ) &&
        near <
          (c.region && f === this.trophy
            ? this.method === this.local.method &&
              (this.bait === this.local.bait || (c.supplied && this.bait === 0))
              ? 10
              : 0
            : this.attraction(f.kind)) *
            (this.pursuit ? this.bonus : 1) *
            (c.technique === 5
              ? f.kind === 3 || f.kind === 0
                ? 1.45
                : 0.65
              : c.technique === 6
                ? this.hour >= 18 || this.hour < 6
                  ? 1.5
                  : 0.7
                : c.technique === 4
                  ? Math.abs(this.velocity) > 0.6
                    ? 1.65
                    : 0.8
                  : c.technique === 3
                    ? 1.2
                    : 1) &&
        (c.region && f === this.trophy && this.method === 1
          ? h.depth > 1
          : f.kind === 4
            ? h.depth >= Math.min(1.4, water(h, this.t).depth * 0.8)
            : Math.abs(f.depth - h.depth) < (f.kind === 5 ? 3 : 1.7));
      let dx = f.hx + Math.sin(a) * 2 - f.x,
        dz = f.hz + Math.cos(a) * 1.4 - f.z;
      if (f.kind === 5) {
        dx = f.hx + Math.sin(a) * 2.4 - f.x;
        dz = f.hz + Math.cos(a) * 0.43 - f.z;
      }
      if (f.kind === 3) dx = f.hx + Math.sin(a) * 4 - f.x;
      if (f.kind === 2) {
        dx = f.hx + Math.sin(a * 1.4) * 1.35 - f.x;
        dz = f.hz + Math.cos(a) * 0.75 - f.z;
      }
      if (this.pursuit && flow === 5 && f.kind !== 5) {
        dx += Math.sin(this.t * 0.25) * 3;
        dz += Math.cos(this.t * 0.25) * 3;
      }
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
        dt *
          (f.alert || f.cool > 3
            ? 2
            : interested
              ? f.kind === 2
                ? 3
                : 1.8
              : [0.85, 0.48, 1.6, 1.25, 0.38, 1][f.kind]),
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
          ? breathDepth(this.t, f.id === "5-6")
          : f.kind === 4
            ? Math.max(0.18, water(f, this.t).depth - 0.28)
            : [0.18, 1.5, 0.28, 0.1][f.kind];
      if (c.region && f === this.trophy && this.local.method === 1)
        f.depth = Math.max(0.25, water(f, this.t).depth - 0.23);
      if (interested && near < 2)
        f.depth += (h.depth - f.depth) * (1 - near / 2);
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
        if (ex.active) {
          const splash = dist(this, h);
          if (splash > 20)
            for (const f of ex.near) if (dist(f, h) < 3) f.alert = 2;
          if (cover.some((o) => dist(h, o) < 0.65)) {
            ex.condition = Math.max(0, ex.condition - 4);
            return this.reset("Caught in branches · aim clear of timber");
          }
        }

        if (!water(h, this.t).depth)
          return this.reset("On the bank • aim for open water");
        if (this.practice) {
          const error = Math.hypot(h.x - posts[0].x, h.z + this.goal);
          this.attempts++;
          const points = Math.max(0, Math.round(100 - error * 35));
          this.score += points;
          return this.reset(
            error.toFixed(1) +
              " m off • +" +
              points +
              " pts • next " +
              this.goal +
              " m",
          );
        }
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
      const settled = this.method === 1 && h.depth >= w.depth - 0.02;
      if (!settled) {
        h.z += w.flow * dt * (c.technique === 3 ? 2.1 : 1);
        if (c.technique === 4) {
          h.x += Math.sin(this.yaw) * this.velocity * dt;
          h.z -= Math.cos(this.yaw) * this.velocity * dt;
        }
        if (c.technique === 5) {
          h.depth = 0.035;
          h.x += Math.sin(this.t * 9) * dt * 0.34;
        }
        h.x += 0.04 * dt;
      }
      if (w.depth < 0.02) return this.reset("Grounded • try deeper water");
      if (dist(this, h) > this.capacity)
        return this.reset("End of line • move closer");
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
        this.age >
          (this.method === 2 ? 0.65 : 1.35) +
            (ex.active ? roll(this.tour.seed + ex.cast) * 0.87 : 0)
      )
        this.set("take");
      if (this.phase === "take") {
        if (this.auto && this.age > 0.55) this.strike();
        else if (this.age > (this.fast ? 3 : this.hunting ? 1.1 : 1.85))
          this.reset("Missed take • strike when the prompt appears");
      }
    }
    if (this.phase !== "fight" || !this.target) return;
    const f = this.target,
      r = Math.max(0.01, dist(f, this)),
      a = Math.atan2(f.x - this.x, f.z - this.z);
    const boss = this.trophyMode;
    const style = boss ? this.local.style : "";
    const heldDown =
      style === "pin" && this.energy > 0.62 && this.age < 9 && !this.lift;
    const surge =
      boss &&
      (style === "haul" || style === "sprint" || style === "surge") &&
      this.age < (c.challenge ? 12 : 3.8);
    const jumping =
      (style === "leap" || (!c.region && f.kind === 5)) &&
      this.energy > 0.27 &&
      this.age % 6 < 0.92;
    this.tactic = heldDown
      ? "Pinned • lift the rod"
      : surge
        ? "Long run • follow by boat"
        : jumping
          ? "Breach • ease the drag"
          : style === "cover" && this.energy > 0.5
            ? "Turning for cover"
            : "";
    const run = (this.running =
      surge ||
      Math.sin(
        this.age * [1.4, 0.94, 2.5, 1.8, 0.73, 1.05][f.kind] +
          f.kind +
          (boss ? 0.7 * Math.sin(this.age * 0.65 + c.region) : 0),
      ) > 0.2);
    if (!this.fast && !this.canLand) {
      const loss = this.duel.tick(
        dt,
        this.age,
        boss || f.kind >= 4,
        this.hunting && boss,
        run,
        jumping,
        this.reel,
        this.free,
        this.lift,
        this.force / this.limit,
        this.line - r,
        this.energy,
      );
      const crossed =
        this.hunting && boss && Math.abs(this.bearingError) > 0.48 && r > 4;
      this.offAngle = clamp(this.offAngle + dt * (crossed ? 1 : -1.8), 0, 3);
      if (this.offAngle > 2.6)
        return this.reset("Line cut on the rocks • turn towards the run");
      if (loss && this.drag > 3 && this.over === 0 && this.slack === 0)
        return this.reset(loss);
    }
    // Let the player pump against a tired fish at the end of its run.
    this.counterHint = "";
    if (
      !surge &&
      !heldDown &&
      !jumping &&
      !run &&
      this.energy > 0.2 &&
      !this.fast &&
      (boss || f.kind >= 4 || f.rank >= 2 || quarry(this) === f)
    ) {
      if (this.opportunity < 0) this.opportunity = this.age;
      if (
        this.lastCounter !== this.opportunity &&
        this.age - this.opportunity < 1.35 &&
        !this.free &&
        !this.snag &&
        this.line < r + 1
      ) {
        this.counterHint = "Lift now • tap lift or right click";
        if (
          this.lift &&
          !this.wasLift &&
          this.drag <= this.limit &&
          this.duel.tension < 0.79
        ) {
          this.lastCounter = this.opportunity;
          this.counters++;
          this.energy = Math.max(0.16, this.energy - 0.048);
        }
      }
      if (this.lastCounter === this.opportunity)
        this.counterHint = "Clean lift ×" + this.counters + " • reel";
    } else this.opportunity = -1;
    this.wasLift = this.lift;
    const refuge = roots[boss ? this.local.site : Number(f.id[0])];
    const turnToCover =
      (f.kind === 5 || (!c.region && f.kind === 4 && !surge)) &&
      run &&
      this.energy > 0.38 &&
      dist(f, refuge) < 18
        ? clamp(
            ((refuge.x - f.x) * Math.cos(a) - (refuge.z - f.z) * Math.sin(a)) *
              0.14,
            -0.64,
            0.64,
          )
        : 0;
    const power =
      (surge && c.challenge
        ? 165
        : surge
          ? 112
          : heldDown
            ? 80
            : boss
              ? [64, 60, 72, 73, 70, 66, 72, 59, 65, 64][c.region]
              : [19, 26, 12, 23, 39, 68][f.kind] * (1 + 0.04 * f.rank)) *
      (0.15 + 0.85 * this.energy) *
      (run ? 1.6 : 0.42);
    const flurry =
      this.hunting && boss && this.duel.burst && this.energy > 0.35
        ? this.duel.direction * 1.16
        : 0;
    const bend =
      flurry +
      (turnToCover * (style === "cover" ? 1.45 : 1) ||
        (run
          ? c.region
            ? 0.45 * Math.sin(this.age)
            : [0.82, 0.32, 0.92, 0.64, 0.48, 0.72][f.kind] *
              Math.sin(
                this.age * [1.9, 0.65, 4.2, 1.55, 0.82, 1.2][f.kind] + f.length,
              )
          : -0.23)) *
        (r < 3.4 ? this.energy * this.energy : 1);
    const drag = this.free
      ? 1
      : this.drag * (ex.active ? 1 - 0.12 * ex.heat : 1);
    this.loadPenalty =
      !this.fast &&
      run &&
      this.reel &&
      !this.free &&
      power >= drag * 0.83 &&
      this.line <= r + 0.45 &&
      r > 4;
    const pull =
      this.reel && !this.free && (power < drag || this.line > r + 0.45)
        ? this.owned.includes(3)
          ? 2.7
          : 2.1
        : 0;
    this.line = Math.max(
      2.95,
      this.line -
        dt *
          pull *
          (this.fast ? 1 : this.loadPenalty ? 0.72 : 1) *
          (c.facilities.includes(2) ? 1.15 : 1) *
          (c.technique === 7 ? 1.08 : 1),
    );
    const path = this.snag ? dist(this, this.snag) + dist(f, this.snag) : r;
    this.force = clamp(
      (path - this.line + (this.lift ? 0.45 : 0)) * 54 + power,
      0,
      drag,
    );
    this.peak = Math.max(this.peak, this.force);
    this.fightTime += dt;
    if (this.force >= drag && this.line < path + 0.18)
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
    if (boss && c.challenge && surge && r > 20)
      this.challengeDistance = Math.max(this.challengeDistance, r);
    f.heading = a + (vel < 0 ? Math.PI : 0);
    f.depth =
      f.kind === 5
        ? 0.025 + this.energy * (run ? 0.85 : 0.08)
        : f.kind === 4
          ? 0.1 + 1.9 * this.energy
          : Math.max(0.03, 0.25 + 0.4 * Math.sin(this.age * 2));
    if (!c.region && f.kind === 3 && run && this.energy > 0.45)
      f.depth = -0.33 * Math.sin(Math.PI * (this.age % 1));
    if (!c.region && f.kind === 1)
      f.depth = Math.min(
        water(f, this.t).depth * 0.8,
        0.15 + this.energy * 1.9,
      );
    if (jumping) f.depth = -Math.sin(((this.age % 6) / 0.92) * Math.PI) * 0.95;
    if (heldDown) f.depth = Math.max(0.1, water(f, this.t).depth - 0.3);
    Object.assign(h, { x: f.x, z: f.z, depth: f.depth });
    this.energy = clamp(
      this.energy -
        dt *
          (ex.active && boss && this.hunting ? 0.72 : 1) *
          (heldDown || (surge && c.challenge) ? 0 : this.fast ? 4 : 1) *
          (this.fast
            ? 1
            : boss || f.kind === 5
              ? run && !this.reel && !this.free && this.force > 4
                ? 1.12
                : 1
              : this.loadPenalty
                ? 0.75
                : 0.96) *
          (this.force > 4 || (r < 3.3 && this.reel && !this.free)
            ? boss
              ? this.hunting
                ? 0.019
                : 0.016
              : f.kind === 5
                ? 0.012
                : 0.085
            : -0.03),
      0,
      1,
    );
    // A hooked tigerfish can breathe in the current. Break its rhythm with two pumps.
    if (this.hunting && boss && this.counters < 2)
      this.energy = Math.max(0.31, this.energy);
    this.slack = this.line > r + 2 ? this.slack + dt : 0;
    this.over = this.force > this.limit ? this.over + dt : 0;
    this.snag = cover.find((o) => dist(this, o) + dist(o, f) - r < 0.09);
    this.wear += this.snag ? dt : 0;
    if (this.line >= this.capacity) this.reset("Spool empty • increase drag");
    else if (this.over > 0.45)
      this.reset("Overload • lower drag or borrow heavier line");
    else if (this.slack > 3) this.reset("Slack line • reel sooner");
    else if (this.wear > this.abrasionLimit)
      this.reset("Root abrasion • move sideways to clear");
  }
}
