import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 896, height: 504 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const button = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const key = (k) => p.keyboard.press(k);
  const phase = (k) =>
    p.waitForSelector("body[data-phase=" + k + "]", { timeout: 65000 });
  const snap = async (name) => {
    await p.waitForTimeout(500);
    await p.screenshot({ path: name + ".png" });
  };
  const state = () => p.evaluate(() => JSON.parse(localStorage.soundings));
  await p.goto(process.env.URL || "http://127.0.0.1:4173/RiverMonster/?gl2");
  await phase("ready");
  console.log(await p.locator("body").getAttribute("data-backend"));
  await key("Escape");
  for (const n of ["Low", "Short fights", "Auto strike", "Rest to night"])
    await button(n);
  await snap("night");
  await key("j");
  await snap("assignments");
  await button("Fish Channel mouth");
  await snap("redtail");
  await p.mouse.click(450, 240);
  await phase("fight");
  await p.mouse.down();
  await p.getByText(/Bring alongside/).waitFor({ timeout: 90000 });
  await p.mouse.up();
  await key("e");
  await phase("land");
  await snap("catfish");
  await key("e");
  await phase("ready");
  assert.equal((await state()).game.records["4-4"], 1);
  console.log("Redtail released");
  await key("Tab");
  await button("Records");
  await button("Logbook");
  await p.getByText(/Heavy · Bottom · Cut bait/).waitFor();
  const download = p.waitForEvent("download");
  await button("Export CSV");
  const file = await download;
  assert.equal(file.suggestedFilename(), "Soundings-catches.csv");
  assert.match(
    (await import("node:fs")).readFileSync(await file.path(), "utf8"),
    /Redtail catfish,Channel mouth/,
  );
  await button("Fieldwork");
  await button("Outfitter");
  await button("Fit · 30 cr");
  await snap("store");
  assert.deepEqual((await state()).game.owned, [0]);
  for (const n of [
    "Tackle",
    "Save favourite",
    "Starter setup",
    "Equip favourite",
    "Menu",
    "Rest to noon",
  ])
    await button(n);
  await snap("noon");
  await p.reload();
  await phase("ready");
  const data = await state();
  assert.equal(data.game.bait, 2);
  assert.equal(data.game.rig, 2);
  assert.equal(data.game.method, 1);
  assert.deepEqual(data.game.owned, [0]);
  await p.getByText(/m deep/).waitFor();
  await key("Escape");
  await button("Rest to dusk");
  await snap("dusk");
  assert.deepEqual(errors, []);
  console.log("PASS fieldwork, sounder, favourite, time windows and reload");
} finally {
  await browser.close();
}
