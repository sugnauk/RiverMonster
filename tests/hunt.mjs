import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const p = await b.newPage({ viewport: { width: 990, height: 600 } });
p.setDefaultTimeout(45000);
const errors = [];
p.on("pageerror", (e) => {
  errors.push(String(e));
  console.log(e.message);
});
const click = (name) =>
  p
    .getByRole("button", { name, exact: typeof name === "string" })
    .first()
    .click();
const key = (k) => p.keyboard.press(k);
const wait = (phase) =>
  p.waitForSelector("body[data-phase=" + phase + "]", { timeout: 95000 });
const snap = async (name) => {
  await p.waitForTimeout(600);
  await p.screenshot({ path: name + ".png" });
};
const state = () => p.evaluate(() => JSON.parse(localStorage.soundings));
try {
  await p.goto(process.env.URL || "http://127.0.0.1:4173/RiverMonster/?gl2");
  await wait("ready");
  await key("Escape");
  await click("Low");
  await click("Resume ×");
  await key("Tab");
  await click("Hunt Crosscut");
  await click(/Interview Mado/);
  await click("Travel to Copper bar");
  await key("v");
  await click("Travel to Foam pool");
  await key("v");
  await click("Goliath tigerfish");
  await click("Pack recommended outfit");
  const s = await state();
  assert.equal(s.game.fast, false);
  assert.equal(s.game.auto, false);
  const { Game, posts } = await import("../sim.ts");
  const g = new Game();
  g.tour.seed = s.tour.seed;
  g.populate(1);
  await click("Scout " + g.local.sites[g.runSite]);
  await wait("ready");
  const a = Math.atan2(
    g.wake.x - posts[g.runSite].x,
    posts[g.runSite].z - g.wake.z,
  );
  await p.mouse.move(410, 250);
  await p.mouse.move(410 + Math.round(a / 0.003), 250, { steps: 6 });
  await p.mouse.down();
  await p.mouse.up();
  await wait("wait");
  await p.mouse.down();
  await p
    .getByText(/Following · stop reeling/)
    .first()
    .waitFor({ timeout: 15000 });
  await p.mouse.up();
  await wait("take");
  await p.mouse.down({ button: "right" });
  await p.mouse.up({ button: "right" });
  await wait("fight");
  await p.mouse.down();
  await snap("tension");
  await wait("ready");
  await p.mouse.up();
  assert.equal((await state()).tour.chapters[1].escapes, 1);
  assert.deepEqual(errors, []);
  console.log("PASS manual investigation, lure, strike and lost fish");
} finally {
  await b.close();
}
