import { Game, posts, dist, river, width, clamp } from "../sim.ts";
import assert from "node:assert/strict";
for (const i of [0, 2, 5, 9]) {
  for (const follow of [false, true]) {
    const g = new Game();
    g.populate(i);
    g.tour.challenge = true;
    const d = g.local;
    Object.assign(g, posts[d.site]);
    g.rig = 2;
    g.auto = true;
    g.fast = true;
    g.drag = 69;
    g.method = d.method;
    g.bait = d.bait;
    g.castRange = i ? 13 : 18.4;
    g.yaw = i ? 0 : Math.atan2(-14, 12);
    g.press();
    g.up();
    let paid = 0;
    for (let j = 0; j < 60 * 100; j++) {
      g.reel = g.phase === "fight";
      if (follow && g.reel && g.age < 12 && dist(g, g.target) > 15) {
        const a = Math.atan2(g.target.x - g.x, g.z - g.target.z);
        g.z = clamp(g.z - (Math.cos(a) * 2.8) / 60, -985, 12);
        g.x = clamp(
          g.x + (Math.sin(a) * 2.8) / 60,
          river(g.z) - width(g.z) + 2,
          river(g.z) + width(g.z) - 2,
        );
      }
      if (g.snag) g.x -= 0.045;
      g.step();
      paid = Math.max(g.line, paid);
      if (g.canLand || g.phase === "ready") break;
    }
    console.log(i, follow, paid.toFixed(1), g.canLand, g.note);
    assert.equal(g.canLand, follow);
    if (!follow) assert.match(g.note, /Spool empty/);
  }
}
