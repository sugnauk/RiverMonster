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
  await key("y");
  await click("Tune receiver");
  await snap("receiver");
  const c = (await state()).tour;
  assert.ok(c.listening);
  await click("Sandbar");
  await wait("ready");
  await p.reload();
  await wait("ready");
  await key("y");
  await p
    .getByText(/receiver locked|Pick a listening post/i)
    .first()
    .waitFor();
  assert.equal((await state()).tour.seed, c.seed);
  await click("Switch off");
  await click("Resume ×");
  await key("j");
  await p
    .getByText(/1 OF 6 FILED|0 OF 6 FILED/)
    .first()
    .waitFor();
  await click("Resume ×");
  await key("h");
  await click("Walk inside");
  await wait("hq");
  await snap("room");
  assert.deepEqual(errors, []);
  console.log("PASS receiver, relocation, reload, fieldwork, lodge");
} finally {
  await b.close();
}
