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
  const photos = process.env.ROUTE === "photos";
  const p = await browser.newPage({ viewport: { width: 840, height: 480 } });
  p.setDefaultTimeout(90000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const key = (k) => p.keyboard.press(k);
  const click = (name) =>
    p
      .getByRole("button", { name, exact: typeof name === "string" })
      .first()
      .click();
  const wait = (phase) => p.waitForSelector("body[data-phase=" + phase + "]");
  const snap = (name) => p.screenshot({ path: name + ".png" });
  const travel = async (stop) => {
    await key("Tab");
    await click("Map");
    await click(stop);
    await wait("ready");
  };
  await p.goto(process.env.URL || "http://127.0.0.1:4173/RiverMonster/?gl2");
  await wait("ready");
  console.log(await p.locator("body").getAttribute("data-backend"));
  await key("Escape");
  for (const label of [
    "Low",
    "Auto strike",
    "Short fights",
    "Manual measurement",
    "Tackle",
    /Heavy ·/,
    "Map",
    /Split fig ·/,
  ])
    await click(label);
  if (!photos) {
    await key("Tab");
    await click("Map");
    await click("Set trail camera here");
    await snap("chart");
    await click(/Sheltered lake ·/);
    await key("f");
    await p.waitForFunction(() =>
      document.querySelector("#lens b").textContent.includes("IN FRAME"),
    );
    await snap("scope");
    await p.mouse.click(420, 240);
    await p.waitForFunction(() =>
      document.querySelector("#lens b").textContent.includes("MATCH LOGGED"),
    );
    console.log("Overlap observed");
    await key("f");
  } else await travel(/Sheltered lake ·/);
  await p.mouse.click(420, 240);
  await wait("fight");
  await p.mouse.down();
  await p.getByText(/Bring alongside/).waitFor({ timeout: 150000 });
  await p.mouse.up();
  await key("e");
  await wait("land");
  await key("e");
  await wait("land");
  await p.keyboard.down("ArrowRight");
  for (let i = 0; i < 46; i++) await key("ArrowRight");
  await p.keyboard.up("ArrowRight");
  await p.waitForFunction(() =>
    document.querySelector("#ruler").textContent.includes("237"),
  );
  await snap("specimen");
  await key("e");
  await wait("ready");
  console.log("Measured trophy");
  if (photos) {
    await travel(/Split fig ·/);
    await key("f");
    await p.waitForFunction(() =>
      document.querySelector("#lens b").textContent.includes("IN FRAME"),
    );
    await p.mouse.click(420, 240);
    await p.waitForFunction(
      () => JSON.parse(localStorage.soundings).survey.photos["2-6"],
    );
    await key("f");
  }
  await travel(/Timber landing ·/);
  await key("Tab");
  if (!photos) {
    await click(/Lia ·/);
    await click("Synchronise ferry frames");
    await click("Case");
  }
  await click(photos ? "Two · flank photos" : "Two · timed observations");
  await click(/Lia ·/);
  await click("File report");
  await p.getByText(/Survey closed/).waitFor();
  await snap(photos ? "photos" : "report");
  await p.reload();
  await wait("ready");
  assert.ok(
    await p.evaluate(() => JSON.parse(localStorage.soundings).survey.done),
  );
  assert.deepEqual(errors, []);
  console.log("PASS", photos ? "photos" : "timing", "report + reload");
} finally {
  await browser.close();
}
