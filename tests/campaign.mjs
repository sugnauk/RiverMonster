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
  for (const n of ["Low", "Auto strike", "Short fights", "Atlas"])
    await click(n);
  await snap("atlas");
  for (const n of ["Plan Congo River", "Depart", /Interview Mado/])
    await click(n);
  console.log("Dispatched", (await state()).tour.region);
  await snap("case");
  await click("Travel to Copper bar");
  await key("v");
  await click("Travel to Foam pool");
  await key("v");
  await click("Goliath tigerfish");
  await click("Pack recommended outfit");
  await click("Travel to Black steps");
  await snap("congo");
  await key("v");
  await snap("camera");
  await key("v");
  await click("Resume ×");
  console.log(
    "cast",
    await p.evaluate(() => {
      const g = JSON.parse(localStorage.soundings).game;
      return [g.yaw, g.rig, g.castRange, g.method, g.bait, g.auto, g.fast, g.t];
    }),
  );
  await p.mouse.click(450, 240);
  await wait("fight");
  await p.mouse.down();
  console.log("hooked");
  for (let j = 0; j < 4; j++) {
    await p.waitForTimeout(2100);
    console.log(await p.locator("#hint").innerText());
  }
  await p.getByText(/Bring alongside/).waitFor({ timeout: 140000 });
  await p.mouse.up();
  await key("e");
  await wait("land");
  await snap("boss");
  await key("e");
  await wait("ready");
  await p.waitForTimeout(2400);
  await key("Tab");
  await click("Studio");
  await p.locator("#series").fill("Wild Rivers");
  await click("Save title");
  await snap("studio");
  await click("Produce episode");
  await snap("cinema");
  let t = (await state()).tour;
  assert.equal(t.series, "Wild Rivers");
  console.log("Film", t.chapters[1].score, Object.keys(t.chapters[1].frames));
  assert.ok(t.chapters[1].score > 0);
  if (process.env.VIDEO) {
    const d = p.waitForEvent("download", { timeout: 80000 });
    await click("Export video");
    const file = await d;
    await file.saveAs("../film.webm");
    console.log("Video bytes", fs.statSync("../film.webm").size);
  }
  await click("HQ");
  await click("Laboratory");
  await click("Upgrade · 35");
  await click("HQ");
  await click("Walk inside");
  await wait("hq");
  await snap("lodge");
  await key("Escape");
  await wait("ready");
  await p.reload();
  await wait("ready");
  await key("x");
  await click("Plan Mekong River");
  await click("Depart");
  await click("Resume ×");
  assert.equal((await state()).tour.region, 2);
  assert.equal((await state()).tour.chapters[1].score, t.chapters[1].score);
  assert.deepEqual(errors, []);
  console.log("PASS");
} catch (e) {
  await snap("failure");
  console.log((await p.locator("body").innerText()).slice(0, 900));
  throw e;
} finally {
  await b.close();
}
