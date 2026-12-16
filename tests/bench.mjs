import { Game, posts } from "../sim.ts";
const times = [];
for (let n = 0; n < 21; n++) {
  const g = new Game();
  Object.assign(g, posts[5]);
  g.rig = 2;
  g.drag = 69;
  g.auto = true;
  g.press();
  g.up();
  const start = performance.now();
  for (let j = 0; j < 7200; j++) {
    g.reel = g.phase === "fight";
    g.step();
    if (g.canLand) {
      g.set("land");
      g.release();
    }
  }
  if (!g.records["5-6"]) throw Error("No release");
  if (n) times.push(performance.now() - start);
}
times.sort((a, b) => a - b);
console.log(
  process.version,
  "20 runs of 7200 simulation steps. Median ms",
  (times[9] + times[10]) / 2,
  "p95 ms",
  times[18],
);
