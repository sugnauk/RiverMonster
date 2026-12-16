import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../sim.ts";
import { encode, decode, Survey } from "../survey.ts";
import { rankAt, regions } from "../atlas.ts";
test("New season survives ten transfers, scoring, repeat edits and homecoming", () => {
  let g = new Game(),
    s = new Survey();
  g.records["1-0"] = 2;
  s.done = true;
  s.photos["2-6"] = "";
  for (let i = 0; i < 10; i++) {
    assert.ok(g.tour.unlocked(i));
    g.populate(i);
    const c = g.tour;
    assert.equal(c.produce(), 0);
    c.theory(g.local.kind);
    assert.equal(c.current.solved, false);
    c.current.bits = 7;
    c.theory(2);
    assert(!c.current.solved);
    c.theory(g.local.kind);
    g.record(g.trophy, true);
    assert.equal(c.produce(), 0);
    for (const k of [0, 1, 2, 3, 5, 6, 7])
      c.frame(k, "data:image/jpeg;base64,AA==");
    assert.ok(c.produce() > 0);
    const balance = c.funding;
    assert.equal(c.produce(), 0);
    assert.equal(c.funding, balance);
    const copy = decode(encode(g, s, true, 1, true));
    g = copy.g;
    s = copy.s;
    assert.equal(g.tour.count, i + 1);
    assert.equal(g.trophy.id, regions[i].id);
  }
  g.populate(0);
  assert.equal(g.records["1-0"], 2);
  assert.ok(s.done);
  assert.equal(g.tour.count, 10);
  for (let i = 0; i < 8; i++) {
    assert.ok(g.tour.buy(i));
    assert.ok(!g.tour.buy(i));
  }
});
test("Rarity boundary cases and individually marked specimens", () => {
  assert.deepEqual(
    [0, 0.65, 0.9, 0.98, 0.998, 0.9999].map(rankAt),
    [0, 1, 2, 3, 4, 5],
  );
  const g = new Game();
  g.populate(1);
  assert.equal(g.trophy.form, g.local.legend);
  assert.equal(g.trophy.rank, 4);
  assert.equal(g.local.clues.length, new Set(g.local.clues).size);
});
