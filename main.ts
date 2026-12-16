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
import { audio, tone, mute } from "./sound.ts";
import { roots } from "./sim.ts";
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
  let n = Math.floor(s.minute + g.t / 12) % 1440;
  return (
    String(Math.floor(n / 60)).padStart(2, "0") +
    ":" +
    String(n % 60).padStart(2, "0")
  );
};
function restore(raw: string) {
  const v = decode(raw);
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
  scene?.resize(scale);
}
function save(slot = "soundings") {
  if (g.phase !== "ready") return;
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
      localStorage.removeItem("previous");
      localStorage.setItem(slot, JSON.stringify(d));
      g.say("Storage full • saved evidence without images");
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
  c.width = 400;
  c.height = 225;
  scene.draw(pitch, aboard, view, true, raining);
  c.getContext("2d")!.drawImage(scene.renderer.domElement, 0, 0, 400, 225);
  return c.toDataURL("image/jpeg", 0.68);
}
function capture() {
  const f = g.fish
    .filter(
      (f) =>
        dist(g, f) < 24 &&
        f.depth < 0.17 &&
        Math.cos(g.yaw - Math.atan2(f.x - g.x, g.z - f.z)) > 0.95,
    )
    .sort((a, b) => b.length - a.length)[0];
  if (!f) {
    g.say("No clear flank • centre a surfacing fish");
    return;
  }
  if (f.kind === 5) s.observe(g, f.id === "2-6" ? 0 : 1);
  s.photos[f.id] = shot();
  tone(920);
  g.say(
    "Recorded • " +
      species[f.kind][0] +
      (f.kind === 5 ? (f.id === "5-6" ? " • crescent" : " • plain flank") : ""),
  );
  save();
}
function interact() {
  if (g.canLand) {
    g.set("land");
    view = "";
    return;
  }
  if (g.phase === "land") {
    const f = g.target!;
    s.photos[f.id] = shot();
    g.release();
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
function show(tab: string, message = "") {
  if (document.pointerLockElement) document.exitPointerLock();
  clear();
  page = tab;
  msg = message;
  buttons = [];
  if (!dialog.open) dialog.showModal();
  let content = "",
    i = near();
  const tabBtn = (n: string) => btn(n, () => show(n), tab === n);
  const stable = g.phase === "ready";
  if (tab === "Case") {
    content =
      "<h1>Two Breaths</h1>Is the lake fish also visiting the split fig? Compare flanks or synchronise the cameras and record overlapping breaths. Then land the marked fish on a heavy rig and return to Lia.<h2>Survey team</h2>" +
      crew
        .map((c, j) =>
          btn(c[0] + " · " + c[1], () => {
            person = j;
            show("Radio");
          }),
        )
        .join("") +
      "<h2>Attach evidence</h2>" +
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
        : "");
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
    if (person === 0 && stable)
      content +=
        btn("Synchronise ferry frames", () => {
          s.synced = true;
          s.talk[0] = true;
          save();
          show(tab, "Fig camera corrected by four minutes.");
        }) +
        btn("File report", () => {
          const done = s.report(g);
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
      "<h1>River log</h1>Orange posts mark the survey route. Select a stop for a lift with Bento. At each post face upstream and use the assisted cast.<p>" +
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
          "Camera deployed. Press F at the other post, then click during a breath.",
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
  if (tab === "Records") {
    content =
      "<h1>Field records</h1>" +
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
  if (tab === "Tackle") {
    content =
      "<h1>Loan tackle</h1>" +
      (stable
        ? "Free equipment · scroll to adjust drag. For arapaima select Heavy and keep the float rig."
        : "Retrieve the line before changing rigs.");
    for (const [k, labels] of Object.entries({
      rig: ["Light · 24 N", "Medium · 46 N", "Heavy · 92 N"],
      method: ["Float", "Bottom", "Active lure"],
      style: ["Assisted · 11 m", "Pitch · 4–10 m", "Overhead · 5–30 m"],
    })) {
      let key = k as "rig" | "method" | "style";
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
  }
  if (tab === "Touch") {
    content =
      "<h1>Touch controls</h1><p>Drag the Move stick to walk or steer. Swipe the river to look around. Hold Cast and release to throw. Use Strike when the float dives, then hold Reel.</p>" +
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
      "<h1>Expedition settings</h1>Hold left mouse and release to cast. Wait for the float to dive, right-click to strike, then hold left to reel. Shift gives line. Press E twice to document and release.<p>WASD move · arrows aim · L mouse look · E board · M motor · B anchor · C chase · U underwater · F camera · Esc back</p>";
    for (const k of ["auto", "fast"] as const)
      content += btn(
        k === "auto" ? "Auto strike" : "Short fights",
        () => {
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
          freeMode = !freeMode;
          closeBook();
        },
        freeMode,
      ) +
      btn(
        "Rain",
        () => {
          raining = !raining;
          save();
          show(tab);
        },
        raining,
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
    if (stable)
      content +=
        btn("Rest to dawn", () => {
          s.minute = 330 - g.t / 12;
          g.fish.forEach((f) => (f.cool = f.alert = 0));
          save();
          closeBook();
        }) +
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
  dialog.innerHTML =
    "<small>FIELD NOTEBOOK &nbsp; / &nbsp; " +
    time() +
    "</small><p>" +
    ["Case", "Map", "Records", "Tackle", "Menu"].map(tabBtn).join("") +
    btn("Resume ×", closeBook) +
    "</p><hr>" +
    (msg ? '<p style="color:#974b24"><b>' + msg + "</b></p>" : "") +
    content;
  dialog
    .querySelectorAll("button")
    .forEach((b) => (b.onclick = buttons[Number(b.dataset.id)]));
  const input = dialog.querySelector("input");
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
  if (dialog.open) {
    if (k === "escape" || k === "tab" || k === "q") closeBook();
    return;
  }
  if (k === "escape") {
    if (photo || view) {
      photo = false;
      view = "";
    } else if (g.phase === "land") interact();
    else if (g.phase !== "ready") g.reset("Line in");
    else show("Menu");
    return;
  }
  if (k === "tab") show("Case");
  if (k === "q") show("Tackle");
  if (k === "e") interact();
  if (k === "f3") debug = !debug;
  if (k === "u") {
    view = view ? "" : "below";
    photo = false;
  }
  if (k === "l") document.querySelector("canvas")?.requestPointerLock();
  if (k === "f" && g.phase === "ready") {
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
    if (k === "c") view = view ? "" : "chase";
  }
}
function tick() {
  const axis = (a: string, b: string) =>
    Number(held.has(a) || stick.has(a)) - Number(held.has(b) || stick.has(b));
  const turn = clamp(axis("d", "a") + (touch?.movement.x || 0), -1, 1),
    move = clamp(axis("w", "s") + (touch?.movement.y || 0), -1, 1);
  g.yaw += (axis("arrowright", "arrowleft") + (aboard ? turn : 0)) * 0.023;
  pitch = clamp(pitch + axis("arrowup", "arrowdown") * 0.016, -1.35, 1);
  if (aboard && move) anchor = false;
  speed +=
    ((aboard ? move * (motor ? 13 : 2.8) : move * 3) - speed) *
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
  if (g.phase !== "land") {
    if (aboard) {
      z = clamp(z, -985, 12);
      x = clamp(x, river(z) - width(z) + 2, river(z) + width(z) - 2);
      if (roots.some((r) => dist(r, { x, z }) < 1.6)) {
        x = g.x;
        z = g.z;
        speed = 0;
      }
    } else {
      const p = posts[near()];
      x = clamp(x, p.x - 1.6, p.x + 1.6);
      z = clamp(z, p.z - 1, p.z + (near() ? 1 : 10));
    }
    g.x = x;
    g.z = z;
  }
  g.noise = aboard && motor && !anchor;
  g.free = held.has("shift") || stick.has("shift") || !!touch?.free;
  g.step();
  s.tick(g);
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
    if (event === "fight") tone(440);
  }
  if (g.reel && Math.floor(g.t * 60) % 10 === 0) tone(310 + g.force * 4, 0.055);
  if (Math.floor(g.t * 60) % 513 === 0) tone(1970, 0.32, -0.55);
  if (Math.floor(g.t * 60) % 900 === 0 && g.phase === "ready") save();
}
async function start() {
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
    if (["tab", "f3", "escape"].includes(k)) e.preventDefault();
    if (!e.repeat) key(k);
    if (!dialog.open) held.add(k);
  };
  onkeyup = (e) => held.delete(e.key.toLowerCase());
  onmousemove = (e) => {
    if (!dialog.open && (document.pointerLockElement || e.buttons === 4)) {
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
      scene.draw(pitch, aboard, view, photo, raining);
      const label = {
        ready: photo
          ? "Click to record a surfacing fish"
          : aboard && !anchor
            ? "B  ·  Hold position"
            : "Hold left mouse to cast",
        load: "Release to cast  ·  " + g.preview.toFixed(1) + " m",
        flight: "",
        wait: g.age > 14 ? "Reel slowly or try a new spot" : "Watch the float",
        inspect: "A touch… wait for the dive",
        take: "Strike now!  ·  Right click",
        fight: g.canLand
          ? "E  ·  Bring alongside"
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
          ? "Tap Photo to record a flank"
          : "Hold Cast, then release",
        load: "Release to cast · " + g.preview.toFixed(1) + " m",
        flight: "",
        wait: "Watch the float · hold Reel to retrieve",
        inspect: "A touch… wait for the dive",
        take: "Tap Strike now",
        fight: g.canLand
          ? "Tap Alongside"
          : "Hold Reel · give line when needed",
        land: "Tap Release to record",
      }[g.phase];
      let subtitle = freeMode
        ? "FREE FISHING"
        : "TWO BREATHS &nbsp; / &nbsp; AMAZON BASIN";
      if (g.t < g.until) subtitle = g.note;
      if (g.phase === "fight")
        subtitle =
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
          species[g.target!.kind][0] +
          " • " +
          Math.round(g.target!.length * 100) +
          " ± 2 cm";
      el("hint").innerHTML =
        "<small>" +
        subtitle +
        "</small>" +
        (touch?.enabled ? touchLabel : label);
      el("dot").hidden = g.phase === "land";
      el("place").textContent = places[near()];
      el("weather").innerHTML =
        time() +
        " &nbsp; / &nbsp; " +
        (raining ? "LIGHT RAIN" : "CLEAR") +
        "<br>DRAG &nbsp; " +
        g.drag +
        " N" +
        (aboard
          ? "<br>" +
            (anchor ? "MOORED" : motor ? "MOTOR" : "PADDLE") +
            " · " +
            Math.round(-g.z) +
            " m"
          : "");
      el("bar").innerHTML =
        (aboard
          ? "<kbd>M</kbd> Motor <kbd>B</kbd> Anchor"
          : "<kbd>E</kbd> Board") +
        " <kbd>Q</kbd> Tackle <kbd>F</kbd> Observe <kbd>Tab</kbd> Notebook <kbd>Esc</kbd> Menu";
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
      document.body.dataset.phase = g.phase;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
touch = createTouch({
  primary: () => {
    audio();
    if (g.canLand || g.phase === "land") interact();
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
  lower: () => { g.lift = false; },
  interact,
  open: (tab) => {
    audio();
    show(tab);
  },
  look: (dx, dy) => {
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
    if (Math.abs(rx) > 0.15) g.yaw += rx * 0.036;
    if (Math.abs(ry) > 0.15) pitch = clamp(pitch - ry * 0.024, -1.35, 1);
    if (edge(7)) {
      audio();
      if (photo) capture();
      else g.press();
    }
    if (previous[7] && !down[7]) g.up();
    if (edge(6)) {
      g.lift = true;
      g.strike();
    }
    if (previous[6] && !down[6]) g.lift = false;
    if (edge(12) || edge(13))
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
