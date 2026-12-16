import test from "node:test";
import assert from "node:assert/strict";
import { Game, posts, dist, species, population } from "../sim.ts";
import { Survey, decode, encode } from "../survey.ts";
function cast(site = 0, drag = 23, auto = true) {
  const g = new Game();
  Object.assign(g, posts[site]);
  g.drag = drag;
  g.rig = drag === 69 ? 2 : 1;
  g.auto = auto;
  g.press();
  g.up();
  return g;
}
function run(g, seconds = 130) {
  for (let i = 0; i < seconds * 60; i++) {
    g.reel = g.phase === "fight";
    g.step();
    assert.ok(
      Number.isFinite(g.force + g.line + g.energy) &&
        g.line >= 0 &&
        g.line <= g.capacity,
    );
    if (g.phase === "ready" || g.canLand) break;
  }
  return g;
}
function record(g, s) {
  assert.ok(g.canLand);
  g.set("land");
  s.photos[g.target.id] = "";
  g.release();
  g.release();
}
test("First catch and record persist only once", () => {
  const g = run(cast()),
    s = new Survey();
  record(g, s);
  assert.equal(decode(encode(g, s, false, 1, true)).g.records["0-0"], 1);
  assert.equal(g.force, 0);
});
test("Missed strike returns the same animal to the pool", () => {
  let g = cast(0, 23, false),
    f = g.fish[0];
  run(g);
  assert.match(g.note, /Missed/);
  assert.equal(g.fish[0], f);
  for (let i = 0; i < 300; i++) g.step();
  g.auto = true;
  g.press();
  g.up();
  assert.equal(run(g).target.id, f.id);
});
test("No fish means no take", () => {
  const g = cast();
  g.fish = [];
  assert.equal(run(g, 20).phase, "wait");
});
test("Motor scatters nearby fish", () => {
  const g = cast();
  g.noise = true;
  run(g, 3);
  assert.ok(g.fish[0].alert);
  assert.equal(g.phase, "wait");
});
test("Spool failure and overload have different causes", () => {
  assert.match(run(cast(5, 1)).note, /Spool/);
  assert.match(run(cast(5, 120)).note, /Overload/);
});
test("Slack and root deflection", () => {
  let g = cast();
  while (g.phase !== "fight") g.step();
  g.x = 12;
  g.hook.x = g.target.x = 0;
  g.hook.z = g.target.z = -14;
  g.line = dist(g, g.hook);
  g.step();
  assert.ok(g.snag);
  g.x = 0;
  g.step();
  assert.ok(!g.snag);
  g.line = 60;
  run(g, 5);
  assert.match(g.note, /Slack/);
});
test("Fixed step at 30 60 and 120 fps with a skipped background interval", () => {
  function replay(fps) {
    let g = cast(),
      budget = 0;
    for (let n = 0; n < fps * 11; n++) {
      if (n >= fps * 3 && n < fps * 4) continue;
      budget += 60 / fps;
      while (budget >= 1) {
        g.reel = g.phase === "fight";
        g.step();
        budget--;
      }
    }
    return [g.t, g.force, g.line, g.energy];
  }
  assert.deepEqual(replay(30), replay(120));
  assert.deepEqual(replay(60), replay(120));
});
test("Early trophy, failed claim and flank solution in reverse order", () => {
  const g = run(cast(5, 69)),
    s = new Survey();
  record(g, s);
  assert.match(s.claim("one"), /Compare/);
  s.claim("photos");
  assert.equal(s.proof, "");
  assert.equal(s.report(g), false);
  Object.assign(g, posts[2]);
  g.press();
  g.up();
  record(run(g), s);
  s.claim("photos");
  Object.assign(g, posts[0]);
  assert.ok(s.report(g));
  assert.ok(s.report(g));
  assert.equal(g.records["5-6"], 1);
});
test("Trail camera requires simultaneous sighting and clock correction", () => {
  let g = cast(5, 69),
    s = new Survey();
  s.camera = 0;
  g.fish.find((f) => f.id === "2-6").depth = 0.04;
  s.tick(g);
  s.observe(g, 1);
  s.claim("time");
  assert.equal(s.proof, "");
  s.synced = true;
  s.claim("time");
  assert.equal(s.proof, "time");
  record(run(g), s);
  Object.assign(g, posts[0]);
  assert.ok(s.report(g));
});
test("Migration, missing thumbnail and malformed save", () => {
  assert.throws(() => decode("{"));
  assert.throws(() => decode('{"version":2}'));
  assert.equal(decode('{"version":1,"records":{"0-0":1}}').g.records["0-0"], 1);
  let s = new Survey();
  s.photos["5-6"] = "";
  assert.equal(
    decode(encode(new Game(), s, false, 1, true)).s.photos["5-6"],
    "",
  );
});
test("Unique stable IDs and complete habitat references", () => {
  const fish = population();
  assert.equal(new Set(fish.map((f) => f.id)).size, fish.length);
  for (const f of fish) assert.ok(species[f.kind] && posts[Number(f.id[0])]);
});
test("Full retrieve leaves the catch beyond the front planks", () => {
  const g = cast();
  for (let i = 0; i < 60 * 18; i++) {
    g.reel = g.phase === "fight";
    g.step();
    if (g.phase === "fight") assert.ok(dist(g, g.hook) > 2.7);
  }
  assert.ok(g.canLand);
});
test("Independent breathing windows overlap without manipulating the animals", () => {
  const g = new Game(),
    s = new Survey();
  s.camera = 0;
  let separate = 0;
  for (let frame = 0; frame < 60 * 70; frame++) {
    g.step();
    const [a, b] = g.fish.filter((f) => f.kind === 5).map((f) => f.depth < 0.1);
    if (a !== b) separate++;
    s.tick(g);
    if (b) s.observe(g, 1);
  }
  assert.ok(separate > 500);
  assert.ok(s.pair && s.pairedAt.length === 2);
  assert.ok(s.sightings.every((n) => n >= 3));
  const copy = decode(encode(g, s, true, 0.55, false)).s;
  assert.deepEqual(copy.pairedAt, s.pairedAt);
  assert.deepEqual(copy.sightings, s.sightings);
});
test("Five precise practice casts score without touching catch records", () => {
  const g = new Game();
  g.practice = true;
  g.style = 2;
  for (let i = 0; i < 5; i++) {
    g.press();
    g.age = ((g.goal - 5) * 1.3) / 23;
    g.up();
    for (let n = 0; n < 50; n++) g.step();
    assert.equal(g.phase, "ready");
  }
  assert.equal(g.score, 500);
  assert.deepEqual(g.records, {});
});
test("A filed report cannot change evidence on a return visit", () => {
  const s = new Survey();
  s.proof = "time";
  s.done = true;
  s.photos = { "2-6": "", "5-6": "" };
  s.claim("photos");
  assert.equal(s.proof, "time");
});
test("Heavy assisted rig reaches the marked lake fish at different arrival times", () => {
  for (const time of [0, 6, 12, 18, 26, 43, 70, 96]) {
    const g = new Game();
    g.t = time;
    g.rig = 2;
    g.drag = 69;
    g.auto = true;
    g.fast = true;
    Object.assign(g, posts[5]);
    for (let i = 0; i < 360; i++) g.step();
    g.press();
    g.up();
    run(g);
    assert.equal(g.target?.id, "5-6", time + " " + g.note);
    assert.ok(g.canLand);
  }
});
