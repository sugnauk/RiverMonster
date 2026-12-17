import { netDuration } from "./scene.ts";
import { closest, placesOfInterest, canWalk, swim } from "./expedition.ts";
import { photo as tigerPlate } from "./tiger.ts";
import { tags, bearing, quarry } from "./tracking.ts";
import {
  regions,
  stations,
  benefits,
  rigs,
  skies,
  cameraKinds,
  ranks,
} from "./atlas.ts";
import { counters, obstruction } from "./landscape.ts";
import { play, projection, exportFilm } from "./film.ts";
import { describe, csv } from "./field.ts";
import {
  baits,
  gear,
  jobs,
  ledger,
  prepare,
  reading,
  objective,
  buy,
  outfit,
  equip,
  complete,
} from "./field.ts";
import "./style.css";
import {
  Game,
  places,
  clamp,
  posts,
  dist,
  river,
  width,
  species,
  water,
} from "./sim.ts";
import { setup } from "./scene.ts";
import { createTouch } from "./mobile.ts";
let touch: ReturnType<typeof createTouch> | undefined;
let touchSensitivity = 1;
const el = (id: string) => document.getElementById(id)!;
const dialog = document.querySelector("dialog")!;
let g = new Game(),
  aboard = false,
  view = "",
  photo = false,
  raining = true,
  pitch = -0.205;
let held = new Set<string>(),
  debug = false,
  scale = 1;
let scene: Awaited<ReturnType<typeof setup>>;
import { Survey, crew, encode, decode } from "./survey.ts";
import { riverSound, audio, tone, mute, ambience } from "./sound.ts";
import { boatBlocked } from "./sim.ts";
import { board, riverMap } from "./log.ts";
let measure = 0;
function visibleFish() {
  return g.fish
    .filter(
      (f) =>
        dist(g, f) < 24 &&
        !f.alert &&
        !f.cool &&
        f.depth < 0.1 &&
        scene.framed(f),
    )
    .sort((a, b) => b.length - a.length)[0];
}
function align(delta: number) {
  measure = clamp(
    measure + delta,
    5,
    Math.max(300, Math.ceil((g.target?.length ?? 0) * 100)),
  );
}
function course() {
  if (g.phase !== "ready") return;
  travel(0, false);
  g.practice = true;
  g.style = 2;
  g.attempts = g.score = 0;
  pitch = -0.18;
  g.say("Five casts • hold to set distance • aim at the gold ring");
}

let s = new Survey(),
  speed = 0,
  motor = false,
  anchor = true,
  page = "",
  msg = "",
  person = 0,
  look = false,
  freeMode = false;
let buttons: (() => void)[] = [];
const desktop = (window as any).localSurvey;
const near = () =>
  posts.reduce(
    (best, p, i) => (dist(g, p) < dist(g, posts[best]) ? i : best),
    0,
  );
const time = () => {
  let n = Math.floor(g.hour * 60 + 0.000001);
  return (
    String(Math.floor(n / 60)).padStart(2, "0") +
    ":" +
    String(n % 60).padStart(2, "0")
  );
};
function restore(raw: string) {
  const v = decode(raw);
  room = false;
  after = 0;
  g = v.g;
  s = v.s;
  aboard = v.aboard;
  scale = v.scale;
  raining = v.rain;
  speed = 0;
  anchor = true;
  motor = false;
  photo = false;
  view = "";
  scene?.rebind(g);
  scene?.resize(scale);
  freeMode = s.free;
  pitch = -0.205;
}
function save(slot = "soundings") {
  if (g.phase !== "ready" || g.practice) return;
  let raw = encode(g, s, aboard, scale, raining);
  try {
    const old = localStorage.getItem(slot);
    if (old && slot === "soundings") {
      try {
        decode(old);
        localStorage.setItem("previous", old);
      } catch {}
    }
    localStorage.setItem(slot, raw);
  } catch {
    try {
      const d = JSON.parse(raw);
      for (const k in d.survey.photos) d.survey.photos[k] = "";
      for (const ep of d.tour.chapters)
        for (const key of Object.keys(ep.frames)) {
          ep.frames[key] = ep.frames[key].slice(-1);
        }
      localStorage.removeItem("previous");
      localStorage.setItem(slot, JSON.stringify(d));
      g.say("Storage full • kept records and shortened clips");
    } catch {
      g.say("Storage unavailable • export from the menu");
    }
  }
  if (desktop && slot === "soundings")
    desktop
      .store(raw)
      .catch(() => g.say("Disk save failed • export from the menu"));
}
function shot() {
  const c = document.createElement("canvas");
  const source = scene.renderer.domElement;
  c.width = Math.min(480, Math.round((360 * source.width) / source.height));
  c.height = Math.round((c.width * source.height) / source.width);
  scene.draw(pitch, aboard, view, true, raining);
  c.getContext("2d")!.drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.68);
}
function capture() {
  if (g.tour.region) {
    takeScene();
    return;
  }
  const f = visibleFish();
  if (!f) {
    g.say("No clear flank • centre a surfacing fish");
    return;
  }
  if (f.kind === 5 && dist(g, posts[Number(f.id[0])]) < 24)
    s.observe(g, f.id === "2-6" ? 0 : 1);
  const before = ledger(g, s).balance;
  s.photos[f.id] = shot();
  const gained = ledger(g, s).balance - before;
  tone(920);
  g.say(
    (gained ? "+" + gained + " cr • " : "Recorded • ") +
      species[f.kind][0] +
      (f.kind === 5 ? (f.id === "5-6" ? " • crescent" : " • plain flank") : ""),
  );
  save();
}
let mouseAim = true,
  previousMouse = false;
const netting = () => g.phase === "land" && g.age < netDuration;
let secured = false;
function celebrate() {
  tone(330, 0.35);

  const fish = g.target!,
    rank = g.medal(fish),
    cm = Math.round(fish.length * 100),
    best = g.tour.current.best[fish.kind] || 0;
  const prize = g.prize(fish);
  const card = el("landing");
  const title = fish.id === "5-6" && !g.tour.region ? "Crescent" : fish.form;
  const star = rank >= 2;
  card.style.setProperty(
    "--accent",
    ["#d6eada", "#8cdcd4", "#71cdff", "#d7a6ff", "#ffd276", "#fff5ed"][rank],
  );
  card.className = star ? "special" : "";
  card.replaceChildren();
  const line = (tag: string, value: string) => {
    const t = document.createElement(tag);
    t.textContent = value;
    card.append(t);
  };
  line(
    "small",
    "LANDED  ·  " +
      (star ? "✦  " : "") +
      ranks[rank].toUpperCase() +
      (best && cm > best ? "   ·   PERSONAL BEST" : ""),
  );
  line("strong", (title ? title + "  ·  " : "") + g.identify(fish));
  line(
    "span",
    [
      s.manual ? "Measure to confirm" : cm + " cm",
      best ? "Previous best " + best + " cm" : "First of this species here",
      prize ? "+" + prize + " grants on release" : "",
      Math.round(g.fightTime) + " s",
    ]
      .filter(Boolean)
      .join("  ·  "),
  );
  if (star) {
    const notes = [392, 493.88, 587.33, 784, 987.77, 1174.66, 1568].slice(
      0,
      rank + 2,
    );
    notes.forEach((n, i) =>
      setTimeout(() => {
        if (g.phase === "land" && g.target === fish && !dialog.open)
          tone(n, 0.65, (i % 2 ? 1 : -1) * 0.22);
      }, i * 104),
    );
    if (rank >= 4) tone(196, 1.4);
  }
}
function interact() {
  if (netting()) return;
  if (g.expedition.village) {
    if (g.z >= 12 && !swim(g.x, g.z)) return fieldbook();
    const i = closest(g);
    if (i < 0) {
      g.say("Walk closer to a resident · Tab for map");
      return;
    }
    fieldbook(i);
    return;
  }

  if (room) {
    facility = nearestCounter();
    show("Station");
    return;
  }
  if (g.canLand) {
    g.set("land");
    secured = false;
    measure = Math.round(g.target!.length * (s.manual ? 80 : 100));
    view = "";
    return;
  }
  if (g.phase === "land") {
    const f = g.target!;
    if (s.manual && Math.abs(measure - Math.round(f.length * 100)) > 2) {
      g.say(
        measure < f.length * 100
          ? "Extend the ruler to the nose"
          : "Shorten the ruler to the nose",
      );
      return;
    }
    if (g.expedition.active && !g.expedition.measured) {
      g.expedition.measured = true;
      tone(1020, 0.18);
      if (f === g.trophy) frame(6, false, true);
      return;
    }
    const c = g.tour;
    const pay = c.funding;
    const prize = g.prize(f);
    const recovered = quarry(g) === f;
    g.record(f, s.manual);
    if (g.expedition.active) {
      const boss = g.trophy === f;
      if (boss) {
        after = g.t + 1.45;
        nextShot = g.t + 0.18;
      }
      g.release();
      g.say(
        boss
          ? "Tagged · return to the village lab · Tab"
          : "Survey release +£25",
      );
      tone(780);
      save();
      return;
    }

    if (f === g.trophy) {
      frame(6, false, true);
      frame(7, false, true);
      after = g.t + 1.45;
      nextShot = g.t + 0.18;
    }
    if (c.region) {
      const desc =
        g.identify(f) +
        " · " +
        Math.round(f.length * 100) +
        " cm · " +
        (f.form || ranks[f.rank]);
      g.release();
      g.say(
        desc + (c.funding > pay ? " • +" + (c.funding - pay) + " grants" : ""),
      );
      tone(755);
      save();
      return;
    }
    const before = ledger(g, s).balance;
    const best = Math.max(
      0,
      ...g.fish
        .filter((v) => v.kind === f.kind && g.records[v.id])
        .map((v) => Math.round(100 * v.length)),
    );
    s.journal.unshift({
      id: f.id,
      cm: measure,
      at: Math.floor(g.hour * 60),
      rain: raining,
      seconds: Math.round(g.fightTime),
      peak: Math.round(g.peak),
      range: g.range,
      setup: outfit(g),
    });
    s.journal.length = Math.min(100, s.journal.length);
    s.measured[f.id] = measure;
    s.lesson = false;
    s.photos[f.id] = shot();
    g.release();
    const gain = ledger(g, s).balance - before;
    const cm = Math.round(f.length * 100);
    if (g.tracked === f.kind && complete(g, g.tracked)) g.tracked = -1;
    g.say(
      species[f.kind][0] +
        " • " +
        cm +
        " cm" +
        (best < cm
          ? best
            ? " • New best"
            : " • First record"
          : " • Released") +
        (prize ? " • +" + prize + " grants" : "") +
        (gain ? " • +" + gain + " cr" : ""),
    );
    if (recovered) {
      g.say(
        tags[f.kind][0] +
          " recovered · " +
          c.recovered +
          "/6 · +" +
          (c.recovered === 6 ? 75 : 20) +
          " grants • Open Lost Signals",
      );
      tone(880, 0.65);
    }
    tone(660);
    save();
    return;
  }
  if (g.phase !== "ready") return;
  if (aboard && dist(g, posts[near()]) > 24) {
    g.say("Approach a survey post to step ashore");
    return;
  }
  travel(near(), !aboard);
}
function travel(i: number, boat = true) {
  if (g.phase !== "ready") return;
  g.expedition.village = false;
  if (g.practice) {
    g.practice = false;
    g.style = 0;
  }
  room = false;
  after = 0;
  Object.assign(g, posts[i]);
  aboard = boat;
  g.yaw = 0;
  speed = 0;
  motor = false;
  anchor = true;
  view = "";
  photo = false;
  pitch = -0.205;
  closeBook();
  save();
  g.say(boat ? "Moored • W to paddle • M for motor" : "On foot • E to board");
}
function clear() {
  held.clear();
  touch?.reset();
  g.reel = g.free = g.lift = false;
  if (g.phase === "load") g.reset("Cast cancelled");
}
function closeBook() {
  dialog.close();
  page = "";
  msg = "";
  clear();
  mute(false);
}
function btn(label: string, action: () => void, on = false) {
  return (
    '<button class="' +
    (on ? "on" : "") +
    '" data-id="' +
    (buttons.push(action) - 1) +
    '">' +
    label +
    "</button>"
  );
}
let room = false,
  rx = 0,
  rz = 5,
  ry = 0,
  selected = 0,
  screening = 0,
  facility = 0,
  after = 0,
  nextShot = 0,
  filmBusy = false;
