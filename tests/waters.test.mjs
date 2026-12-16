import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../sim.ts";
import { Survey, encode, decode } from "../survey.ts";
test("Legendary award persists and only higher distinctions pay again", () => {
  const g = new Game();
  const f = g.fish[0];
  f.rank = 4;
  assert.equal(g.prize(f), 45);
  g.record(f);
  const next = decode(encode(g, new Survey(), true, 1, false)).g;
  assert.equal(next.prize(next.fish[0]), 0);
  next.fish[0].rank = 5;
  assert.equal(next.prize(next.fish[0]), 100);
});
test("Normal drag rewards easing off a loaded reel and assisted mode remains available", () => {
  function run(reel, fast) {
    const g = new Game();
    g.fast = fast;
    g.auto = true;
    g.press();
    g.up();
    for (let i = 0; i < 3500; i++) {
      g.reel = reel && g.phase === "fight";
      g.step();
      if (g.fightTime >= 0.6) break;
    }
    assert.ok(g.fightTime >= 0.6);
    return g.energy;
  }
  assert.ok(run(true, false) > run(false, false));
  assert.equal(run(true, true), run(false, true));
});
