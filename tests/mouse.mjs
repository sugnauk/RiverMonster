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
  await p.mouse.move(400, 300);
  await p.mouse.move(480, 284, { steps: 4 });
  await p.mouse.down();
  await p.mouse.up();
  const yaw = (await state()).game.yaw;
  console.log("Free mouse yaw", yaw);
  assert.ok(yaw > 0.12 && yaw < 0.38);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
