import { Game, posts, places, species, dist, water } from "./sim.ts";
import type { Survey } from "./survey.ts";
export const baits = [
  "Mixed bait",
  "Fallen fruit",
  "Cut bait",
  "Winged insect",
  "Minnow",
];
export const jobs = [
  {
    site: 0,
    rig: 1,
    method: 2,
    bait: 4,
    dx: 0,
    dz: 11,
    title: "First light",
    tip: "Cast up the centre. Let the minnow pause before you start to retrieve.",
  },
  {
    site: 3,
    rig: 1,
    method: 0,
    bait: 1,
    dx: -9,
    dz: 6,
    title: "Under the canopy",
    tip: "Float fruit off the left bank, away from the flooded trunks.",
  },
  {
    site: 1,
    rig: 0,
    method: 0,
    bait: 2,
    dx: 11,
    dz: 6,
    title: "Silver flash",
    tip: "Aim right of the roots. A shoal can take the bait on the first drift.",
  },
  {
    site: 2,
    rig: 1,
    method: 0,
    bait: 3,
    dx: 12,
    dz: 2,
    title: "Above the roots",
    tip: "Look to the right along the surface. Leave the insect drifting.",
  },
  {
    site: 4,
    rig: 2,
    method: 1,
    bait: 2,
    dx: -14,
    dz: 12,
    title: "Into the channel",
    tip: "Set cut bait on the bed to the left. Give the weight time to sink.",
  },
  {
    site: 5,
    rig: 2,
    method: 0,
    bait: 4,
    dx: 0,
    dz: 13,
    title: "The long back",
    tip: "Wait for the lake to settle. Keep the float in the open lane.",
  },
];
export const gear = [
  {
    name: "Depth sounder",
    price: 30,
    detail: "Read depth and current at the projected cast or the live hook.",
  },
  {
    name: "Braided leader",
    price: 45,
    detail: "Increases root contact tolerance from 8 to 14 seconds.",
  },
  {
    name: "Long spool",
    price: 55,
    detail: "Adds 35 metres of reserve line to every reel.",
  },
  {
    name: "High-speed reel",
    price: 70,
    detail: "Recovers 2.7 m/s instead of 2.1 m/s when the fish yields.",
  },
];
export function complete(g: Game, k: number) {
  return g.fish.some(
    (f) =>
      f.kind === k &&
      f.id.startsWith(jobs[k].site + "-") &&
      g.records[f.id] > 0,
  );
}
export function ledger(g: Game, s: Survey) {
  const jobsDone = jobs.map((_, k) => complete(g, k));
  const kinds = species.filter((_, k) =>
    g.fish.some((f) => f.kind === k && g.records[f.id]),
  ).length;
  const frames = ["2-6", "5-6"].filter((id) => id in s.photos).length;
  const earned =
    kinds * 10 +
    jobsDone.filter(Boolean).length * 20 +
    frames * 15 +
    (s.done ? 40 : 0) +
    (s.pair ? 30 : 0) +
    (s.high >= 350 ? 25 : 0);
  const spent = gear.reduce(
    (sum, item, i) => sum + (g.owned.includes(i) ? item.price : 0),
    0,
  );
  return { jobsDone, kinds, earned, spent, balance: earned - spent };
}
export function buy(g: Game, s: Survey, i: number) {
  if (
    !gear[i] ||
    g.phase !== "ready" ||
    g.practice ||
    g.owned.includes(i) ||
    ledger(g, s).balance < gear[i].price
  )
    return false;
  g.owned.push(i);
  return true;
}
export function outfit(g: Game) {
  return [g.rig, g.method, g.style, g.bait, g.castRange, g.drag];
}
export function equip(g: Game, v: number[]) {
  if (
    !Array.isArray(v) ||
    v.length !== 6 ||
    !v.every(Number.isFinite) ||
    !v.slice(0, 4).every(Number.isInteger) ||
    !v.slice(0, 3).every((i) => i >= 0 && i <= 2) ||
    !baits[v[3]] ||
    v[4] < 4 ||
    v[4] > 26 ||
    v[5] < 1 ||
    v[5] > 130
  )
    return false;
  [g.rig, g.method, g.style, g.bait, g.castRange, g.drag] = v;
  return true;
}
export function prepare(g: Game, k: number) {
  const job = jobs[k];
  if (!job || g.phase !== "ready" || g.practice) return;
  const { site, rig, method, bait, dx, dz } = job;
  Object.assign(g, posts[site]);
  g.yaw = Math.atan2(dx, dz);
  equip(g, [
    rig,
    method,
    0,
    bait,
    Math.round(Math.hypot(dx, dz) * 10) / 10,
    [15, 23, 69][rig],
  ]);
  g.tracked = k;
}
export function castingPoint(g: Game) {
  const d = g.style === 0 ? g.castRange : g.preview;
  return { x: g.x + Math.sin(g.yaw) * d, z: g.z - Math.cos(g.yaw) * d };
}
export function reading(g: Game) {
  const p = g.line ? g.hook : castingPoint(g),
    w = water(p, g.t);
  return w.depth < 0.05
    ? "BANK"
    : w.depth.toFixed(1) + " m deep · " + w.flow.toFixed(2) + " m/s";
}
export function objective(g: Game) {
  const job = jobs[g.tracked];
  if (!job) return "";
  if (complete(g, g.tracked)) return job.title + " • Filed";
  if (dist(g, posts[job.site]) > 24)
    return job.title + " • Travel to " + places[job.site];
  return (
    species[g.tracked][0] +
    " • " +
    baits[g.bait] +
    " • " +
    (g.style === 0 ? g.castRange + " m" : "manual cast")
  );
}
export type Entry = {
  id: string;
  cm: number;
  at: number;
  rain: boolean;
  seconds: number;
  setup: number[];
  range: number;
  peak: number;
};
export function validEntry(e: Entry, g: Game) {
  if (
    !e ||
    typeof e.id !== "string" ||
    !g.fish.some((f) => f.id === e.id && g.records[f.id]) ||
    typeof e.rain !== "boolean"
  )
    return false;
  return (
    [e.cm, e.at, e.seconds, e.peak, e.range].every(
      (v) => Number.isFinite(v) && v >= 0 && v < 100000,
    ) &&
    e.at < 1440 &&
    e.cm <= 300 &&
    equip(new Game(), e.setup)
  );
}
export function describe(e: Entry, g: Game) {
  const f = g.fish.find((v) => v.id === e.id)!;
  return [
    species[f.kind][0],
    places[+e.id[0]],
    Math.floor(e.at / 60)
      .toString()
      .padStart(2, "0") +
      ":" +
      Math.floor(e.at % 60)
        .toString()
        .padStart(2, "0"),
    e.rain ? "Rain" : "Clear",
    e.cm,
    ["Light", "Medium", "Heavy"][e.setup[0]],
    ["Float", "Bottom", "Lure"][e.setup[1]],
    baits[e.setup[3]],
    e.range.toFixed(1),
    e.seconds,
    e.peak,
  ];
}
export function csv(g: Game, s: Survey) {
  return [
    "Species,Reach,Time,Weather,Length_cm,Outfit,Method,Bait,Cast_m,Fight_s,Peak_N",
    ...s.journal.map((e) => describe(e, g).join(",")),
  ].join("\r\n");
}