function frame(k: number, append = false, draw = false) {
  if (draw)
    scene.draw(
      pitch,
      aboard,
      view,
      false,
      raining || (g.pursuit && g.event === 1),
    );
  const source = scene.renderer.domElement,
    canvas = document.createElement("canvas");
  canvas.width = k === 5 || k === 7 ? 224 : 320;
  canvas.height = (canvas.width * 9) / 16;
  const ctx = canvas.getContext("2d")!,
    scale = Math.min(
      canvas.width / source.width,
      canvas.height / source.height,
    );
  ctx.fillStyle = "#0e2122";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(
    source,
    (canvas.width - source.width * scale) / 2,
    (canvas.height - source.height * scale) / 2,
    source.width * scale,
    source.height * scale,
  );
  g.tour.frame(k, canvas.toDataURL("image/jpeg", 0.56), append);
}
function nearestCounter() {
  const p = { x: rx, z: rz };
  return counters.reduce(
    (a, b, i) => (dist(p, b) < dist(p, counters[a]) ? i : a),
    0,
  );
}
function home() {
  room = true;
  rx = 0;
  rz = 5;
  ry = 0;
  photo = false;
  view = "";
  speed = 0;
  anchor = true;
  motor = false;
  closeBook();
}
function backRiver() {
  room = false;
  closeBook();
  save();
}
function takeScene() {
  if (room || g.practice) return;
  if (g.phase === "fight" && g.target === g.trophy) {
    frame(5, true, true);
    g.say("Fight recorded");
    return;
  }
  if (g.phase !== "ready") return;
  const kind = view === "below" ? 3 : g.pursuit && g.event === 6 ? 4 : 0;
  frame(kind, false, true);
  tone(870);
  g.say(cameraKinds[kind] + " recorded");
  save();
}
function inspectSite() {
  if (g.phase !== "ready" || g.practice || room) return;
  const info = g.local,
    e = g.tour.current,
    i = near();
  const n = info.clues.indexOf(i);
  if (dist(g, posts[i]) > 23 || n < 0) {
    show("Inquiry", "No fresh traces here. Check the unresolved reports.");
    return;
  }
  if (n === 2 && view !== "below") {
    view = "below";
    photo = false;
    closeBook();
    g.say("Submerged camera • inspect again to log the frame");
    return;
  }
  if (n < 2) {
    view = "";
    photo = false;
    g.yaw = Math.atan2(posts[i].x - 4 - g.x, g.z - posts[i].z + 6);
    pitch = -0.14;
  }
  e.bits |= 1 << n;
  frame(n === 2 ? 3 : 2, false, true);
  tone(870);
  save();
  if (n === 2) view = "";
  show("Inquiry", [info.trace, info.track, info.scan][n]);
}
const accounts = [
  "I was hauling the last basket when the line caught my wrist. The canoe turned sideways. Something red flashed under the stern.",
  "I reached for a loose float. A silver fish came clean out of the current and closed its teeth on my sleeve. The clinic patched my forearm.",
  "The raft tipped while I was checking the orchard nets. I struck my ribs against a post. The shape below me looked as wide as a door.",
  "I stepped into the silt. The riverbed moved and a sharp blow caught my ankle. My brother pulled me out.",
  "I had a hand in the water beside the stone steps. Something seized the glove and rolled. I never saw a fin.",
  "The boat was drifting through the reeds. A long jaw broke the surface and I felt a row of pinpricks on my hand.",
  "I was freeing the cable when the current pulled me under. My boot came back with the leather torn.",
  "The bait bucket was beside my knee. The fish jumped at it. I fell against the gunwale and cut my knee.",
  "I leaned out to reach a lure in the roots. The rod snapped back and the hook caught my cheek.",
  "I was kneeling by the gravel pool when a dark shape rushed the shallows. The loose line burned my fingers.",
];
function villageArrival(region: number) {
  const e = g.expedition;
  if (!e.started) {
    e.cash -= 850;
    e.started = true;
  }
  e.active = e.village = true;
  g.fast = g.auto = g.practice = false;
  if (g.tour.region !== region || !g.pursuit) g.populate(region);
  g.tour.current.arrived = true;
  g.tour.guide = e.guide;
  g.tour.challenge = false;
  g.tour.listening = false;
  s.lesson = false;
  room = aboard = motor = photo = false;
  anchor = true;
  speed = 0;
  view = "";
  g.x = 0;
  g.z = 4;
  g.yaw = -0.76;
  pitch = -0.12;
  closeBook();
  g.say("Find the survivor in the clinic");
  save();
}
function launchField(i: number) {
  const e = g.expedition;
  e.village = false;
  g.fast = g.auto = false;
  travel(i, true);
  const spot = g.hunting ? g.wake : g.trophy;
  if (e.ready(g) && i === (g.hunting ? g.runSite : g.local.site)) {
    g.yaw = Math.atan2(spot.x - g.x, g.z - spot.z);
    if (g.hunting) g.castRange = 16;
    else g.castRange = clamp(Math.round(dist(g, spot)), 5, 25);
  }
  g.say("Hold and release to cast · right-click on a firm pull");
  save();
}
function fieldbook(contact = -1, notice = "") {
  if (g.phase !== "ready") return;
  if (document.pointerLockElement) document.exitPointerLock();
  clear();
  page = "Village";
  dialog.dataset.screen = contact < 0 ? "file" : "talk";
  buttons = [];
  const e = g.expedition,
    d = e.current(g),
    r = g.local,
    index = g.tour.region;
  const revisit = (text = "") => {
    save();
    fieldbook(contact, text);
  };
  const pay = (label: string, n: number, act: () => void) =>
    btn(label + " · £" + n, () => {
      if (!e.buy(n))
        return revisit(
          "Insufficient funds. The survey board offers paid work.",
        );
      act();
      revisit("Recorded in the expedition ledger.");
    });
  const next = () => fieldbook();
  const tell = (label: string, bit: number, reply: string) =>
    btn(
      label,
      () => {
        d.bits |= bit;
        g.tour.current.bits |= bit & 7;
        if (bit === 1) g.tour.current.interview = true;
        tone(442);
        revisit(reply);
      },
      !!(d.bits & bit),
    );
  let body = "";
  const target = g.hunting ? g.runSite : r.site;
  const trace = String(r.trace);
  const source = accounts[index];
  if (contact === 0) {
    body =
      "<h2>" +
      r.guide +
      " · Survivor</h2><p>“" +
      r.story +
      "”</p>" +
      tell("What happened to you?", 1, source) +
      tell(
        "Where did it happen?",
        4,
        "Near " +
          r.sites[r.site] +
          ". Look for the broken gear in the net shed.",
      ) +
      tell("What was moving?", 8, r.track);
  } else if (contact === 1) {
    body =
      "<h2>Net repairer</h2><p>“Everyone blames the biggest fish. Check how the fibres broke.”</p>" +
      tell("Inspect damaged gear", 2, trace) +
      tell("Ask about the current", 8, r.track);
  } else if (contact === 2) {
    body =
      "<h2>Fishmonger</h2><p>Catch and release a small fish to earn a bait allowance. Mixed bait is free.</p>" +
      pay("Six bait portions", 24, () => (e.bait += 6)) +
      (e.wire
        ? "<p>Wire leader fitted</p>"
        : pay("Fit wire leader", 42, () => (e.wire = true))) +
      pay("Service rod", 18, () => (e.condition = 100));
  } else if (contact === 3) {
    body =
      "<h2>Boat keeper</h2>" +
      ["Survey skiff", "Quiet canoe", "Motor launch"]
        .map((name, i) =>
          i === g.tour.vessel
            ? "<p>Moored · " + name + "</p>"
            : pay(name, [20, 0, 100][i], () => (g.tour.vessel = i)),
        )
        .join("") +
      pay("Fuel · 10 L", 25, () => (e.fuel += 10)) +
      (e.guide
        ? "<p>Guide hired · quicker stamina recovery and landing support</p>"
        : pay("Hire local guide", 75, () => (e.guide = g.tour.guide = true)));
  } else if (contact === 4) {
    body =
      "<h2>Guesthouse</h2>" +
      [
        ["Camp until sunrise", 0, 330],
        ["Room until evening", 35, 1050],
      ]
        .map(([l, c, t]) =>
          pay(String(l), Number(c), () => {
            e.day++;
            g.minute = s.minute = Number(t) - g.t / 12;
            e.condition = Math.min(100, e.condition + (c ? 40 : 5));
            raining = !raining;
          }),
        )
        .join("") +
      btn("Help mend nets · earn £45", () => {
        e.cash += 45;
        g.minute = s.minute += 120;
        revisit("Two hours of work completed.");
      });
  } else if (contact === 5) {
    body =
      "<h2>Field biologist</h2>" +
      tell("Review underwater observations", 16, r.scan) +
      (d.tag && !d.closed
        ? btn("Compare tag and testimony", () => {
            d.closed = true;
            e.cash += 450;
            tone(880);
            revisit("Report filed · £450 research grant");
          })
        : d.closed
          ? ""
          : "<p>Return with the tagged specimen record to complete the report.</p>");
  }
  if (contact < 0) {
    body =
      '<section class="lead"><small>' +
      (d.closed
        ? "CASE CLOSED"
        : d.tag
          ? "REPORT"
          : e.ready(g)
            ? "THE HUNT"
            : "NEXT LEAD") +
      "</small><p>" +
      (d.closed
        ? "Filed · " + r.answer
        : d.tag
          ? "Take your record to the field lab."
          : !(d.bits & 1)
            ? "Speak with the survivor in the clinic."
            : !(d.bits & 2)
              ? "Inspect the damaged gear in the net shed."
              : !e.ready(g)
                ? "Compare the evidence and select a species."
                : "Search " +
                  r.sites[target] +
                  ". " +
                  (g.hunting
                    ? "Reel through the boil, pause on Follow, then strike on the pull."
                    : "Cast near the feeding fish. Watch for the pull.")) +
      "</p></section>";
    if (d.bits)
      body +=
        "<details " +
        (!e.ready(g) ? "open" : "") +
        "><summary>Evidence · " +
        [1, 2, 4, 8, 16].filter((bit) => d.bits & bit).length +
        "</summary>";
    if (d.notes > 0)
      body += "<p>Rejected identifications · " + d.notes + "</p>";
    if (d.bits & 1) body += "<p><b>Survivor</b> · " + source + "</p>";
    if (d.bits & 2) body += "<p><b>Physical evidence</b> · " + trace + "</p>";
    if (d.bits & 4) body += "<p>Incident site · " + r.sites[r.site] + "</p>";
    if (d.bits & 8) body += "<p>" + r.track + "</p>";
    if (d.bits & 16) body += "<p>" + r.scan + "</p>";
    if (d.bits) body += "</details>";
    if (d.tag && g.tour.current.frames[6]?.[0])
      body +=
        '<img alt="Specimen photograph" width="280" style="max-width:100%" src="' +
        g.tour.current.frames[6][0] +
        '">';
    if (d.tag)
      body +=
        "<p>" +
        r.legend +
        " · " +
        d.cm +
        " cm · estimated " +
        d.kg +
        " kg · " +
        d.seconds +
        " s · tagged and released</p>";
    if ((d.bits & 3) === 3 && !e.ready(g))
      body += r.fish
        .map((name, i) =>
          btn(
            name,
            () => {
              d.suspect = i;
              if (i === r.kind) {
                g.tour.current.solved = true;
                revisit(
                  "Working identification recorded. Match the tackle before you leave.",
                );
              } else {
                d.notes++;
                revisit(
                  "That identification conflicts with the evidence. The field lab has more information.",
                );
              }
            },
            d.suspect === i,
          ),
        )
        .join("");
    if (e.ready(g)) {
      body +=
        "<h2>Rig and route</h2>" +
        btn(
          "Pack heavy " + ["float", "bottom", "lure"][r.method] + " rig",
          () => {
            g.auto = g.fast = false;
            g.style = 0;
            g.castRange = 16;
            g.drag = 69;
            g.rig = 2;
            g.method = r.method;
            g.bait = r.bait;
            g.tour.technique = r.method;
            revisit("Rig fitted. Use Q to change it.");
          },
        );
      if (g.hunting && !e.wire)
        body +=
          "<p>Buy a wire leader at the bait market before targeting the tigerfish.</p>";
      if (e.packed(g) && g.method !== 2 && g.bait && !e.bait)
        body += "<p>Visit the bait market to restock first.</p>";
      else if (e.packed(g))
        body += btn(
          "Follow signs · " + r.sites[target],
          () => launchField(target),
          true,
        );
    }
    if (!e.village)
      body += btn(
        "Return to village",
        () => villageArrival(index),
        d.tag && !d.closed,
      );
    let help =
      "<details><summary>Field techniques</summary><p>Choose a reach, cast with the left button and wait for the firm pull. Use Space or right-click to strike. Pulse the reel in teal, release on a surge, and lift with the right button on recovery. The wheel sets drag. Lower the rod to recover grip. Press E to call for the net, then measure, photograph and release. Carry wire for the Goliath. Ask at boat hire for landing support.</p></details>";
    body +=
      "<details " +
      (e.village && g.z >= 12 ? "open" : "") +
      '><summary>River chart</summary><div class="reaches">' +
      r.sites.map((name, i) => btn(name, () => launchField(i))).join("");
    body += "</div></details>";
    if (e.village)
      body +=
        '<details><summary>Village map</summary><small>UPSTREAM</small><div class="street"><span>Bait market</span><span>Boat hire</span><span>Clinic</span><span>Net shed</span><span>Guesthouse</span><span>Field lab</span></div><small>JETTY</small></details>';
    body += help;
    body +=
      "<details><summary>Other expeditions · " +
      e.evidence.filter((f) => f.closed).length +
      "/10 reports</summary>" +
      regions
        .map((v, i) =>
          btn(v.name + (e.evidence[i].closed ? " ✓" : ""), () => {
            if (i !== index) e.guide = false;
            villageArrival(i);
          }),
        )
        .join("") +
      "<hr>" +
      btn("Leave expedition · keep progress", () => {
        e.village = e.active = false;
        g.populate(0);
        travel(0, false);
      }) +
      "</details>";
  }
  dialog.innerHTML =
    journalHeader(
      r.name + "  /  Day " + e.day,
      contact < 0 ? "" : btn("Review evidence", next),
    ) +
    "<h1>" +
    (contact < 0 ? r.title : placesOfInterest[contact][0]) +
    "</h1>" +
    (notice ? "<blockquote>" + notice + "</blockquote>" : "") +
    body +
    '<div class="supplies">£' +
    Math.floor(e.cash) +
    " &nbsp; · &nbsp; " +
    e.fuel.toFixed(1) +
    " L fuel &nbsp; · &nbsp; " +
    e.bait +
    " bait &nbsp; · &nbsp; Rod " +
    e.condition +
    "%</div>";
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  dialog
    .querySelectorAll("button")
    .forEach((b) => (b.onclick = buttons[Number(b.dataset.id)]));
}

