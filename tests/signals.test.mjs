import { Game, posts } from "../sim.ts";
import { Survey, encode, decode } from "../survey.ts";
import { quarry, bearing } from "../tracking.ts";
import test from "node:test";
import assert from "node:assert/strict";
test("Six live tags, persisted captures and no duplicate rewards", () => {
  for (let seed = 1; seed <= 20; seed++) {
    let g = new Game();
    g.tour.seed = seed;
    for (let i = 0; i < 6; i++) {
      const c = g.tour;
      c.listening = true;
      const f = quarry(g),
        k = f.kind;
      Object.assign(g, posts[+f.id[0]]);
      assert.ok(bearing(g).close);
      g.auto = g.fast = true;
      g.drag = 68;
      g.rig = 2;
      g.method = [0, 1, 0, 0, 1, 0][k];
      g.bait = [4, 1, 2, 3, 2, 4][k];
      g.yaw = Math.atan2(f.hx - g.x, g.z - f.hz);
      g.castRange = Math.hypot(f.hx - g.x, g.z - f.hz);
      for (let attempt = 0; attempt < 4; attempt++) {
        g.press();
        g.up();
        for (let j = 0; j < 5400 && !g.canLand; j++) {
          g.reel = g.phase === "fight";
          g.step();
          if (g.phase === "ready") break;
        }
        assert.ok(g.canLand, f.id + " " + g.phase + " " + g.note);
        if (g.target !== f && attempt < 3) {
          g.set("land");
          g.record(g.target);
          g.release();
          assert.equal(c.recovered, i);
          continue;
        }
        assert.equal(
          g.target?.id,
          f.id,
          "seed " + seed + " target " + f.id + " got " + g.target?.id,
        );
        g.set("land");
        g.record(f);
        g.release();
        break;
      }
      assert.equal(c.recovered, i + 1);
      assert.equal(c.listening, false);
      g = decode(encode(g, new Survey(), true, 1, false)).g;
      assert.equal(g.tour.recovered, i + 1);
    }
    g.tour.listening = true;
    assert.equal(quarry(g), undefined);
  }
});
test("Lifting once per recovery window saves energy", () => {
  const g = new Game();
  g.target = g.fish.find((f) => f.id === "5-6");
  Object.assign(g, posts[5]);
  Object.assign(g.hook, g.target);
  g.rig = 2;
  g.drag = 69;
  g.set("take");
  g.strike();
  for (let i = 0; i < 500 && !g.counterHint; i++) g.step();
  assert.ok(g.counterHint);
  const e = g.energy;
  g.lift = true;
  g.step();
  assert.ok(g.energy < e - 0.04);
  g.step();
  assert.equal(g.counters, 1);
});
