import { respond } from "./angler.mjs";
import { Game, posts, dist } from "../sim.ts";
import { regions } from "../atlas.ts";
import { Survey, decode, encode } from "../survey.ts";
import assert from "node:assert/strict";
let lost = 0;
for (const fast of [true, false]) {
  for (const info of regions) {
    const i = regions.indexOf(info);
    const outcomes = {};
    for (const time of [0, 80, 180, 276, 350, 419, 501, 630]) {
      const g = new Game();
      g.populate(i);
      g.t = time;
      g.fast = fast;
      g.auto = true;
      Object.assign(g, posts[info.site]);
      g.method = info.method;
      g.bait = info.bait;
      g.rig = 2;
      g.drag = 69;
      g.castRange = i ? 13 : 18.4;
      g.yaw = i ? 0 : Math.atan2(-14, 12);
      if (g.hunting) {
        g.tour.current.bits = 7;
        g.tour.theory(5);
        Object.assign(g, posts[g.runSite]);
        g.yaw = Math.atan2(g.wake.x - g.x, g.z - g.wake.z);
        g.castRange = 16;
      }
      for (let n = 0; n < 270; n++) g.step();
      g.press();
      g.up();
      for (let n = 0; n < 60 * 120; n++) {
        respond(g);
        if (g.snag) g.x -= 0.045;
        g.step();
        if (g.canLand || g.phase === "ready") break;
      }
      const key = g.canLand ? g.target.id : g.note || g.phase;
      outcomes[key] = (outcomes[key] || 0) + 1;
      if (!g.canLand || g.target !== g.trophy) {
        lost++;
        continue;
      }
      const s = new Survey();
      g.set("land");
      g.record(g.target);
      g.release();
      g.tour.current.bits = 7;
      g.tour.theory(info.kind);
      const copy = decode(encode(g, s, true, 1, true)).g;
      assert.ok(copy.tour.ready);
      assert.equal(copy.tour.region, i);
      if (i) assert.equal(Object.keys(copy.records).length, 0);
    }
    console.log(info.name, fast, outcomes);
  }
}
assert.equal(lost, 0);