function hunt() {
  if (g.phase !== "ready" || g.practice) return;
  g.fast = false;
  g.auto = false;
  trip(1);
  save();
}
function journalHeader(title: string, links: string) {
  return (
    '<div class="journalHead"><small>' +
    title +
    "</small>" +
    btn("Resume ×", closeBook) +
    "</div>" +
    (links ? '<nav class="journalTabs">' + links + "</nav>" : "")
  );
}
function invitation() {
  return (
    '<article class="congo"><img alt="Goliath tigerfish" src="' +
    tigerPlate +
    '"><div><small>CONGO RIVER</small><h2>Goliath tigerfish</h2><p>Interview the survivor, examine the net and track the fish.</p>' +
    btn("Village expedition", () => villageArrival(1), true) +
    btn("Hunt Crosscut", hunt) +
    "</div></article>"
  );
}
function trip(k: number) {
  if (!g.tour.unlocked(k) || g.phase !== "ready" || g.practice) return;
  room = false;
  after = 0;
  const packed = outfit(g);
  g.populate(k);
  equip(g, packed);
  g.tour.technique = g.method;
  s.lesson = false;
  travel(0, false);
  g.say(g.local.title + " • Tab for the case file");
  show("Inquiry");
}
function route(n: number) {
  room = false;
  after = 0;
  travel(n, true);
}
function panel(tab: string, stable: boolean) {
  const c = g.tour,
    e = c.current,
    d = g.local;
  const nav = (label: string, dest = label) =>
    btn(label, () => show(dest), dest === tab);
  const refresh = (m = "") => {
    save();
    show(tab, m);
  };
  const flag = (v: boolean) => (v ? "✓ " : "○ ");
  const banner = (label: string, copy: string) =>
    '<section class="brief"><small>' + label + "</small>" + copy + "</section>";
  const funds =
    "<small>" +
    c.funding +
    " GRANTS   /   " +
    c.rep +
    " REPUTATION   /   " +
    c.count +
    " OF 10 FILMS   /   " +
    c.sponsor +
    "</small>";
  const go = stable && !g.practice;
  const staff = () =>
    stations
      .map((name, i) =>
        btn((c.facilities.includes(i) ? "✓ " : "") + name, () => {
          facility = i;
          show("Station");
        }),
      )
      .join("");
  if (tab === "Signals" && !c.region) {
    const ping = bearing(g);
    return (
      "<h1>Lost Signals</h1>" +
      funds +
      banner(
        "AMAZON  /  " + c.recovered + " OF 6 TAGS",
        "A storm took the receiver off the jetty. Six tagged fish are still transmitting. Find each one, catch it and release it to recover its record. Earn 20 grants each and 75 for the final tag.",
      ) +
      (ping
        ? "<h2>" +
          tags[ping.f.kind][0] +
          " · " +
          ping.text +
          "</h2><p>" +
          tags[ping.f.kind][1] +
          "</p>" +
          (ping.close
            ? "<p>Receiver locked. Face the signal with the arrow keys or drag to aim. Match the cast distance. Let the fish settle if the motor spooked it.</p><details><summary>Bait clue</summary>" +
              tags[ping.f.kind][2] +
              "</details>"
            : "<p>Pick a listening post or paddle. Within 34 m the receiver gives a bearing relative to your aim. A faster pulse means you’re getting closer.</p>") +
          (go
            ? d.sites
                .map((name, j) => btn(name, () => route(j), near() === j))
                .join("") +
              btn("Switch off", () => {
                c.listening = false;
                refresh();
              })
            : "")
        : c.recovered === 6
          ? "<h2>Array restored</h2><p>Your six tagged specimens are on display inside headquarters.</p>"
          : go
            ? btn("Tune receiver", () => {
                c.listening = true;
                refresh();
              })
            : "<p>Return to the river with your line in to tune the receiver.</p>") +
      "<p>" +
      nav("Tackle") +
      nav("HQ") +
      "</p>" +
      tags
        .map(([n], k) =>
          c.tagged[k]
            ? '<div class="entry">✓ ' +
              n +
              " · " +
              species[k][0] +
              " · " +
              c.tagged[k] +
              " cm</div>"
            : "",
        )
        .join("")
    );
  }
  if (tab === "Atlas")
    return (
      "<h1>Expedition atlas</h1>" +
      (go ? invitation() : "") +
      funds +
      banner(
        c.series,
        c.count === 10
          ? "Season complete. All ten documentaries are available in your studio."
          : "Choose a reporting lead. Each new film opens another destination. The Amazon also retains the original Two Breaths survey.",
      ) +
      "<p>" +
      (!c.region && !room ? nav("Lost Signals", "Signals") : "") +
      nav("HQ") +
      nav("Studio") +
      nav("Inquiry") +
      (c.region === 0 ? nav("Two Breaths", "Case") : "") +
      "</p>" +
      '<div class="workGrid">' +
      regions
        .map((r, k) => {
          const ep = c.chapters[k];
          return (
            '<article class="task" style="border-color:' +
            r.green +
            '"><small>' +
            String(k + 1).padStart(2, "0") +
            " · " +
            r.name +
            "</small><h2>" +
            r.title +
            "</h2><p>" +
            r.story +
            "</p><div>" +
            (ep.score
              ? ep.score + "/100 · Filed"
              : ep.target
                ? "Specimen released"
                : ep.arrived
                  ? "In progress"
                  : "New report") +
            "</div>" +
            (c.unlocked(k)
              ? btn("Plan " + r.name, () => {
                  selected = k;
                  show("Plan");
                })
              : "Opens after " + (k - 1) + " films") +
            "</article>"
          );
        })
        .join("") +
      "</div>"
    );
  if (tab === "Plan" && !go)
    return (
      "Finish the current cast or practice session before planning a trip." +
      nav("Atlas")
    );
  if (tab === "Plan") {
    const r = regions[selected];
    return (
      "<h1>" +
      r.name +
      "</h1>" +
      funds +
      banner(r.title, r.story) +
      "<p>Local contact · " +
      r.guide +
      " · " +
      r.biome +
      " terrain<br>Forecast · " +
      skies[g.event] +
      " → " +
      skies[(g.event + 1) % 8] +
      "</p>" +
      "<h2>Choose transport</h2>" +
      ["Survey skiff", "Quiet canoe", "Motor launch"]
        .map((n, k) =>
          btn(
            n,
            () => {
              if (k === 2 && !c.facilities.includes(3))
                return refresh("Upgrade the boathouse first.");
              c.vessel = k;
              refresh();
            },
            c.vessel === k,
          ),
        )
        .join("") +
      "<p>Canoe paddles quietly. The launch has a faster motor. Loan tackle and passage are free. Hire a guide and stock bait locally after arrival.</p><h2>Pack an outfit</h2>" +
      ["Medium float", "Heavy bottom", "Heavy lure", "Heavy float"]
        .map((label, j) =>
          btn(
            label,
            () => {
              equip(
                g,
                [
                  [1, 0, 0, 0, 11, 23],
                  [2, 1, 0, 2, 13, 69],
                  [2, 2, 0, 4, 13, 69],
                  [2, 0, 0, 4, 13, 69],
                ][j],
              );
              refresh("Packed " + label);
            },
            g.method === [0, 1, 2, 0][j] && g.rig === (j ? 2 : 1),
          ),
        )
        .join("") +
      "<p>" +
      (go
        ? btn("Depart", () => trip(selected))
        : "Retrieve the line and end practice before departure.") +
      nav("Atlas")
    );
  }
  if (tab === "Inquiry") {
    const nearPost = dist(g, posts[near()]) < 23;
    return (
      "<h1>" +
      d.title +
      "</h1>" +
      funds +
      (g.hunting
        ? "<p><b>Crosscut · " +
          e.escapes +
          " escapes</b> — " +
          (e.solved
            ? "The hunter follows shoals between Twin races, Black steps and Foam pool. Follow the drifting scales. Each lost fish changes the search."
            : "Interview Mado. Inspect two sites, then identify the predator to read its feeding lane.") +
          "</p>"
        : "") +
      banner(d.name + "   /   " + c.clues + " OF 3 CLUES", d.story) +
      "<p>" +
      nav("Itinerary") +
      nav("Techniques") +
      nav("Studio") +
      (c.region === 0 ? nav("Two Breaths", "Case") : "") +
      "</p>" +
      (!g.pursuit
        ? go
          ? btn("Begin The Broken Nets", () => trip(0))
          : "Finish fishing first."
        : "") +
      (g.pursuit && go && !room && nearPost && near() === 0
        ? btn(flag(e.interview) + "Interview " + d.guide, () => {
            e.interview = true;
            {
              const yaw = g.yaw,
                prior = pitch;
              g.yaw = Math.atan2(1.1 - g.x, g.z - 1.15);
              pitch = -0.34;
              view = "";
              photo = false;
              frame(1, false, true);
              g.yaw = yaw;
              pitch = prior;
            }
            refresh(
              d.guide +
                " • " +
                d.story +
                " I’d check " +
                d.sites[d.clues[0]] +
                " before blaming a predator.",
            );
          })
        : "<p>Meet " + d.guide + " at " + d.sites[0] + ".</p>") +
      '<div class="workGrid">' +
      d.clues
        .map(
          (site, k) =>
            '<article class="task"><small>' +
            flag(!!(e.bits & (1 << k))) +
            ["PHYSICAL TRACE", "WITNESS TRAIL", "SUBMERGED CAMERA"][k] +
            "</small><b>" +
            d.sites[site] +
            "</b><p>" +
            (e.bits & (1 << k)
              ? [d.trace, d.track, d.scan][k]
              : [
                  "Check the damaged gear by the orange stake.",
                  "Inspect the abandoned tackle.",
                  "Drop the camera and inspect the footage.",
                ][k]) +
            "</p>" +
            (go && g.pursuit
              ? !room && nearPost && near() === site
                ? btn(
                    k === 2 && view !== "below"
                      ? "Lower camera"
                      : "Inspect evidence",
                    inspectSite,
                  )
                : btn("Travel to " + d.sites[site], () => route(site))
              : "") +
            "</article>",
        )
        .join("") +
      "</div>" +
      (g.hunting && e.solved
        ? '<section class="brief"><small>DRIFT SURVEY</small><b>' +
          g.scent +
          "</b><p>Upstream runs from Twin races through Black steps to Foam pool.</p>" +
          (go
            ? [2, 3, 5]
                .map((n) => btn("Scout " + d.sites[n], () => route(n)))
                .join("")
            : "") +
          "</section>"
        : "") +
      "<h2>Which animal fits?</h2>" +
      (e.solved
        ? banner(d.fish[d.kind], d.answer)
        : [0, 1, 2]
            .map((j) => {
              const k = [d.kind, 1, 3][(j + c.region + 1) % 3];
              return btn(d.fish[k], () => refresh(c.theory(k)));
            })
            .join("")) +
      "<p>" +
      flag(e.target) +
      "Document and release the marked individual. " +
      (g.hunting && e.solved
        ? "Pack the heavy lure and minnow. Approach without the motor. Look for a cluster of rings. Cast 16 m just beyond them. Reel for half a second and pause. Ignore the first knock. Strike on the firm pull. Turn towards sideways runs. You must land two clean lifts. Tap Lift or right-click as the surge ends with tension in teal."
        : e.solved || c.guide
          ? "Try " +
            d.sites[d.site] +
            " with a heavy " +
            ["float", "bottom rig", "lure"][d.method] +
            " and " +
            baits[d.bait] +
            ". " +
            (c.region
              ? "Cast 13 m upstream."
              : "Cast 18 m to the left towards the channel bed.")
          : "A catch made before the interview still counts.") +
      "</p>" +
      (go && (e.solved || c.guide)
        ? btn("Pack recommended outfit", () => {
            g.rig = 2;
            g.drag = 69;
            g.bait = d.bait;
            g.method = d.method;
            g.castRange = g.hunting ? 16 : c.region ? 13 : 18.4;
            g.style = 0;
            c.technique = 7;
            refresh(
              g.hunting
                ? "Rig ready. Check the drift at the three pools below."
                : "Heavy outfit packed. Aim and cast from the field site.",
            );
          })
        : "") +
      "<p>" +
      flag(e.side) +
      "Local request · release a " +
      d.fish[d.side] +
      " for 15 grants.</p>" +
      (c.ready ? nav("Produce documentary", "Studio") : "")
    );
  }
  if (tab === "Itinerary") {
    const here = near(),
      at = dist(g, posts[here]) < 23;
    return (
      "<h1>" +
      d.name +
      "</h1>" +
      funds +
      banner(
        "RIVER BULLETIN   /   " + Math.ceil(80 - (g.t % 80)) + " S",
        skies[g.event] +
          " · " +
          [
            "Survey conditions are steady.",
            "Visibility falls. Watch for lightning.",
            "A flooded channel opens across the gravel bars.",
            "Exposed bars narrow the channel.",
            "Shoals approach bait from further away.",
            "Schools are moving between feeding lanes.",
            "Look upstream for a low flight and press R.",
            "A rare visitor is feeding. Watch for the gold ripple.",
          ][g.event],
      ) +
      "<p>Next · " +
      skies[(g.event + 1) % 8] +
      "</p>" +
      nav("Inquiry") +
      nav("Atlas") +
      nav("Tackle") +
      "<h2>Boat transfers</h2>" +
      d.sites
        .map((name, k) =>
          btn(
            name + " · " + -posts[k].z + " m",
            () => (go ? route(k) : refresh("Retrieve the line first.")),
            here === k && at,
          ),
        )
        .join("") +
      (go
        ? "<h2>Field camp</h2>" +
          btn("Pitch camp here", () => {
            if (room || !at) return refresh("Move to a survey post first.");
            e.camp = here;
            refresh("Camp established at " + d.sites[here]);
          }) +
          (e.camp >= 0
            ? btn("Return to camp", () => route(e.camp)) +
              (at && here === e.camp && !room
                ? btn("Wait for next event", () => {
                    c.eventShift = (c.eventShift + 1) % 8;
                    g.minute = s.minute += 30;
                    refresh();
                  })
                : "")
            : "") +
          "<p>" +
          btn(
            c.guide ? "Guide on board" : "Hire " + d.guide + " · " + d.fee,
            () =>
              refresh(
                c.guide || c.hire()
                  ? "Search " + d.sites[d.site] + " with " + baits[d.bait] + "."
                  : "Insufficient funding.",
              ),
            c.guide,
          ) +
          btn(
            c.supplied ? "Specialist bait packed" : "Stock specialist bait · 5",
            () =>
              refresh(
                c.supplied || c.supply()
                  ? "Mixed bait now substitutes for specialist bait."
                  : "Insufficient funding.",
              ),
            c.supplied,
          ) +
          "</p>" +
          btn("Film this view", () => {
            if (!room) {
              closeBook();
              takeScene();
            }
          })
        : "")
    );
  }
  if (tab === "Techniques")
    return (
      "<h1>Fishing techniques</h1><p>Use Q to customise the outfit. Heavy gear is free.</p>" +
      rigs
        .map(
          (name, k) =>
            '<div class="entry">' +
            btn(
              name,
              () => {
                if (!go) return;
                c.technique = k;
                if (k !== 7) g.method = [0, 1, 2, 0, 2, 0, 0][k];
                if (k === 5) g.bait = 3;
                if (k === 7) {
                  g.rig = 2;
                  g.drag = 69;
                }
                refresh();
              },
              c.technique === k,
            ) +
            [
              "Watch for the float to dive.",
              "A weight holds bait against the bed.",
              "Reel in bursts between pauses.",
              "Twice the current drift and a wider scent trail.",
              "Paddle with the line out to tow the lure.",
              "Insect presentation skims the surface. Favours small surface hunters.",
              "Increased attraction after dusk, reduced in daylight.",
              "Heavy rod and 25 m of spare line. Retains the selected presentation.",
            ][k] +
            "</div>",
        )
        .join("") +
      btn(
        "Long-run challenge",
        () => {
          if (go) {
            c.challenge = !c.challenge;
            refresh();
          }
        },
        c.challenge,
      ) +
      "<p>This challenge limits the spool to 48 m. On surge, sprint and hauling encounters, paddle towards the fish during its first run. A/D moves sideways while anchored during a fight. Lift with the right button to unpin a bottom fish.</p>" +
      nav("Itinerary")
    );
  if (tab === "HQ")
    return (
      "<h1>Field station</h1>" +
      funds +
      banner(
        "HEADQUARTERS",
        room
          ? "Walk between the counters. E opens the nearest facility."
          : "Your collection, research and upgrades stay here between expeditions.",
      ) +
      "<p>" +
      (go
        ? room
          ? btn("Return to river", backRiver)
          : btn("Walk inside", home)
        : "Finish your cast first.") +
      nav("Atlas") +
      nav("Studio") +
      "</p>" +
      staff() +
      "<h2>Distinctions</h2>" +
      (c.chapters
        .flatMap((ep, j) =>
          Object.entries(ep.honours)
            .filter(([k, v]) => v >= 2)
            .map(
              ([k, v]) =>
                "<p>✦ " +
                ranks[v] +
                " · " +
                regions[j].fish[+k] +
                " · " +
                regions[j].name +
                "</p>",
            ),
        )
        .join("") ||
        "<p>Release a trophy or rarer specimen to earn a distinction.</p>") +
      "<h2>Lost Signals · " +
      c.recovered +
      "/6</h2><p>Turn around inside the cabin to see your recovered fish on the entrance wall.</p>" +
      (!c.region && !room ? nav("Lost Signals", "Signals") : "") +
      "<h2>Exhibits</h2>" +
      c.chapters
        .map((ep, i) =>
          ep.target
            ? "<p>" +
              regions[i].legend +
              " · " +
              regions[i].fish[regions[i].kind] +
              " · " +
              regions[i].cm +
              " cm</p>"
            : "",
        )
        .join("")
    );
  if (tab === "Station") {
    const i = facility;
    const details = [
      c.chapters
        .map((ep, k) =>
          ep.target ? regions[k].legend + " · " + regions[k].cm + " cm" : "",
        )
        .filter(Boolean)
        .join("<br>") || "Your first replica awaits.",
      c.facilities.includes(i) && c.clues >= 2
        ? "Sample match · " + d.fish[d.kind]
        : "Collect two traces and upgrade the lab for an identification.",
      nav("Tackle") + nav("Techniques"),
      btn("Select expedition boat", () => {
        selected = c.region;
        show("Plan");
      }),
      '<div class="plates">' +
        c.chapters
          .flatMap((ep) =>
            Object.values(ep.frames).map(
              (urls) => '<img src="' + urls[0] + '">',
            ),
          )
          .join("") +
        "</div>",
      nav("Atlas") + nav("Studio"),
      nav("Itinerary"),
      c.chapters
        .map((ep, k) =>
          ep.score
            ? regions[k].title +
              " · " +
              ep.score +
              "/100 · " +
              regions[k].answer
            : "",
        )
        .filter(Boolean)
        .join("<br>") || "File a film to open your first exhibit.",
    ][i];
    return (
      "<h1>" +
      stations[i] +
      "</h1>" +
      funds +
      banner("FACILITY", benefits[i]) +
      "<p>" +
      (c.facilities.includes(i)
        ? "Upgraded"
        : btn("Upgrade · 35", () =>
            refresh(c.buy(i) ? "Upgrade installed." : "Insufficient funding."),
          )) +
      nav("HQ") +
      "</p>" +
      details
    );
  }
  if (tab === "Studio") {
    return (
      "<h1>Documentary studio</h1>" +
      funds +
      banner(
        c.series + "  /  " + d.title,
        "Record the investigation, identify the animal and release it. Trophy fights are filmed automatically. Sponsors add 15 grants per new episode at 150 reputation and 30 at 400. Use R to add landscape, underwater or wildlife footage.",
      ) +
      '<p><label>Series title <input id="series" maxlength="36"></label>' +
      btn("Save title", () => {
        const name = dialog
          .querySelector<HTMLInputElement>("#series")
          ?.value.replace(/[^\p{L}\p{N} .!?’-]/gu, "")
          .slice(0, 36)
          .trim();
        if (name) {
          c.series = name;
          refresh("Series renamed.");
        }
      }) +
      nav("Inquiry") +
      nav("Atlas") +
      "</p>" +
      '<div class="plates">' +
      Object.entries(e.frames)
        .map(
          ([k, urls]) =>
            '<article><img src="' +
            urls[0] +
            '">' +
            cameraKinds[+k] +
            "</article>",
        )
        .join("") +
      "</div>" +
      "<p>" +
      ["Discovery", "Evidence", "Camera", "Rarity", "Accuracy", "Handling"]
        .map((a, k) => a + " " + c.scores[k])
        .join(" · ") +
      "</p>" +
      (c.ready && e.frames[6] && e.frames[7]
        ? btn(e.score ? "Update episode" : "Produce episode", () => {
            const pay = c.produce();
            screening = c.region;
            save();
            show(
              "Cinema",
              "Film scored " + e.score + "/100 · +" + pay + " grants",
            );
          })
        : "<p>" +
          flag(e.solved) +
          "Theory confirmed · " +
          flag(e.target) +
          "Target released</p>") +
      "<h2>Season library</h2>" +
      c.chapters
        .map((ep, i) =>
          ep.score
            ? btn(regions[i].title + " · " + ep.score, () => {
                screening = i;
                show("Cinema");
              })
            : "",
        )
        .join("") +
      "<h2>Regional records</h2>" +
      Object.entries(e.best)
        .map(([k, n]) => d.fish[+k] + " · " + n + " cm")
        .join("<br>") +
      "<p>" +
      e.catches +
      " releases · " +
      (e.variant || "No rare forms yet") +
      "</p>"
    );
  }
  if (tab === "Cinema") {
    const idx = screening;
    return (
      "<h1>" +
      regions[idx].title +
      "</h1>" +
      projection(c, idx) +
      nav("Studio") +
      nav("Atlas") +
      btn(filmBusy ? "Encoding…" : "Export video", async () => {
        if (filmBusy) return;
        filmBusy = true;
        show("Cinema", "Keep this tab open while the episode plays.");
        try {
          await exportFilm(c, idx);
          filmBusy = false;
          if (page === "Cinema") show("Cinema", "Export complete.");
        } catch {
          filmBusy = false;
          if (page === "Cinema")
            show(
              "Cinema",
              "Video encoding unavailable. The in-game film is saved.",
            );
        }
      })
    );
  }
  return "";
}

