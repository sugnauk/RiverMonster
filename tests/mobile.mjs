import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";

const server = await createServer({
  server: { port: 5192, host: "127.0.0.1", hmr: false },
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
  ],
});
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const cdp = await context.newCDPSession(page);
  const touch = (type, points) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map(([id, x, y]) => ({ id, x, y })),
    });
  const phase = async (p) =>
    page.waitForSelector('body[data-phase="' + p + '"]', { timeout: 60000 });
  const box = async (selector) => {
    const b = await page.locator(selector).boundingBox();
    assert.ok(b, selector + " is visible");
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  await page.goto(server.resolvedUrls.local[0] + "?gl2");
  await phase("ready");
  assert.ok(await page.locator("body.touch-mode").count());
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "mobile-portrait.png" });
  const [sx, sy] = await box(".touch-stick");
  await touch("touchStart", [[1, sx, sy - 25]]);
  assert.notEqual(
    await page.locator(".stick-knob").evaluate((e) => e.style.transform),
    "translate(0px,0px)",
  );
  // Move the stick and look with a second finger.
  await touch("touchStart", [
    [1, sx, sy - 25],
    [2, 190, 360],
  ]);
  await touch("touchMove", [
    [1, sx + 15, sy - 25],
    [2, 220, 370],
  ]);
  await touch("touchEnd", []);
  assert.equal(
    await page.locator(".stick-knob").evaluate((e) => e.style.transform),
    "translate(0px, 0px)",
  );
  await page.getByRole("button", { name: "More", exact: true }).tap();
  await page.getByRole("heading", { name: "Touch controls" }).waitFor();
  await page.getByRole("button", { name: "+", exact: true }).tap();
  await page.getByRole("button", { name: "Settings", exact: true }).tap();
  await page.getByRole("button", { name: "Short fights", exact: true }).tap();
  await page.getByRole("button", { name: "Resume ×" }).tap();
  // Reset the camera and location via the map.
  await page.getByRole("button", { name: "More", exact: true }).tap();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Map", exact: true })
    .first()
    .tap();
  await page.getByRole("button", { name: /Timber landing ·/ }).tap();
  const [px, py] = await box(".touch-primary");
  await touch("touchStart", [[3, px, py]]);
  await phase("load");
  await touch("touchEnd", []);
  await phase("take");
  await page.locator(".touch-strike").tap();
  await phase("fight");
  const [rx, ry] = await box(".touch-primary");
  await touch("touchStart", [[4, rx, ry]]);
  await page
    .getByText("Tap Alongside", { exact: false })
    .waitFor({ timeout: 90000 });
  await touch("touchEnd", []);
  await page.locator(".touch-primary").tap();
  await phase("netting");
  await page.keyboard.press("e");
  await phase("land");
  assert.match(await page.locator("#landing").innerText(), /LANDED/);
  await page.screenshot({ path: "mobile-catch.png" });
  await page.locator(".touch-primary").tap();
  await phase("ready");
  const records = await page.evaluate(
    () => JSON.parse(localStorage.soundings).game.records,
  );
  assert.equal(records["0-0"], 1);
  await page.getByRole("button", { name: "Notebook", exact: true }).tap();
  await page.getByRole("heading", { name: "Two Breaths" }).waitFor();
  await page.getByRole("button", { name: "Resume ×" }).tap();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: "mobile-landscape.png" });
  assert.ok(await page.locator(".touch-primary").isVisible());
  assert.deepEqual(errors, []);
  console.log(
    "Mobile portrait and landscape, multi-touch, cast, reel, release and menus passed.",
  );
} finally {
  await browser.close();
  await server.close();
}
