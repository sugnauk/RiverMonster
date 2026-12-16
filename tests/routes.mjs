import { Game } from "../sim.ts";
import { prepare, complete, jobs } from "../field.ts";
import assert from "node:assert/strict";
let fails = 0;
for (const k of jobs.keys()) {
  const totals = {};
  for (let t = 0; t < 80; t += 4) {
    const g = new Game();
    g.t = t;
    g.auto = g.fast = true;
    g.minute = t % 8 ? 330 : 1050;
    prepare(g, k);
    for (let i = 0; i < 360; i++) g.step();
    g.press();
    g.up();
    for (let i = 0; i < 60 * 55; i++) {
      g.reel = g.phase === "fight";
      g.step();
      if (g.canLand) {
        g.set("land");
        g.release();
        break;
      }
      if (g.phase === "ready") break;
    }
    if (!complete(g, k)) fails++;
    const key = Object.keys(g.records)[0] || g.note || g.phase;
    totals[key] = (totals[key] || 0) + 1;
  }
  console.log(k, totals);
}
assert.equal(fails, 0);
