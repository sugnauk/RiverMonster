import { Game, posts, dist } from "../sim.ts";
import { respond } from "./angler.mjs";
import assert from "node:assert/strict";
import { encode, decode, Survey } from "../survey.ts";
for (let region of [1, 0, 2, 3, 4, 5, 6, 7, 8, 9]) {
  for (let seed of region === 1 ? [431, 0, 1, 2, 3, 4, 5, 281] : [431]) {
    const g = new Game();
    g.tour.seed = seed;
    g.populate(region);
    g.tour.current.arrived = true;
    const ex = g.expedition;
    ex.active = ex.wire = true;
    Object.assign(ex.current(g), { bits: 3, suspect: g.local.kind });
    g.tour.current.solved = true;
    Object.assign(g, posts[region === 1 ? g.runSite : g.local.site]);
    g.method = g.local.method;
    g.rig = 2;
    g.bait = g.local.bait;
    g.drag = 69;
    for (let j = 0; j < 60; j++) g.step();
    const spot = g.hunting ? g.wake : g.trophy;
    g.castRange = g.hunting ? 16 : Math.round(dist(g, spot));
    g.yaw = Math.atan2(spot.x - g.x, g.z - spot.z);
    g.press();
    g.up();
    let i = 0;
    for (; i < 18000 && !g.canLand && g.phase !== "ready"; i++) {
      if (g.phase === "take") g.strike();
      respond(g);
      if (g.snag) g.x -= 0.045;
      g.step();
    }
    console.log(
      region,
      seed,
      Math.round(i / 60),
      g.canLand,
      g.target === g.trophy,
      g.note,
    );
    assert.ok(g.canLand && g.target === g.trophy && i < 18000);
    if (g.canLand) {
      g.set("land");
      g.release();
      const saved = decode(encode(g, new Survey(), true, 1, false)).g;
      assert.ok(saved.expedition.active && saved.expedition.current(saved).tag);
    }
  }
}
for (const seed of [7, 82, 435, 831]) {
  const g = new Game();
  g.tour.seed = seed;
  g.populate(1);
  g.expedition.active = true;
  g.z = -250;
  g.x = 0;
  g.step();
  const f = g.expedition.near.find((f) => f.kind === 0 && f.z < -245);
  assert.ok(f);
  g.x = f.x;
  g.z = f.z + 6;
  g.castRange = 6;
  g.method = 0;
  g.press();
  g.up();
  for (let i = 0; i < 18000 && !g.canLand && g.phase !== "ready"; i++) {
    if (g.phase === "take") g.strike();
    if (g.phase === "fight") respond(g);
    g.step();
  }
  console.log("Free fishing", seed, g.target?.id, g.t.toFixed(1), g.note);
  assert.ok(g.canLand && g.target.id.startsWith("wild") && g.t < 300);
}
