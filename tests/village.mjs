import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const p = await b.newPage({ viewport: { width: 776, height: 462 } });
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
  await key("Tab");
  await click("Village expedition");
  await snap("arrival");
  await key("Tab");
  await snap("casebook");
  await click("Resume ×");
  const slot = await state();
  assert.ok(slot.expedition.village);
  for (const [x, z, button] of [
    [-3, -1, "What happened to you?"],
    [3, -1, "Inspect damaged gear"],
    [-3, -10, /Fit wire leader/],
  ]) {
    await p.evaluate(
      ([x, z]) => {
        window.onpagehide = null;
        const data = JSON.parse(localStorage.soundings);
        data.scale = 0.55;
        Object.assign(data.game, {
          x,
          z,
          yaw: x < 0 ? -Math.PI / 2 : Math.PI / 2,
        });
        localStorage.soundings = JSON.stringify(data);
      },
      [x, z],
    );
    await p.reload();
    await wait("ready");
    await key("e");
    await click(button);
    await click("Review evidence");
    if (x === 3) await click("Goliath tigerfish");
    if (z === -10) {
      await click(/Pack heavy lure/);
      await click(/Follow signs/);
    } else await click("Resume ×");
  }
  await snap("expedition");
  assert.ok(!(await state()).expedition.village);
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await b.close();
}
