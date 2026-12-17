import { restoreCareer } from "./atlas.ts";
import { validEntry, type Entry } from "./field.ts";
import { equip, ledger, gear, outfit } from "./field.ts";
import { Game, posts, dist, clamp } from "./sim.ts";
export const crew = [
  [
    "Lia",
    "Field technician",
    "The trail camera took a knock. I found a pale crescent just ahead of the tail in the lake frame. Can you check the other flank records?",
    "Both cameras caught the same ferry bell. The fig clock reads 05:34, the lake clock 05:30. Subtract four minutes at the fig.",
    "Two animals. Now I can correct the survey without counting that ferry wake.",
  ],
  [
    "Bento",
    "Boat operator",
    "I timed the crossing twice. That long ripple travelling upstream was my own wake. I can drop you by the orange marker.",
    "Kill the motor by the marker. Give the water five seconds to settle, then watch the centre of the channel.",
    "Two routes to watch tomorrow. I’ll bring a paddle.",
  ],
  [
    "Rosa",
    "Landing manager",
    "At the fork in the fig, look across the water. The back I saw there was shorter than our skiff seat to bow.",
    "Wait for the whole flank. A ring in the water tells you very little. Try the camera while the back is up.",
    "So the smaller one really does live here. Leave the camera on my desk.",
  ],
];
export class Survey {
  talk = [false, false, false];
  synced = false;
  camera = -1;
  times = [-100, -100];
  pair = false;
  pairedAt: number[] = [];
  sightings = [0, 0];
  measured: Record<string, number> = {};
  weatherAuto = true;
  journal: Entry[] = [];
  manual = false;
  free = false;
  lesson = false;
  high = 0;
  favourite: number[] = [];
  get lead() {
    if (this.done) return "Survey filed • revisit any reach";
    if (this.proof)
      return "Land the crescent-marked fish at the lake, then return to Lia.";
    if (this.pair)
      return this.synced
        ? "Attach the timed observations."
        : "Ask Lia to synchronise the ferry frames.";
    if ("5-6" in this.photos && "2-6" in this.photos)
      return "Compare both flanks and attach your photographs.";
    if (this.camera >= 0)
      return (
        "Watch a breath at " +
        (this.camera ? "the split fig" : "the lake") +
        " while the trail camera runs."
      );
    return (
      "Take a flank photo at " +
      ("2-6" in this.photos ? "the sheltered lake" : "the split fig") +
      " or set a trail camera there."
    );
  }
  photos: Record<string, string> = {};
  pins: string[] = [];
  proof = "";
  done = false;
  minute = 330;
  observe(g: Game, i: number) {
    if (g.t - this.times[i] > 2) this.sightings[i]++;
    this.times[i] = g.t;
    if (!this.pair && Math.abs(this.times[0] - this.times[1]) < 2) {
      this.pair = true;
      this.pairedAt = [...this.times];
      g.say("Overlapping breaths • check the case notebook");
    }
  }
  tick(g: Game) {
    if (this.camera < 0 || g.phase === "land") return;
    const f = g.fish.find((f) => f.id === (this.camera ? "5-6" : "2-6"));
    if (
      f &&
      f !== g.target &&
      !f.alert &&
      !f.cool &&
      f.depth < 0.1 &&
      dist(f, posts[this.camera ? 5 : 2]) < 24
    )
      this.observe(g, this.camera);
  }
  claim(method: string) {
    if (this.done) return "Survey already filed.";
    if (method === "one")
      return "One fish is possible from wakes alone. Compare both tails or record simultaneous surfacing.";
    if (
      method === "photos" &&
      (!("2-6" in this.photos) || !("5-6" in this.photos))
    )
      return "Photograph both arapaima at the split fig and sheltered lake. A release also records a flank.";
    if (method === "time" && (!this.synced || !this.pair))
      return "Synchronise with Lia, set the trail camera at one post and observe a breath at the other.";
    if (!["photos", "time"].includes(method)) return "Select evidence.";
    this.proof = method;
    return "Evidence accepted. Record and release the marked fish, then meet Lia at the landing.";
  }
  report(g: Game) {
    if (this.proof && g.records["5-6"] && dist(g, posts[0]) < 22)
      this.done = true;
    return this.done;
  }
}
export function encode(
  g: Game,
  s: Survey,
  aboard: boolean,
  scale: number,
  rain: boolean,
) {
  const { x, z, yaw, t, fish, records, rig, method, style, drag, auto, fast } =
    g;
  return JSON.stringify({
    version: 2,
    expedition: g.expedition.serial(),
    tour: g.tour,
    localFish: g.tour.region ? g.fish : undefined,
    game: {
      x,
      z,
      yaw,
      t,
      fish: g.amazon,
      records,
      rig,
      method,
      style,
      drag,
      auto,
      fast,
      bait: g.bait,
      castRange: g.castRange,
      tracked: g.tracked,
      owned: g.owned,
    },
    survey: s,
    aboard,
    scale,
    rain,
  });
}
export function decode(raw: string) {
  const d = JSON.parse(raw),
    g = new Game(),
    s = new Survey();
  if (d.version === 1) {
    d.game = { ...g, records: d.records };
    d.survey = s;
    d.version = 2;
  }
  if (d.version !== 2 || !d.game || !d.survey) throw Error("Save version");
  const a = d.game;
  for (const k of [
    "x",
    "z",
    "yaw",
    "t",
    "rig",
    "method",
    "style",
    "drag",
  ] as const) {
    if (!Number.isFinite(a[k])) throw Error("Invalid value");
    g[k] = a[k];
  }
  if (
    ![g.rig, g.method, g.style].every((v) => [0, 1, 2].includes(v)) ||
    Math.abs(g.x) > 100 ||
    g.z < -1010 ||
    g.z > 40
  )
    throw Error("Invalid location or rig");
  g.fast = !!a.fast;
  g.auto = !!a.auto;
  g.fish.forEach((f, i) => {
    const b = a.fish[i];
    if (
      Number.isFinite(b.length) &&
      b.length > 0.08 &&
      b.length <= 3 &&
      f.kind !== 5
    )
      f.length = b.length;
    if (f.id !== b.id) throw Error("Fish ID");
    for (const k of ["x", "z", "depth", "cool", "heading", "alert"] as const) {
      if (!Number.isFinite(b[k])) throw Error("Invalid fish");
      f[k] = b[k];
    }
    if (Number.isSafeInteger(a.records[f.id]) && a.records[f.id] > 0)
      g.records[f.id] = a.records[f.id];
    const img = d.survey.photos?.[f.id];
    if (typeof img === "string")
      s.photos[f.id] =
        /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img) &&
        img.length < 160000
          ? img
          : "";
  });
  const q = d.survey;
  s.talk = s.talk.map((_, i) => !!q.talk[i]);
  s.free = !!(q.free ?? q.done);
  s.lesson = !!q.lesson;
  s.manual = !!q.manual;
  s.weatherAuto = q.weatherAuto === true;
  if (Number.isSafeInteger(q.high)) s.high = clamp(q.high, 0, 500);
  for (const f of g.fish)
    if (g.records[f.id] && Number.isFinite(q.measured?.[f.id]))
      s.measured[f.id] = clamp(q.measured[f.id], 1, 300);
  for (const i of [0, 1]) {
    if (Number.isSafeInteger(q.sightings?.[i]))
      s.sightings[i] = Math.max(0, q.sightings[i]);
    if (Number.isFinite(q.pairedAt?.[i]))
      s.pairedAt[i] = clamp(q.pairedAt[i], 0, g.t);
  }
  s.synced = !!q.synced;
  s.pair = !!q.pair;
  s.done = !!q.done;
  s.camera = [0, 1].includes(q.camera) ? q.camera : -1;
  s.proof = ["time", "photos"].includes(q.proof) ? q.proof : "";
  s.pins = q.pins
    .filter((v: unknown) => typeof v === "string" && /^[\w :•.-]+$/.test(v))
    .slice(-30);
  s.minute = Number.isFinite(q.minute) ? q.minute : 330;
  if (Array.isArray(q.journal))
    s.journal = q.journal.slice(0, 100).filter((e: Entry) => validEntry(e, g));
  g.minute = s.minute;
  if (
    !equip(g, [
      g.rig,
      g.method,
      g.style,
      a.bait ?? 0,
      a.castRange ?? 11,
      g.drag,
    ])
  )
    throw Error("Invalid tackle");
  if (Number.isInteger(a.tracked) && a.tracked >= 0 && a.tracked < 6)
    g.tracked = a.tracked;
  const copy = new Game();
  if (equip(copy, q.favourite)) s.favourite = outfit(copy);
  if (Array.isArray(a.owned)) {
    g.owned = gear.map((_, i) => i).filter((i) => a.owned.includes(i));
    if (ledger(g, s).balance < 0) throw Error("Invalid equipment balance");
  }
  g.tour = restoreCareer(d.tour);
  g.expedition.restore(d.expedition);
  const mem = d.expedition?.memory;
  if (mem && typeof mem === "object")
    g.expedition.memory = Object.fromEntries(
      Object.entries(mem).filter(
        ([id, t]) =>
          /^wild-\d-\d{1,3}$/.test(id) &&
          typeof t === "number" &&
          t > g.t &&
          t <= g.t + 51,
      ),
    ) as Record<string, number>;

  if (g.tour.region) g.populate(g.tour.region, true);
  for (const [i, f] of g.fish.entries()) {
    const b = (g.tour.region ? d.localFish : a.fish)?.[i];
    if (!b || b.id !== f.id) continue;
    if (g.tour.region)
      for (const k of [
        "x",
        "z",
        "depth",
        "cool",
        "heading",
        "alert",
        "length",
      ] as const) {
        if (Number.isFinite(b[k]) && Math.abs(b[k]) < 1100) f[k] = b[k];
      }
    if (Number.isInteger(b.rank) && b.rank >= 0 && b.rank <= 5) f.rank = b.rank;
    if (typeof b.form === "string" && /^[A-Za-z ]{0,24}$/.test(b.form))
      f.form = b.form;
  }
  return {
    g,
    s,
    aboard: !!d.aboard,
    scale: clamp(Number(d.scale) || 1, 0.45, 1.5),
    rain: !!d.rain,
  };
}
