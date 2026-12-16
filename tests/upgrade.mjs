import { chromium } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 720, height: 405 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const key = (k) => p.keyboard.press(k);
  const choose = (n) =>
    p.getByRole("button", { name: n, exact: true }).first().click();
  const wait = (k) =>
    p.waitForSelector("body[data-phase=" + k + "]", { timeout: 90000 });
  await p.goto(pathToFileURL(process.argv[2]).href + "?gl2");
  await wait("ready");
  await key("Escape");
  for (const label of ["Low", "Auto strike", "Short fights", "Resume ×"])
    await choose(label);
  await p.mouse.click(360, 200);
  await wait("fight");
  await p.mouse.down();
  await p.getByText(/Bring alongside/).waitFor({ timeout: 90000 });
  await p.mouse.up();
  await key("e");
  await wait("land");
  await key("e");
  await wait("ready");
  const prior = await p.evaluate(() => localStorage.soundings);
  assert.equal(JSON.parse(prior).game.records["0-0"], 1);
  const original = JSON.parse(prior).tour;
  console.log("Previous build save created");
  await p.addInitScript((raw) => localStorage.setItem("soundings", raw), prior);
  await p.goto(process.env.URL || "http://127.0.0.1:4173/RiverMonster/?gl2");
  await wait("ready");
  await key("j");
  await p.getByText(/1 OF 6 FILED.*30 CR/).waitFor();
  await choose("Outfitter");
  await choose("Fit · 30 cr");
  const next = await p.evaluate(() => JSON.parse(localStorage.soundings));
  if (original) assert.equal(next.tour.series, original.series);
  assert.ok(next.game.fast && next.game.auto);
  assert.equal(next.game.records["0-0"], 1);
  assert.deepEqual(next.game.owned, [0]);
  assert.equal(
    next.survey.photos["0-0"],
    JSON.parse(prior).survey.photos["0-0"],
  );
  assert.deepEqual(errors, []);
  console.log("PASS previous browser build save, credits, settings and photo");
} finally {
  await browser.close();
}
