import { Game, posts } from "../sim.ts";
import { respond } from "./angler.mjs";
import { Survey, encode, decode } from "../survey.ts";
import test from "node:test";
import assert from "node:assert/strict";
function find(seed) {
  const g = new Game();
  g.tour.seed = seed;
  g.populate(1);
  g.tour.current.bits = 3;
  g.tour.theory(5);
  Object.assign(g, posts[g.runSite]);
  g.method = 2;
  g.rig = 2;
  g.bait = 4;
  g.drag = 69;
  g.castRange = 16;
  g.yaw = Math.atan2(g.wake.x - g.x, g.z - g.wake.z);
  for (let i = 0; i < 280; i++) g.step();
  g.press();
  g.up();
  return g;
}
function hit(g) {
  for (let i = 0; i < 900 && g.phase !== "take"; i++) {
    respond(g);
    g.step();
  }
  assert.equal(g.phase, "take");
  assert.equal(g.target, g.trophy);
  g.strike();
}
test("A static lure cannot hook Crosscut", () => {
  const g = find(431);
  for (let i = 0; i < 450; i++) g.step();
  assert.equal(g.phase, "wait");
});
test("Escaping tigerfish moves to another pool and stays there across reload", () => {
  const g = find(5);
  const first = g.runSite;
  hit(g);
  for (let i = 0; i < 500 && g.phase === "fight"; i++) {
    g.reel = true;
    g.step();
  }
  assert.equal(g.phase, "ready");
  assert.match(g.note, /Leader parted/);
  assert.notEqual(g.runSite, first);
  const copy = decode(encode(g, new Survey(), true, 1, true)).g;
  assert.equal(copy.runSite, g.runSite);
  assert.equal(copy.tour.current.escapes, 1);
});
test("Continuous reeling fails for ordinary fish across 24 seeds", () => {
  for (let seed = 0; seed < 24; seed++) {
    const g = new Game();
    g.tour.seed = seed;
    g.auto = true;
    g.press();
    g.up();
    for (let i = 0; i < 1800 && g.phase !== "ready"; i++) {
      g.reel = g.phase === "fight";
      g.step();
    }
    assert.match(g.note, /Leader parted/);
  }
});
test("Crosscut can be landed by tracking runs and pumping the rod", () => {
  for (let seed = 0; seed < 6; seed++) {
    const g = find(seed);
    hit(g);
    for (let i = 0; i < 7200 && !g.canLand && g.phase === "fight"; i++) {
      respond(g);
      if (g.snag) g.x -= 0.045;
      g.step();
    }
    assert.ok(
      g.canLand,
      seed + " " + g.note + " " + g.phase + " " + g.counters,
    );
    assert.ok(g.counters >= 2);
  }
});
