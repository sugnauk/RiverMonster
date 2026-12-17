import type { Game, Fish } from "./sim.ts";
import { roll } from "./atlas.ts";

export const placesOfInterest = [
  ["Clinic", "Dispensary", -5, -1],
  ["Net shed", "Market", 5, -1],
  ["Bait market", "Market", -5, -10],
  ["Boat hire", "Lodge", 5, -10],
  ["Guesthouse", "Lodge", -5, 8],
  ["Field lab", "Dispensary", 5, 8],
] as const;
export function closest(g: Game) {
  return placesOfInterest.findIndex(
    ([, , x, z]) => Math.hypot(x - g.x, z - g.z) < 2.72,
  );
}
export function canWalk(x: number, z: number) {
  return (
    Math.abs(x) < 11 &&
    z >= -14 &&
    z < 18 &&
    !placesOfInterest.some(([, , a, b]) => {
      const d = Math.sign(a) * (x - a);
      return (
        (d > 1.51 && d < 4.6 && Math.abs(z - b) < 3.1) ||
        (d > -0.35 &&
          d <= 1.51 &&
          Math.abs(z - b) > 2.48 &&
          Math.abs(z - b) < 3.12) ||
        Math.hypot(x - a, z - b) < 0.52
      );
    })
  );
}
export const swim = (x: number, z: number) => z > 12.5 && Math.abs(x) > 1.6;
function dossier() {
  return {
    bits: 0,
    suspect: -1,
    tag: false,
    closed: false,
    losses: 0,
    cm: 0,
    kg: 0,
    seconds: 0,
    notes: 0,
  };
}
export class Expedition {
  castStart = 0;
  measured = false;
  started = false;
  active = false;
  village = false;
  cash = 4500;
  day = 1;
  fuel = 12;
  bait = 3;
  wire = false;
  guide = false;
  stamina = 1;
  heat = 0;
  condition = 100;
  cast = 0;
  setQuality = 1;
  evidence = Array.from({ length: 10 }, dossier);
  get wind() {
    return Math.sin(this.cast * 0.72 + this.day) * 0.064;
  }
  current(g: Game) {
    return this.evidence[g.tour.region];
  }
  ready(g: Game) {
    let f = this.current(g);
    return !!(f.bits & 1) && !!(f.bits & 2) && f.suspect === g.local.kind;
  }
  packed(g: Game) {
    return (
      this.ready(g) &&
      g.rig === 2 &&
      g.method === g.local.method &&
      g.bait === g.local.bait &&
      (!g.hunting || this.wire)
    );
  }
  buy(n: number) {
    if (this.cash < n) return false;
    this.cash -= n;
    return true;
  }
  serial() {
    const { stock, near, schools, ...data } = this;
    return data;
  }
  restore(v: any) {
    if (!v || !Array.isArray(v.evidence) || v.evidence.length !== 10) return;
    for (const k of ["started", "active", "village", "wire", "guide"] as const)
      this[k] = v[k] === true;
    for (const k of [
      "cash",
      "day",
      "fuel",
      "bait",
      "condition",
      "cast",
    ] as const)
      if (Number.isFinite(v[k])) this[k] = Math.max(0, Math.min(1e7, v[k]));
    this.village &&= this.active;
    this.evidence.forEach((f, i) => {
      const src = v.evidence[i];
      if (!src) return;
      for (const k of [
        "bits",
        "suspect",
        "losses",
        "cm",
        "kg",
        "seconds",
        "notes",
      ] as const)
        if (Number.isFinite(src[k])) f[k] = src[k];
      f.tag = !!src.tag;
      f.closed = !!src.closed;
    });
  }
  // Stable home ranges, recorded encounter memory and deterministic migration.
  memory: Record<string, number> = {};
  stock: Fish[] = [];
  near: Fish[] = [];
  region = -1;
  next = -1;
  schools: { x: number; z: number; panic: number }[] = [];
  update(
    g: Game,
    dt: number,
    river: (z: number) => number,
    width: (z: number) => number,
  ) {
    if (!this.active || this.village) return;
    if (this.region !== g.tour.region || !this.stock.length) {
      this.region = g.tour.region;
      this.next = -1;
      const seed = g.tour.seed + this.region * 817;
      this.stock = Array.from({ length: 960 }, (_, i) => {
        const z = 10 - (i + roll(seed + i)) * 1.031,
          kind = [0, 2, 3, 1, 0, 4, 2, 1][i % 8];
        const x =
          river(z) + (roll(seed + i * 29) - 0.5) * (width(z) - 4) * 1.75;
        const size = roll(seed + 77 * i);
        return {
          ...g.fish[kind],
          x,
          z,
          hx: x,
          hz: z,
          kind,
          id: "wild-" + this.region + "-" + i,
          length: [0.53, 0.57, 0.19, 0.42, 0.94][kind] * (0.51 + size),
          rank: size > 0.982 ? 2 : 0,
          form: size > 0.982 ? "Scarred" : "",
          alert: 0,
          cool: 0,
        };
      });
    }
    if (g.t >= this.next) {
      this.next = g.t + 0.45;
      for (const k in this.memory)
        if (this.memory[k] < g.t) delete this.memory[k];
      this.near = this.stock.filter(
        (f) => Math.abs(f.z - g.z) < 43 || f === g.target,
      );
      const seed = g.tour.seed + this.region * 817;
      this.schools = [];
      for (let i = 0; i < 216; i++) {
        const z = 8 - i * 4.57 + 4 * Math.sin(i + g.t * 0.077);
        if (Math.abs(z - g.z) > 42) continue;
        const x =
          river(z) +
          (roll(seed + i * 59) - 0.5) * (width(z) - 4) * 1.6 +
          1.4 * Math.sin(i + g.t * 0.27);
        const hunter = this.near.find(
          (f) => f.kind === 0 && Math.hypot(f.x - x, f.z - z) < 5,
        );

        this.schools.push({
          x,
          z,
          panic:
            hunter || (g.noise && Math.hypot(g.x - x, g.z - z) < 9) ? 1 : 0,
        });
      }
    }
    for (const f of this.near) {
      const i = Number(f.id.split("-")[2]);
      const seed = g.tour.seed + this.region * 817;
      const z = 10 - (i + roll(seed + i)) * 1.031;
      f.hz = z + 3 * Math.sin(g.t * 0.054 + i + g.hour);
      f.hx =
        river(f.hz) +
        (roll(seed + i * 29) - 0.5) * (width(f.hz) - 4) * 1.75 +
        1.7 * Math.cos(i + g.hour);
      if (f.kind === 0 && !f.alert && g.phase !== "wait") {
        const prey = this.schools.find(
          (p) => p.panic && Math.hypot(f.x - p.x, f.z - p.z) < 5,
        );
        if (prey) {
          f.hx = prey.x;
          f.hz = prey.z;
        }
      }
      if (f !== g.target && Math.abs(f.z - f.hz) > 12) {
        f.x = f.hx;
        f.z = f.hz;
      }
      if (this.memory[f.id] > g.t) f.cool = Math.max(0.85, f.cool);
    }
    this.stamina = Math.max(
      0,
      Math.min(
        1,
        this.stamina +
          dt * (this.guide ? 0.017 : 0) +
          dt *
            (g.phase !== "fight"
              ? 0.11
              : g.lift
                ? -0.104
                : g.reel
                  ? -0.035
                  : 0.077),
      ),
    );
    this.heat = Math.max(
      0,
      Math.min(
        1,
        this.heat +
          dt * (g.phase === "fight" && g.running && g.reel ? 0.34 : -0.17),
      ),
    );
  }
}
