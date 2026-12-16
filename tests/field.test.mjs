import { Game } from "../sim.ts";
import { Survey, encode, decode } from "../survey.ts";
import { csv, ledger, buy, equip, outfit, prepare } from "../field.ts";
import test from "node:test";
import assert from "node:assert/strict";
const round = (g, s) => decode(encode(g, s, true, 0.75, false));
test("Earlier version 2 saves earn retroactive credits and keep original lengths", () => {
  const d = JSON.parse(encode(new Game(), new Survey(), false, 1, true));
  for (const k of ["bait", "owned", "castRange", "tracked"]) delete d.game[k];
  for (const k of ["favourite", "journal", "weatherAuto"]) delete d.survey[k];
  d.game.records["4-4"] = 3;
  d.game.fish.find((f) => f.id === "4-4").length = 1;
  const { g, s } = decode(JSON.stringify(d));
  assert.equal(g.fish.find((f) => f.id === "4-4").length, 1);
  assert.equal(ledger(g, s).balance, 30);
  assert.equal(g.castRange, 11);
  assert.equal(s.weatherAuto, false);
  assert.equal(s.journal.length, 0);
});
test("Awards, first photos and purchases cannot be duplicated", () => {
  const g = new Game(),
    s = new Survey();
  assert.equal(buy(g, s, 0), false);
  g.records["0-0"] = 1;
  assert.ok(buy(g, s, 0));
  assert.ok(!buy(g, s, 0));
  g.records["0-0"] = 25;
  assert.equal(ledger(g, s).balance, 0);
  s.photos["5-6"] = "";
  s.pair = true;
  assert.equal(ledger(g, s).balance, 45);
  assert.ok(buy(g, s, 1));
  assert.equal(round(g, s).g.abrasionLimit, 14);
  g.owned.push(2);
  assert.throws(() => round(g, s));
});
test("All permanent upgrades affordable without repeat farming", () => {
  const g = new Game(),
    s = new Survey();
  for (const f of g.fish) g.records[f.id] = 1;
  s.done = true;
  for (let i = 0; i < 4; i++) assert.ok(buy(g, s, i));
  assert.equal(round(g, s).g.capacity, 110);
  assert.equal(ledger(g, s).balance, 20);
});
test("Catch log restores a real rig and exports details while dropping malformed entries", () => {
  const g = new Game(),
    s = new Survey();
  prepare(g, 4);
  s.favourite = outfit(g);
  g.records["4-4"] = 1;
  s.journal = [
    {
      id: "4-4",
      at: 1306,
      cm: 108,
      setup: outfit(g),
      range: 18.4,
      rain: true,
      seconds: 23,
      peak: 58,
    },
    null,
    { id: "bad" },
  ];
  const copy = round(g, s);
  assert.equal(copy.s.journal.length, 1);
  assert.match(
    csv(copy.g, copy.s),
    /Redtail catfish,Channel mouth,21:46,Rain,108,Heavy,Bottom,Cut bait,18.4,23,58/,
  );
  assert.ok(equip(new Game(), copy.s.favourite));
  assert.equal(equip(g, [1, 0, 0, 46, 0, 0]), false);
});
test("Bottom weight stops drifting once settled and stays within the bed", () => {
  const g = new Game();
  prepare(g, 4);
  g.fish = [];
  g.press();
  g.up();
  for (let i = 0; i < 600; i++) g.step();
  const h = { ...g.hook };
  for (let i = 0; i < 300; i++) g.step();
  assert.deepEqual(g.hook, h);
  assert.ok(h.depth > 2);
});