function show(tab: string, message = "") {
  if (
    g.expedition.active &&
    g.phase === "ready" &&
    !["Menu", "Tackle", "Touch", "Saves"].includes(tab)
  )
    return fieldbook();

  if (g.tour.region) {
    if (tab === "Case" || tab === "Fieldwork") tab = "Inquiry";
    if (tab === "Map") tab = "Itinerary";
    if (["Logbook", "Records", "Outfitter"].includes(tab)) tab = "Studio";
  }
  if (room && ["Case", "Fieldwork", "Map", "Touch", "Tackle"].includes(tab))
    tab = "HQ";
  if (document.pointerLockElement) document.exitPointerLock();
  clear();
  const previousTop = page === tab && tab === "Tackle" ? dialog.scrollTop : 0;
  page = tab;
  dialog.dataset.screen = tab;
  msg = message;
  buttons = [];
  if (!dialog.open) dialog.showModal();
  let content = "",
    i = near();
  const tabBtn = (n: string) => btn(n, () => show(n), tab === n);
  const stable = g.phase === "ready";
  content = panel(tab, stable);
  if (tab === "Case") {
    content =
      (stable && !g.practice ? invitation() : "") +
      '<section class="amazon"><small>AMAZON RIVER</small><h1>Two Breaths</h1><p>Find out whether two sightings belong to the same fish.</p>' +
      btn("The Broken Nets", () => show("Inquiry")) +
      btn("Lost Signals", () => show("Signals")) +
      "</section><details " +
      (s.synced ||
      s.camera >= 0 ||
      Object.keys(s.photos).length ||
      s.pair ||
      s.proof ||
      Object.keys(g.records).length
        ? "open"
        : "") +
      "><summary>Survey team &amp; evidence</summary>" +
      board(g, s) +
      '<div class="fieldLink">' +
      tabBtn("Logbook") +
      "<strong>" +
      ledger(g, s).kinds +
      "/6 species · " +
      ledger(g, s).balance +
      " cr</strong></div>" +
      (stable && !s.done
        ? btn("Casting lesson", () => {
            travel(0, false);
            s.lesson = true;
            g.style = 0;
            g.rig = 1;
            g.drag = 23;
            g.method = 0;
            g.bait = 0;
            g.castRange = 11;
            g.tracked = -1;
            save();
          }) + btn("Accuracy course", course)
        : "") +
      "<h2>Survey team</h2>" +
      crew
        .map((c, j) =>
          btn(c[0] + " · " + c[1], () => {
            person = j;
            show("Radio");
          }),
        )
        .join("") +
      "<h2>Do the sightings belong to one fish?</h2>" +
      ["One fish", "Two · flank photos", "Two · timed observations"]
        .map((l, j) =>
          btn(
            l,
            () => {
              let m = s.claim(["one", "photos", "time"][j]);
              save();
              show(tab, m);
            },
            !!s.proof && s.proof === ["", "photos", "time"][j],
          ),
        )
        .join("") +
      "<p>Clocks " +
      (s.synced ? "aligned" : "unverified") +
      " · " +
      (s.pair ? "Overlap recorded" : "No overlap") +
      " · " +
      (g.records["5-6"] ? "Marked fish released" : "Marked fish outstanding") +
      "</p>" +
      (s.done
        ? "<h2>Survey closed · two individuals</h2>Evidence by " +
          (s.proof === "time"
            ? "synchronised observations"
            : "flank comparison") +
          " · " +
          Object.keys(s.photos).length +
          " photos · " +
          Object.values(g.records).reduce((a, b) => a + b, 0) +
          " releases. Free fishing available."
        : "") +
      "</details>";
  }
  if (tab === "Radio") {
    const c = crew[person];
    content =
      "<h1>" +
      c[0] +
      "</h1><p>" +
      c[2] +
      "</p>" +
      (s.talk[person]
        ? "<p>" + c[3] + "</p>"
        : btn("Ask for a lead", () => {
            s.talk[person] = true;
            save();
            show(tab);
          }));
    if (person === 2 && "2-6" in s.photos)
      content +=
        "<p>That’s the back I saw. Look just ahead of the tail. Do you see the same patch of pale scales in Lia’s frame?</p>";
    if (person === 1 && s.camera >= 0)
      content +=
        "<p>I’ll leave the camera running. Head to the other post and keep your lens on the water. Watch the trail indicator for a matching breath.</p>";
    if (person === 0 && s.talk[0])
      content +=
        "<p>Ferry bell · Fig 05:34 / Lake 05:30. Both recordings have the same double chime.</p>";
    if (person === 0 && g.records["5-6"])
      content +=
        "<p>I’ve got your release record. The crescent matches the damaged frame.</p>";
    if (person === 0 && stable && !g.practice)
      content +=
        btn("Synchronise ferry frames", () => {
          s.synced = true;
          s.talk[0] = true;
          save();
          show(tab, "Fig camera corrected by four minutes.");
        }) +
        btn("File report", () => {
          const done = s.report(g);
          if (done) s.free = true;
          save();
          if (done) {
            tone(740);
            freeMode = true;
          }
          show(
            "Case",
            done
              ? c[4]
              : "Return to the landing with proof and a recorded release of the marked arapaima.",
          );
        });
    if (person === 1) content += tabBtn("Map");
    if (s.done) content += "<p>" + c[4] + "</p>";
  }
  if (tab === "Map") {
    content =
      "<h1>River log</h1>" +
      riverMap(g, s) +
      "Select a stop for a lift with Bento. At the fig or lake, set a trail camera and watch the other site through your lens.<p>" +
      places
        .map((p, j) =>
          btn(
            p + " · " + -posts[j].z + " m",
            () => (stable ? travel(j) : show(tab, "Retrieve your line first.")),
            i === j,
          ),
        )
        .join("") +
      "</p>";
    if (stable && [2, 5].includes(i) && dist(g, posts[i]) < 24)
      content += btn("Set trail camera here", () => {
        s.camera = i === 2 ? 0 : 1;
        save();
        show(
          tab,
          "Camera deployed. Watch through the lens at the other post. A matching breath logs automatically.",
        );
      });
    content +=
      "<p>Trail camera · " +
      (s.camera < 0 ? "in pack" : places[s.camera ? 5 : 2]) +
      "</p>" +
      btn("Pin position", () => {
        s.pins.push(
          time() +
            " • " +
            places[i] +
            " " +
            Math.round(g.x) +
            " " +
            Math.round(g.z),
        );
        s.pins = s.pins.slice(-30);
        save();
        show(tab);
      }) +
      "<p>" +
      s.pins.join("<br>") +
      "</p>";
  }
  if (tab === "Fieldwork") {
    const l = ledger(g, s),
      count = l.jobsDone.filter(Boolean).length;
    content =
      '<h1>River assignments</h1><div class="brief"><small>' +
      count +
      " OF 6 FILED &nbsp; / &nbsp; " +
      l.balance +
      " CR</small>" +
      (count === 6
        ? "All reaches surveyed. Try improving your personal records."
        : "Release the requested fish at each reach. Bento can take you there with the suggested loan tackle.") +
      "</div><p>" +
      tabBtn("Outfitter") +
      " " +
      tabBtn("Logbook") +
      "</p>";
    content +=
      '<div class="workGrid">' +
      jobs
        .map((job, k) => {
          const done = l.jobsDone[k];
          const best = g.fish
            .filter((f) => g.records[f.id] && f.kind === k)
            .sort((a, b) => b.length - a.length)[0];
          return (
            '<article class="task"><small>' +
            places[job.site].toUpperCase() +
            " · " +
            (done ? "FILED" : "+20 CR") +
            "</small><h2>" +
            job.title +
            "</h2><b>" +
            species[k][0] +
            "</b>" +
            (best ? " · Best " + Math.round(best.length * 100) + " cm" : "") +
            "<p>" +
            job.tip +
            "</p>" +
            "<div>" +
            ["Light", "Medium", "Heavy"][job.rig] +
            " · " +
            ["Float", "Bottom", "Lure"][job.method] +
            " · " +
            baits[job.bait] +
            "</div>" +
            (stable && !g.practice
              ? btn(
                  (done ? "Revisit " : "Fish ") + places[job.site],
                  () => {
                    travel(job.site);
                    prepare(g, k);
                    s.lesson = false;
                    pitch = -Math.atan2(1.7, g.castRange);
                    g.say(
                      species[k][0] +
                        " • " +
                        baits[g.bait] +
                        " • Cast towards the ring",
                    );
                    save();
                  },
                  g.tracked === k,
                )
              : "Retrieve your line or end practice first.") +
            "</article>"
          );
        })
        .join("") +
      "</div>";
    if (g.tracked >= 0 && stable)
      content += btn("Stop tracking", () => {
        g.tracked = -1;
        save();
        show(tab);
      });
  }
  if (tab === "Outfitter") {
    const l = ledger(g, s);
    content =
      '<h1>Landing outfitter</h1><div class="brief"><small>SURVEY ACCOUNT</small>' +
      l.balance +
      " credits available · " +
      l.earned +
      " earned · " +
      l.spent +
      " spent</div><p>First release of a species +10 · Each assignment +20 · Each arapaima flank +15 · Overlapping breaths +30 · Filed case +40 · Score 350 in practice +25. Each award pays once.</p>" +
      tabBtn("Logbook") +
      '<div class="workGrid">' +
      gear
        .map(
          (item, k) =>
            '<article class="task"><h2>' +
            item.name +
            "</h2><p>" +
            item.detail +
            "</p>" +
            (g.owned.includes(k)
              ? "<strong>Fitted</strong>"
              : stable && !g.practice
                ? btn("Fit · " + item.price + " cr", () => {
                    const ok = buy(g, s, k);
                    if (ok) {
                      save();
                      tone(750);
                    }
                    show(
                      tab,
                      ok
                        ? item.name + " fitted."
                        : "Earn " +
                            (item.price - l.balance) +
                            " more credits through fieldwork.",
                    );
                  })
                : "Finish this cast or practice first.") +
            "</article>",
        )
        .join("") +
      "</div>";
  }
  if (tab === "Logbook") {
    content = "<h1>Catch log</h1>" + tabBtn("Records");
    if (s.journal.length)
      content += btn("Export CSV", () => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([csv(g, s)], { type: "text/csv;charset=utf-8" }),
        );
        a.download = "Soundings-catches.csv";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      });
    content +=
      "<p>Latest 100 releases, newest first. Earlier saves keep their species records and photographs.</p>" +
      s.journal
        .map((e) => {
          const [
            name,
            reach,
            clock,
            weather,
            cm,
            rig,
            method,
            bait,
            range,
            duration,
            peak,
          ] = describe(e, g);
          return (
            '<article class="entry"><small>' +
            clock +
            " · " +
            reach +
            " · " +
            weather +
            "</small><h2>" +
            name +
            " · " +
            cm +
            " cm</h2>" +
            rig +
            " · " +
            method +
            " · " +
            bait +
            " · " +
            range +
            " m<br>" +
            duration +
            " s fight · " +
            peak +
            " N peak load " +
            (stable && !g.practice
              ? btn("Use this tackle", () => {
                  equip(g, e.setup);
                  save();
                  show("Tackle", "Tackle restored from the catch log.");
                })
              : "") +
            "</article>"
          );
        })
        .join("");
  }
  if (tab === "Records") {
    content =
      "<h1>Field records</h1>" +
      tabBtn("Logbook") +
      tabBtn("Outfitter") +
      species
        .map(([name, , guide], k) => {
          const list = g.fish.filter((f) => f.kind === k && g.records[f.id]);
          return (
            "<p><b>" +
            name +
            "</b> · " +
            guide +
            "<br>" +
            list.reduce((a, f) => a + g.records[f.id], 0) +
            " releases" +
            (list.length
              ? " · best " +
                Math.round(Math.max(...list.map((f) => f.length)) * 100) +
                " cm"
              : "") +
            "</p>"
          );
        })
        .join("") +
      Object.entries(s.photos)
        .map(
          ([id, url]) =>
            '<figure style="display:inline-block;width:45%;margin:2%">' +
            (url
              ? '<img style="width:100%" src="' + url + '">'
              : "Image unavailable") +
            "<br>" +
            places[Number(id[0])] +
            " · " +
            (id === "5-6"
              ? "Pale crescent"
              : id === "2-6"
                ? "Plain flank"
                : species[g.fish.find((f) => f.id === id)!.kind][0]) +
            "</figure>",
        )
        .join("");
  }
  if (tab === "Tackle" && g.practice) {
    content =
      "<h1>Accuracy course</h1>Use the overhead cast. Aim at the gold ring and release at the target distance.<p>" +
      btn("End practice", () => travel(0, false)) +
      "</p>";
  } else if (tab === "Tackle") {
    content =
      "<h1>Tackle</h1>" +
      tabBtn("Techniques") +
      tabBtn("Outfitter") +
      tabBtn("Logbook") +
      '<p class="brief">' +
      g.limit +
      " N line · " +
      g.capacity +
      " m spool · " +
      g.abrasionLimit +
      " s abrasion limit<br>" +
      baits[g.bait] +
      " · " +
      (g.method === 0
        ? "25 cm float"
        : g.method === 1
          ? "Weighted to the bed"
          : "Surface retrieve") +
      "</p>" +
      (stable
        ? "Use the wheel to adjust drag."
        : "Retrieve the line before changing rigs.");
    for (const [k, labels] of Object.entries({
      rig: ["Light · 24 N", "Medium · 46 N", "Heavy · 92 N"],
      method: ["Float", "Bottom", "Active lure"],
      style: [
        "Assisted · " + g.castRange + " m",
        "Pitch · 4–10 m",
        "Overhead · 5–" + (30 - g.rig * 2) + " m",
      ],
      bait: baits,
    })) {
      let key = k as "rig" | "method" | "style" | "bait";
      content +=
        "<h2>" +
        k.toUpperCase() +
        "</h2>" +
        labels
          .map((l, j) =>
            btn(
              l,
              () => {
                if (stable) {
                  g[key] = j;
                  if (key === "method") g.tour.technique = j;
                  if (key === "rig") g.drag = [15, 23, 69][j];
                  save();
                  show(tab);
                }
              },
              g[key] === j,
            ),
          )
          .join("");
    }
    if (stable) {
      content +=
        "<p>" +
        [
          "General purpose. Works for the original case.",
          "Best for tambaqui beneath the trees.",
          "Piranhas near the surface or redtails with a bottom rig.",
          "Drift a float for silver arowana.",
          "Try a lure for bass or a heavy float at the lake.",
        ][g.bait] +
        "</p>";
      if (g.style === 0)
        content +=
          "<h2>Cast distance</h2>" +
          [6, 9, 11, 13, 16, 19, 23, 26]
            .map((d) =>
              btn(
                d + " m",
                () => {
                  g.castRange = d;
                  save();
                  show(tab);
                },
                g.castRange === d,
              ),
            )
            .join("");
      content +=
        "<p>" +
        btn("Save favourite", () => {
          s.favourite = outfit(g);
          save();
          show(tab, "Favourite saved with current drag and distance.");
        }) +
        (s.favourite.length
          ? btn("Equip favourite", () => {
              equip(g, s.favourite);
              save();
              show(tab, "Favourite equipped.");
            })
          : "") +
        btn("Starter setup", () => {
          equip(g, [1, 0, 0, 0, 11, 23]);
          g.tracked = -1;
          save();
          show(tab);
        }) +
        "</p>";
    }
  }
  if (tab === "Touch") {
    content =
      "<h1>Touch controls</h1><p>Drag the Move stick to walk or steer. Swipe the river to look around. Hold Cast and release to throw. Use Strike when the float dives, then pulse Reel. Keep the marker in teal. Swipe towards the fish if it cuts sideways.</p>" +
      btn("Observe / photo", () => {
        closeBook();
        key("f");
      }) +
      btn("Underwater camera", () => {
        closeBook();
        key("u");
      }) +
      (aboard
        ? btn(motor ? "Motor off" : "Motor on", () => {
            key("m");
            show(tab);
          }) +
          btn(anchor ? "Release anchor" : "Anchor", () => {
            key("b");
            show(tab);
          }) +
          btn("Boat camera", () => {
            closeBook();
            key("c");
          })
        : "") +
      "<h2>Drag</h2>" +
      btn("−", () => {
        g.drag = clamp(g.drag - 3, 1, 130);
        show(tab);
      }) +
      " " +
      g.drag +
      " N " +
      btn("+", () => {
        g.drag = clamp(g.drag + 3, 1, 130);
        show(tab);
      }) +
      "<h2>Look sensitivity</h2>" +
      [0.65, 1, 1.5]
        .map((v, i) =>
          btn(
            ["Low", "Normal", "High"][i],
            () => {
              touchSensitivity = v;
              show(tab);
            },
            touchSensitivity === v,
          ),
        )
        .join("") +
      "<p>" +
      btn("Retrieve line", () => {
        g.reset("Line in");
        closeBook();
      }) +
      btn("Map", () => show("Map")) +
      btn("Settings", () => show("Menu")) +
      "</p>";
  }
  if (tab === "Menu") {
    content =
      "<h1>Settings</h1><details><summary>Controls &amp; fishing tips</summary><p>Hold left mouse to cast. Release, then wait for a firm take. Right-click to strike. Reel in short bursts and keep tension in teal. Ease off during a run. Press E to call for the net to measure and release.</p><p>WASD move · L lock pointer · E board · M motor · B anchor · C chase · U underwater · F camera · Esc back</p></details>";
    if (stable)
      content +=
        btn(g.practice ? "End practice" : "Accuracy course", () =>
          g.practice ? travel(0, false) : course,
        ) +
        " Best " +
        s.high +
        "/500<p></p>";
    content += btn(
      "Mouse aim",
      () => {
        mouseAim = !mouseAim;
        show(tab);
      },
      mouseAim,
    );
    content += btn(
      "Manual measurement",
      () => {
        s.manual = !s.manual;
        if (g.phase === "land" && !s.manual)
          measure = Math.round(g.target!.length * 100);
        save();
        show(tab);
      },
      s.manual,
    );
    for (const k of ["auto", "fast"] as const)
      content += btn(
        k === "auto" ? "Auto strike" : "Short fights",
        () => {
          if (g.phase !== "ready")
            return show(tab, "Finish the cast before changing assists.");
          g[k] = !g[k];
          save();
          show(tab);
        },
        g[k],
      );
    content +=
      btn(
        "Free fishing",
        () => {
          freeMode = s.free = !freeMode;
          save();
          closeBook();
        },
        freeMode,
      ) +
      btn(
        "Rain",
        () => {
          s.weatherAuto = false;
          raining = !raining;
          save();
          show(tab);
        },
        raining,
      ) +
      btn(
        "Changing weather",
        () => {
          s.weatherAuto = !s.weatherAuto;
          save();
          show(tab);
        },
        s.weatherAuto,
      );
    if (!matchMedia("(pointer: coarse)").matches)
      content += btn(
        "Touch controls",
        () => {
          touch?.toggle();
          show(tab);
        },
        !!touch?.enabled,
      );
    content +=
      "<p>" +
      ["Low", "Medium", "High", "Ultra"]
        .map((l, j) =>
          btn(
            l,
            () => {
              scale = [0.55, 0.75, 1, 1.25][j];
              scene.resize(scale);
              save();
              show(tab);
            },
            scale === [0.55, 0.75, 1, 1.25][j],
          ),
        )
        .join("") +
      " · " +
      scene.backend +
      "</p>";
    if (stable && !g.practice)
      content +=
        ["Rest to dawn", "Rest to noon", "Rest to dusk", "Rest to night"]
          .map((label, k) =>
            btn(label, () => {
              g.minute = s.minute = [330, 720, 1080, 1305][k] - g.t / 12;
              s.times = [-100, -100];
              g.fish.forEach((f) => (f.cool = f.alert = 0));
              save();
              closeBook();
            }),
          )
          .join("") +
        btn("Recover at landing", () => travel(0, false)) +
        tabBtn("Saves");
  }
  if (tab === "Saves") {
    content = "<h1>Survey saves</h1>";
    for (let j = 1; j <= 3; j++)
      content +=
        "<p>" +
        btn("Save " + j, () => {
          save("slot" + j);
          show(tab, "Slot " + j + " requested");
        }) +
        btn("Load " + j, () => {
          try {
            restore(localStorage.getItem("slot" + j)!);
            save();
            closeBook();
          } catch {
            show(tab, "Empty or invalid slot");
          }
        }) +
        "</p>";
    content +=
      btn("Export JSON", () => {
        let a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([encode(g, s, aboard, scale, raining)], {
            type: "application/json",
          }),
        );
        a.download = "Soundings.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }) + '<label>Import <input type=file accept=".json"></label>';
  }
  const core = room
    ? ["HQ", "Atlas", "Studio", "Menu"]
    : g.expedition.active
      ? ["Case", "Tackle", "Menu"]
      : g.tour.region
        ? ["Inquiry", "Itinerary", "Tackle", "Menu"]
        : ["Case", "Map", "Tackle", "Records"];
  const extra =
    room || g.expedition.active
      ? []
      : g.tour.region
        ? ["Atlas", "HQ", "Studio"]
        : ["Fieldwork", "Atlas", "HQ", "Studio", "Menu"];
  dialog.innerHTML =
    journalHeader(g.local.name + "  /  " + time(), core.map(tabBtn).join("")) +
    (msg ? "<blockquote>" + msg + "</blockquote>" : "") +
    content +
    (extra.length
      ? '<nav class="other">' + extra.map(tabBtn).join("") + "</nav>"
      : "");
  if (tab === "Cinema") play(g.tour, screening, dialog);
  dialog.scrollTop = previousTop;
  dialog
    .querySelectorAll("button")
    .forEach((b) => (b.onclick = buttons[Number(b.dataset.id)]));
  const name = dialog.querySelector<HTMLInputElement>("#series");
  if (name) name.value = g.tour.series;
  const input = dialog.querySelector<HTMLInputElement>("input[type=file]");
  if (input)
    input.onchange = async () => {
      try {
        const file = input.files![0];
        if (file.size > 4500000) throw Error();
        restore(await file.text());
        save();
        closeBook();
      } catch {
        show(tab, "Invalid save. Current progress retained.");
      }
    };
}
function key(k: string) {
  if (netting()) return;
  if (dialog.open) {
    if (document.activeElement?.id === "series" && k !== "escape") return;
    if (k === "escape" || k === "tab" || k === "q") closeBook();
    return;
  }
  if (room) {
    if (k === "e") interact();
    if (k === "escape" || k === "h") backRiver();
    if (k === "tab" || k === "q") show("HQ");
    return;
  }
  if (g.expedition.active && k === " ") {
    g.strike();
    return;
  }
  if (g.expedition.village && ["v", "u", "f", "y", "r", "q"].includes(k)) {
    fieldbook();
    return;
  }
  if (k === "y" && !g.tour.region) show("Signals");
  if (k === "x") show("Atlas");
  if (k === "h") show("HQ");
  if (k === "i") show("Inquiry");
  if (k === "r") takeScene();
  if (k === "v" && g.pursuit) inspectSite();
  if (
    g.phase === "land" &&
    s.manual &&
    ["arrowleft", "arrowright"].includes(k)
  ) {
    align(k === "arrowright" ? 1 : -1);
    return;
  }
  if (k === "escape") {
    if (photo || view) {
      photo = false;
      view = "";
    } else if (g.phase === "land") {
      measure = Math.round(g.target!.length * 100);
      interact();
    } else if (g.phase !== "ready") g.reset("Line in");
    else show("Menu");
    return;
  }
  if (k === "tab") show("Case");
  if (k === "j") show("Fieldwork");
  if (k === "q") show("Tackle");
  if (k === "e") interact();
  if (k === "f3") debug = !debug;
  if (k === "u" && g.phase !== "land") {
    view = view ? "" : "below";
    photo = false;
  }
  if (k === "l") document.querySelector("canvas")?.requestPointerLock();
  if (k === "f" && g.phase === "ready" && !g.practice) {
    photo = !photo;
    view = "";
    pitch = -0.13;
  }
  if (aboard) {
    if (k === "b") {
      anchor = !anchor;
      speed = 0;
    }
    if (k === "m") motor = !motor;
    if (k === "c" && !photo && g.phase !== "land") view = view ? "" : "chase";
  }
}
function tick() {
  const axis = (a: string, b: string) =>
    Number(held.has(a) || stick.has(a)) - Number(held.has(b) || stick.has(b));
  const turn = clamp(axis("d", "a") + (touch?.movement.x || 0), -1, 1),
    move = clamp(axis("w", "s") + (touch?.movement.y || 0), -1, 1);
  if (room) {
    ry += (axis("arrowright", "arrowleft") + turn) * 0.036;
    rx = clamp(rx + Math.sin(ry) * move * 0.064, -3.05, 3.05);
    rz = clamp(rz - Math.cos(ry) * move * 0.064, -9.5, 5.9);
    return;
  }
  const ex = g.expedition;
  if (ex.village) {
    const wet = swim(g.x, g.z);
    const rate = wet ? 0.029 : 0.062;
    g.yaw += axis("arrowright", "arrowleft") * 0.036;
    const x = g.x + rate * (Math.sin(g.yaw) * move + Math.cos(g.yaw) * turn);
    const z = g.z + rate * (-Math.cos(g.yaw) * move + Math.sin(g.yaw) * turn);
    if (canWalk(x, g.z)) g.x = x;
    if (canWalk(g.x, z)) g.z = z;
    g.velocity = Math.hypot(move, turn);
    g.t += 1 / 60;
    if (Math.floor(g.t * 60) % 900 === 0) save();
    if (Math.floor(g.t * 60) % 32 === 0) {
      ambience(0, raining, wet);
      if (g.velocity) tone(wet ? 102 : 67, 0.065);
    }
    return;
  }
  if (ex.active && aboard && motor && g.tour.vessel !== 1) {
    ex.fuel = Math.max(0, ex.fuel - Math.abs(speed) / 18000);
    if (!ex.fuel) {
      motor = false;
      g.say("Fuel exhausted · paddling");
    }
  }
  const sideStep = aboard && anchor && g.phase === "fight";
  g.yaw +=
    (axis("arrowright", "arrowleft") + (aboard && !sideStep ? turn : 0)) *
    0.023;
  pitch = clamp(pitch + axis("arrowup", "arrowdown") * 0.016, -1.35, 1);
  if (aboard && move) anchor = false;
  speed +=
    ((aboard
      ? move *
        (motor ? [13, 4, 19][g.tour.vessel] : [2.8, 3.8, 3.3][g.tour.vessel])
      : move * 3) -
      speed) *
    (aboard ? 0.028 : 0.4);
  if (anchor && aboard) speed = 0;
  let x =
    g.x +
    (Math.sin(g.yaw) * speed + (aboard ? 0 : Math.cos(g.yaw) * turn * 3)) / 60;
  let z =
    g.z +
    (-Math.cos(g.yaw) * speed +
      (aboard
        ? anchor
          ? 0
          : water(g, g.t).flow
        : Math.sin(g.yaw) * turn * 3)) /
      60;
  if (sideStep) {
    x += 0.045 * Math.cos(g.yaw) * turn;
    z += 0.045 * Math.sin(g.yaw) * turn;
  }
  if (g.phase !== "land") {
    if (aboard) {
      z = clamp(z, -985, 12);
      x = clamp(x, river(z) - width(z) + 2, river(z) + width(z) - 2);
      if (
        boatBlocked({ x, z }) ||
        (obstruction(g, { x, z }) && !obstruction(g, g))
      ) {
        x = g.x;
        z = g.z;
        speed = 0;
      }
    } else {
      const p = posts[near()];
      const shore = p.x - width(p.z) + 2;
      if (g.practice) {
        x = p.x;
        z = p.z;
      } else if (
        x < p.x - 1.6 &&
        (g.x < p.x - 1.6 || Math.abs(g.z - p.z - 2) < 0.72)
      ) {
        x = Math.max(shore - 0.5, x);
        z = clamp(z, p.z + 1.32, p.z + 2.68);
      } else {
        x = clamp(x, p.x - 1.6, p.x + 1.6);
        z = clamp(z, p.z - 1, p.z + (near() ? 3 : 10));
      }
    }
    g.x = x;
    g.z = z;
  }
  g.velocity = speed;
  g.noise = aboard && motor && !anchor && g.tour.vessel !== 1;
  g.free = held.has("shift") || stick.has("shift") || !!touch?.free;
  if (Math.round(g.t * 60) % 12 === 0)
    ambience(
      g.noise ? speed : 0,
      raining || (g.pursuit && g.event === 1),
      view === "below",
      ["rapids", "gorge", "alpine"].includes(g.local.biome)
        ? Math.max(
            0,
            1 - Math.abs(g.z + 25 - 160 * Math.round((g.z + 25) / 160)) / 58,
          )
        : 0,
    );
  if (s.weatherAuto)
    raining = Math.sin(g.t * 0.026 + 1.9) + 0.6 * Math.cos(g.t * 0.057) > 0;
  if (g.pursuit && g.event === 1) {
    if (Math.round(g.t * 60) % 420 === 8) tone(63, 1.6);
  }
  const oldLine = g.line;
  const losses = g.tour.current.escapes;
  g.step();
  if (losses !== g.tour.current.escapes) save();
  if (
    g.phase === "fight" &&
    !g.fast &&
    g.duel.risk > 0 &&
    Math.floor(g.t * 60) % 14 === 0
  )
    tone(g.duel.tension > 0.5 ? 930 : 138, 0.12);
  riverSound(
    g.hour < 6 || g.hour >= 18,
    raining || (g.pursuit && g.event === 1),
    view === "below",
    g.phase === "fight" && g.age > 0 ? (g.line - oldLine) * 60 : 0,
    g.phase === "ready" && g.tour.listening && !g.practice
      ? bearing(g)
      : undefined,
  );
  if (g.practice && g.attempts >= 5) {
    s.high = Math.max(g.score, s.high);
    g.practice = false;
    g.style = 0;
    save();
    show(
      "Menu",
      "Course complete • " +
        g.score +
        "/500 · best " +
        s.high +
        " · choose Accuracy course to retry",
    );
  }
  if (!g.tour.region) s.tick(g);
  if (!g.tour.region && photo && g.phase === "ready" && !view) {
    const f = visibleFish();
    if (f?.kind === 5 && dist(g, posts[Number(f.id[0])]) < 24) {
      const was = s.pair;
      s.observe(g, f.id === "2-6" ? 0 : 1);
      if (!was && s.pair) {
        tone(900);
        save();
      }
    }
  }
  if (
    g.phase === "fight" &&
    g.target &&
    dist(g, g.target) < 4 &&
    !axis("arrowright", "arrowleft")
  ) {
    const diff = Math.atan2(g.target.x - g.x, g.z - g.target.z) - g.yaw;
    g.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * 0.05;
  }
  if (
    g.phase === "ready" &&
    !g.tour.region &&
    g.fish.some((f) => f.kind === 5 && dist(g, f) < 24 && f.depth < 0.08) &&
    Math.floor(g.t * 60) % 240 === 0
  ) {
    tone(117, 0.62);
    g.say("A hollow breath • look for the flank");
  }
  while (g.events.length) {
    const event = g.events.shift();
    if (event === "take") tone(680);
    if (event === "wait") tone(173);
    if (
      event === "ready" &&
      g.note.includes("•") &&
      /parted|slipped|cut on|Missed take/.test(g.note)
    )
      tone(88, 0.55);
    if (event === "fight") {
      tone(440);
      if (g.target === g.trophy) {
        nextShot = g.t;
        delete g.tour.current.frames[5];
      }
    }
  }
  if (g.reel && Math.floor(g.t * 60) % 10 === 0) tone(310 + g.force * 4, 0.055);
  if (Math.floor(g.t * 60) % 513 === 0) tone(1970, 0.32, -0.55);
  if (Math.floor(g.t * 60) % 900 === 0 && g.phase === "ready") save();
}
async function start() {
  const fresh = g;
  for (const k of ["soundings", "previous", "disk"])
    try {
      const raw =
        k === "disk" ? await desktop?.restore() : localStorage.getItem(k);
      if (raw) {
        restore(raw);
        if (k !== "soundings") g.say("Recovered backup");
        break;
      }
    } catch {}
  if (
    !g.expedition.active &&
    !g.tour.visits &&
    !g.tour.count &&
    !g.tour.recovered &&
    !g.tour.listening
  )
    g.tour.seed = crypto.getRandomValues(new Uint32Array(1))[0];
  if (g === fresh)
    g.fish.forEach((f, i) => {
      if (f.kind !== 5 && i !== 0) g.vary(f, g.tour.seed + i * 479);
    });
  scene = await setup(g);
  scene.resize(scale);
  document.body.dataset.backend = scene.backend;
  onresize = () => scene.resize(scale);
  oncontextmenu = (e) => e.preventDefault();
  dialog.oncancel = (e) => {
    e.preventDefault();
    closeBook();
  };
  onkeydown = (e) => {
    audio();
    let k = e.key.toLowerCase();
    if (
      ["tab", "f3", "escape"].includes(k) &&
      document.activeElement?.id !== "series"
    )
      e.preventDefault();
    if (!e.repeat || (g.phase === "land" && k.startsWith("arrow"))) key(k);
    if (!dialog.open) held.add(k);
  };
  onkeyup = (e) => held.delete(e.key.toLowerCase());
  onmousemove = (e) => {
    if (
      (
        e as MouseEvent & {
          sourceCapabilities?: { firesTouchEvents?: boolean };
        }
      ).sourceCapabilities?.firesTouchEvents
    )
      return;
    if (dialog.open || g.phase === "land") {
      previousMouse = false;
      return;
    }
    const locked = !!document.pointerLockElement || !!(e.buttons & 4);
    if (!previousMouse && !locked) {
      previousMouse = true;
      return;
    }
    if (locked || (mouseAim && e.target instanceof HTMLCanvasElement)) {
      if (room) {
        ry += e.movementX * 0.003;
        return;
      }
      g.swayX = clamp(g.swayX + e.movementX * 0.0018, -0.18, 0.18);
      g.swayY = clamp(g.swayY - e.movementY * 0.0014, -0.12, 0.12);
      g.yaw += e.movementX * 0.003;
      pitch = clamp(pitch - e.movementY * 0.003, -1.35, 1);
    }
  };
  onmousedown = (e) => {
    if (
      dialog.open ||
      !(e.target instanceof HTMLCanvasElement) ||
      (
        e as MouseEvent & {
          sourceCapabilities?: { firesTouchEvents?: boolean };
        }
      ).sourceCapabilities?.firesTouchEvents
    )
      return;
    audio();
    if (room || g.expedition.village) {
      interact();
      return;
    }
    if (e.button === 0) {
      if (photo) capture();
      else {
        if (g.phase === "ready") save();
        g.press();
      }
    }
    if (e.button === 2) {
      g.lift = true;
      g.strike();
    }
  };
  onmouseup = (e) => {
    if (
      (
        e as MouseEvent & {
          sourceCapabilities?: { firesTouchEvents?: boolean };
        }
      ).sourceCapabilities?.firesTouchEvents
    )
      return;
    if (e.button === 0) g.up();
    if (e.button === 2) g.lift = false;
  };
  onwheel = (e) => {
    if (!dialog.open && g.phase === "land" && s.manual) {
      align(-Math.sign(e.deltaY));
      return;
    }
    if (!dialog.open) g.drag = clamp(g.drag - Math.sign(e.deltaY) * 3, 1, 130);
  };
  onblur = () => {
    clear();
    if (!dialog.open) show("Menu");
    mute(true);
  };
  onpagehide = () => save();
  let last = performance.now(),
    acc = 0;
  function loop(now: number) {
    controller();
    touch?.update(g, aboard, photo);
    let delta = Math.min(0.2, (now - last) / 1000);
    last = now;
    if (!dialog.open && !document.hidden) {
      acc += delta;
      while (acc >= 1 / 60) {
        tick();
        acc -= 1 / 60;
      }
      if (room) {
        scene.interior(rx, rz, ry);
        el("hint").innerHTML =
          "<small>FIELD STATION</small>" +
          stations[nearestCounter()] +
          " · " +
          (touch?.enabled ? "Tap Interact" : "E to visit");
        el("place").textContent = "Headquarters";
        el("weather").textContent = g.tour.funding + " GRANTS";
        el("bar").textContent =
          "W / S   Walk     •     A / D   Turn     •     Tab   Facilities     •     Esc   Return";
        el("ruler").hidden = el("lens").hidden = true;
        document.body.dataset.phase = "hq";
        requestAnimationFrame(loop);
        return;
      }
      scene.draw(
        pitch,
        aboard,
        view,
        photo,
        raining || (g.pursuit && g.event === 1),
      );
      if (g.t >= nextShot && g.phase === "fight" && g.target === g.trophy) {
        frame(5, true);
        nextShot = g.t + 0.64;
      } else if (after > g.t && g.phase === "ready" && g.t >= nextShot) {
        frame(7, true);
        nextShot = g.t + 0.21;
      }
      const label = {
        ready: photo
          ? g.tour.region
            ? "Click to film"
            : "Click to record a surfacing fish"
          : aboard && !anchor
            ? "B  ·  Hold position"
            : "Hold left mouse to cast",
        load: "Release to cast  ·  " + g.preview.toFixed(1) + " m",
        flight: "",
        wait: g.age > 14 ? "Reel slowly or try a new spot" : "Watch the float",
        inspect: "A touch… wait for the dive",
        take: "Strike now!  ·  Right click",
        fight: g.canLand
          ? "E  ·  Bring alongside · Call for net"
          : g.snag
            ? "Root contact  ·  Move sideways"
            : g.force > g.limit
              ? "Overload  ·  Hold Shift"
              : g.slack
                ? "Slack  ·  Reel in"
                : "Hold left mouse to reel",
        land: "E  ·  Record & release",
      }[g.phase];
      const touchLabel = {
        ready: photo
          ? g.tour.region
            ? "Tap Photo to film"
            : "Tap Photo to record a flank"
          : "Hold Cast, then release",
        load: "Release to cast · " + g.preview.toFixed(1) + " m",
        flight: "",
        wait: "Watch the float · hold Reel to retrieve",
        inspect: "A touch… wait for the dive",
        take: "Tap Strike now",
        fight: g.canLand
          ? "Tap Alongside · Net fish"
          : "Hold Reel · give line when needed",
        land: "Tap Release to record",
      }[g.phase];
      let subtitle = freeMode
        ? "FREE FISHING"
        : "TWO BREATHS &nbsp; / &nbsp; AMAZON BASIN";
      if (
        !freeMode &&
        !s.lesson &&
        !g.practice &&
        g.phase === "ready" &&
        g.t < 12 &&
        !photo
      )
        subtitle = "Two Breaths • Open the notebook for a casting lesson";
      if (g.t < g.until) subtitle = g.note;
      if (g.phase === "fight")
        subtitle =
          (g.snag
            ? "ABRASION " +
              Math.round((g.wear / g.abrasionLimit) * 100) +
              "% • "
            : g.running
              ? "RUN • "
              : "RETRIEVE • ") +
          "LOAD " +
          Math.round(g.force) +
          " / " +
          g.limit +
          " N &nbsp; • &nbsp; " +
          g.line.toFixed(1) +
          " M &nbsp; • &nbsp; ENERGY " +
          Math.ceil(g.energy * 100) +
          "%";
      if (g.phase === "land")
        subtitle =
          g.identify(g.target!) +
          " • " +
          Math.round(g.target!.length * 100) +
          " ± 2 cm";
      el("lens").hidden = !photo;
      if (photo) {
        const f = visibleFish();
        el("lens").firstElementChild!.textContent =
          (f ? "IN FRAME" : "WATCHING") +
          (s.pair
            ? "   /   MATCH LOGGED"
            : s.camera < 0
              ? ""
              : g.t - s.times[s.camera] < 0.3
                ? "   /   TRAIL • BREATH"
                : "   /   TRAIL ACTIVE");
      }
      if (g.phase === "land" && !secured && g.age >= 1.2) {
        secured = true;
        celebrate();
      }
      el("landing").hidden = g.phase !== "land" || netting();
      el("ruler").hidden = g.phase !== "land" || netting();
      if (g.phase === "land") {
        const [left, right] = scene.reference();
        const ruler = el("ruler");
        ruler.style.backgroundSize =
          ((right - left) * 0.1) / g.target!.length + "vw 100%";
        ruler.style.left = left + "%";
        ruler.style.width =
          ((right - left) * measure) / (100 * g.target!.length) + "%";
        ruler.innerHTML = "<span>" + measure + " cm</span>";
        if (s.manual)
          subtitle = g.until > g.t ? g.note : "Align tail to nose • ± 2 cm";
      }
      if (g.practice && g.until <= g.t)
        subtitle =
          "CAST " +
          (g.attempts + 1) +
          "/5 • TARGET " +
          g.goal +
          " M • " +
          g.score +
          " PTS";
      if (s.lesson && g.phase !== "land" && g.t >= g.until)
        subtitle = {
          ready: "01 • Release a short cast straight ahead",
          load: "01 • Let go to cast",
          flight: "02 • Look for the float",
          wait: "02 • Wait for the dive",
          inspect: "02 • Keep still until it dives",
          take: "03 • Set the hook now",
          fight: "04 • Pulse the reel to stay in teal",
        }[g.phase];
      if (
        g.tracked >= 0 &&
        !g.practice &&
        !photo &&
        g.phase === "ready" &&
        g.t >= g.until
      )
        subtitle = objective(g);
      if (g.phase === "wait" && g.method === 1)
        subtitle =
          "Bottom rig • " + g.hook.depth.toFixed(1) + " m • " + baits[g.bait];
      if (g.phase === "wait" && g.age > 12)
        subtitle = g.noise
          ? "Motor running • anchor to let fish approach"
          : g.age > 24
            ? "Retrieve and cast upstream from a survey post"
            : "No take • try changing depth or retrieving slowly";
      if (g.pursuit && g.phase === "ready" && g.t >= g.until && !g.practice)
        subtitle = g.local.title + " • " + skies[g.event];
      if (
        g.phase === "ready" &&
        !g.practice &&
        g.tour.listening &&
        g.t >= g.until
      ) {
        const ping = bearing(g);
        if (ping) subtitle = tags[ping.f.kind][0] + " · " + ping.text;
      }
      if (g.phase === "land" && !s.manual)
        subtitle = g.counters ? g.counters + " clean lifts" : "";
      if (g.phase === "fight" && g.tactic)
        subtitle =
          g.tactic +
          " · " +
          Math.round(g.force) +
          " N · " +
          g.line.toFixed(1) +
          " m";
      if (
        g.phase === "fight" &&
        !g.snag &&
        !g.slack &&
        g.force <= g.limit &&
        !g.canLand &&
        g.counterHint
      )
        subtitle =
          g.counterHint + " · " + Math.ceil(g.energy * 100) + "% energy";
      if (
        g.phase === "fight" &&
        g.loadPenalty &&
        !g.snag &&
        !g.slack &&
        g.force <= g.limit &&
        !g.counterHint
      )
        subtitle =
          "Fish running · pause reeling to tire it faster · " +
          Math.ceil(g.energy * 100) +
          "%";
      if (
        g.phase === "ready" &&
        g.t >= g.until &&
        !g.pursuit &&
        !g.practice &&
        !photo &&
        g.tracked < 0 &&
        g.t < 30
      )
        subtitle = touch?.enabled
          ? "Notebook · Village expedition"
          : "Tab · Start a village expedition";
      const contest = g.phase === "fight" && !g.fast && !g.canLand;
      if (contest)
        subtitle =
          (g.counterHint && !g.duel.burst && g.duel.tension < 0.7
            ? g.counterHint
            : "Energy " + Math.ceil(g.energy * 100) + "%") +
          "  ·  " +
          g.line.toFixed(1) +
          " m  ·  " +
          Math.round(g.force) +
          " N";
      if (
        g.hunting &&
        ["ready", "wait", "load"].includes(g.phase) &&
        (g.phase !== "ready" || g.t >= g.until)
      )
        subtitle = g.scent;
      const tigerFight = contest && g.hunting && g.trophyMode;
      const turnNow = tigerFight && g.offAngle > 0.12;
      if (tigerFight)
        subtitle =
          "Stamina " +
          Math.ceil(g.energy * 100) +
          "%  ·  Lifts " +
          Math.min(g.counters, 2) +
          "/2  ·  " +
          g.line.toFixed(1) +
          " m";
      const pump =
        contest &&
        g.counterHint.startsWith("Lift now") &&
        g.duel.tension > 0.24 &&
        g.duel.tension < 0.72;
      let prompt = turnNow
        ? g.bearingError > 0
          ? "Turn right →"
          : "← Turn left"
        : pump
          ? touch?.enabled
            ? "Tap Lift now"
            : "Right-click · lift now"
          : contest && !g.snag && !g.slack && g.force <= g.limit
            ? g.duel.warning || "Keep tension in teal"
            : g.hunting && g.phase === "wait"
              ? "Watch the feeding lane"
              : g.phase === "inspect" && g.method !== 0
                ? "A tap… wait for the pull"
                : g.phase === "wait" && g.method !== 0
                  ? g.method === 1
                    ? "Watch for a pull"
                    : "Pause or reel in short bursts"
                  : g.phase === "land" && s.manual
                    ? touch?.enabled
                      ? "Swipe to measure · Release"
                      : "← → or wheel to measure · E to release"
                    : touch?.enabled
                      ? touchLabel
                      : label;
      const field = g.expedition;
      if (field.village) {
        const i = closest(g);
        subtitle = g.t < g.until ? g.note : "";
        prompt =
          i >= 0
            ? "E · " + placesOfInterest[i][0]
            : swim(g.x, g.z)
              ? "Swimming · return to the jetty"
              : g.z >= 12
                ? "E · Choose fishing grounds"
                : field.current(g).closed
                  ? "Case closed · Tab for expeditions"
                  : field.current(g).tag
                    ? "Return to the field lab"
                    : !(field.current(g).bits & 1)
                      ? "Find the survivor at the clinic"
                      : !(field.current(g).bits & 2)
                        ? "Inspect the net across the street"
                        : field.ready(g) && g.hunting && !field.wire
                          ? "Buy wire at the bait market"
                          : "Open the incident file";
      } else if (field.active) {
        if (g.phase === "fight" && (field.stamina < 0.42 || field.heat > 0.5))
          subtitle +=
            " · grip " +
            Math.round(field.stamina * 100) +
            "% · heat " +
            Math.round(field.heat * 100) +
            "%";
        if (
          g.phase === "ready" &&
          g.hunting &&
          g.t >= g.until &&
          !field.packed(g)
        )
          subtitle = !field.ready(g)
            ? "Tab · Return to the village to investigate"
            : !field.wire
              ? "Bait market · Fit a wire leader"
              : "Tab · Pack the recommended outfit";
        if (g.phase === "wait" && !field.packed(g) && g.hunting)
          prompt = "Fishing for local species";
        if (g.phase === "ready" && !g.hunting && g.t >= g.until) subtitle = "";
        if (g.phase === "load")
          subtitle +=
            " · drift " +
            (field.wind > 0 ? "→" : "←") +
            " " +
            Math.round(Math.abs(field.wind) * 100);
        if (g.phase === "land") {
          prompt = field.measured
            ? "E · Tag and release"
            : s.manual
              ? "Align ruler · E to photograph"
              : "E · Measure and photograph";
          subtitle =
            "Estimated " +
            (
              g.target!.length ** 3 *
              [13, 12, 17, 8, 11, 9, 12, 14, 17, 10][g.tour.region]
            ).toFixed(1) +
            " kg · " +
            Math.round(g.fightTime) +
            " s";
        }
      }
      if (field.village && closest(g) < 0 && g.t < g.until)
        prompt = touch?.enabled ? "Walk towards the clinic" : "WASD to walk";
      if (touch?.enabled && field.active && g.phase === "land")
        prompt = field.measured
          ? "Tap Release to tag"
          : s.manual
            ? "Swipe to align · Tap Measure"
            : "Tap Measure to photograph";
      if (netting()) {
        prompt = secured ? "Caught!" : "Netting…";
        subtitle = secured
          ? "Fish secured"
          : "Your companion is bringing it in";
      }
      el("hint").innerHTML =
        "<small>" +
        subtitle +
        "</small>" +
        prompt +
        (contest
          ? '<div class="pressure" role="meter" aria-label="Line tension" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
            Math.round(clamp(g.duel.tension, 0, 1) * 100) +
            '"><i style="left:' +
            clamp(g.duel.tension * 100, 0, 100) +
            '%"></i></div><div class="edges"><span>SLACK</span><span>HOLD</span><span>BREAK</span></div>'
          : g.phase === "fight"
            ? '<div id="loadbar"><i style="width:' +
              Math.min(100, (100 * g.force) / g.limit) +
              "%;background:" +
              (g.force > g.limit
                ? "#fa6945"
                : g.running
                  ? "#ffc466"
                  : "#a9ebc4") +
              '"></i></div>'
            : "");
      el("dot").hidden = g.phase === "land";
      el("place").textContent = g.local.sites[near()];
      document.querySelector("header small")!.textContent = field.village
        ? "Village"
        : g.local.name;
      el("weather").innerHTML =
        time() +
        " &nbsp; / &nbsp; " +
        (g.pursuit && g.event === 1
          ? "STORM"
          : raining
            ? "LIGHT RAIN"
            : "CLEAR") +
        (g.fast ? "<br>ASSISTED" : "") +
        (g.phase === "fight" || g.phase === "load"
          ? "<br>Drag " + g.drag + " N"
          : "") +
        (g.owned.includes(0) &&
        !photo &&
        !g.practice &&
        g.phase !== "land" &&
        (g.style === 0 || g.line || g.phase === "load")
          ? "<br>" + reading(g)
          : "") +
        (aboard
          ? "<br>" +
            (anchor ? "MOORED" : motor ? "MOTOR" : "PADDLE") +
            " · " +
            Math.round(-g.z) +
            " m"
          : "");
      if (field.village) {
        el("place").textContent = g.local.name;
        el("weather").textContent = time() + " · Day " + field.day;
      }
      el("bar").textContent =
        g.phase !== "ready" || photo
          ? ""
          : field.village
            ? "[Tab] Incident file     [E] Talk"
            : (field.active ? "[Tab] Incident file" : "[Tab] Notebook") +
              "     [Q] Tackle     " +
              (aboard ? "[M] Motor    [B] Anchor" : "[E] Board");
      const info = scene.renderer.info;
      el("debug").textContent = debug
        ? scene.backend +
          " " +
          Math.round(delta * 1000) +
          " ms · " +
          info.render.drawCalls +
          " calls · " +
          info.render.triangles +
          " triangles · " +
          g.fish.filter((f) => dist(f, g) < 50).length +
          " fish"
        : "";
      document.body.dataset.phase = netting() ? "netting" : g.phase;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
touch = createTouch({
  primary: () => {
    audio();
    if (room || g.expedition.village || g.canLand || g.phase === "land")
      interact();
    else if (photo) capture();
    else {
      if (g.phase === "ready") save();
      g.press();
    }
  },
  release: () => g.up(),
  strike: () => {
    audio();
    g.lift = true;
    g.strike();
  },
  cancel: () => {
    g.reel = false;
    if (g.phase === "load") g.reset("Cast cancelled");
  },
  lower: () => {
    g.lift = false;
  },
  interact,
  open: (tab) => {
    audio();
    show(tab);
  },
  look: (dx, dy) => {
    if (g.phase === "land" && s.manual) {
      align(Math.round(dx * 0.45));
      return;
    }
    if (room) {
      ry += dx * 0.007;
      return;
    }
    g.yaw += dx * 0.0065 * touchSensitivity;
    pitch = clamp(pitch - dy * 0.0065 * touchSensitivity, -1.35, 1);
  },
});
start().catch((e) => {
  console.error(e);
  el("hint").textContent =
    "Could not initialise. Enable WebGL 2 and reload. " + e;
});

// Standard gamepad edges share the keyboard and mouse action handlers.
let previous: boolean[] = [],
  stick = new Set<string>();
function controller() {
  const pad = navigator.getGamepads?.()[0];
  if (!pad) {
    if (previous.length) {
      previous = [];
      stick.clear();
      clear();
    }
    return;
  }
  const down = pad.buttons.map((b) => b.pressed),
    edge = (n: number) => down[n] && !previous[n];
  if (dialog.open) {
    const buttons = [...dialog.querySelectorAll("button")];
    const idx = buttons.findIndex((b) => b === document.activeElement);
    const step = edge(12) || edge(14) ? -1 : edge(13) || edge(15) ? 1 : 0;
    if (step) buttons[(idx + buttons.length + step) % buttons.length]?.focus();
    if (edge(0)) buttons[idx]?.click();
    if (edge(1) || edge(9)) closeBook();
  } else {
    const [x, y, rx, ry] = pad.axes;
    stick.clear();
    if (x < -0.3) stick.add("a");
    if (x > 0.3) stick.add("d");
    if (y < -0.3) stick.add("w");
    if (y > 0.3) stick.add("s");
    if (down[4]) stick.add("shift");
    if (!room && Math.abs(rx) > 0.15) g.yaw += rx * 0.036;
    if (Math.abs(ry) > 0.15) pitch = clamp(pitch - ry * 0.024, -1.35, 1);
    if (edge(7)) {
      audio();
      if (photo) capture();
      else if (!room) g.press();
    }
    if (previous[7] && !down[7]) g.up();
    if (edge(6)) {
      g.lift = true;
      g.strike();
    }
    if (previous[6] && !down[6]) g.lift = false;
    if (g.phase === "land" && s.manual && (edge(12) || edge(13)))
      align(edge(12) ? 1 : -1);
    else if (edge(12) || edge(13))
      g.drag = clamp(g.drag + (edge(12) ? 3 : -3), 1, 130);
    for (const [n, k] of [
      "e",
      "escape",
      "m",
      aboard ? "b" : "f",
      "",
      "",
      "",
      "",
      "tab",
      "escape",
      "u",
      "c",
      "",
      "",
      "q",
      "f",
    ].entries())
      if (k && edge(n)) key(k);
  }
  previous = down;
}
