import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { port: 5194, host: "127.0.0.1", hmr: false },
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
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      console.log(m.text().slice(-1250));
      errors.push(m.text());
    }
  });
  await p.goto(server.resolvedUrls.local[0] + "sim.ts?gl2");
  await p.evaluate(async () => {
    document.body.replaceChildren();
    document.body.style.margin = "0";
    const { Game, posts } = await import("/sim.ts"),
      { setup } = await import("/scene.ts");
    const g = new Game(),
      s = await setup(g);
    window.drawCase = ([
      label,
      region,
      site,
      minute,
      yaw,
      rain,
      view = "",
      scale = 1,
    ]) => {
      g.populate(region);
      Object.assign(g, posts[site]);
      g.t = 12;
      g.minute = minute;
      g.yaw = yaw;
      s.resize(scale);
      for (let j = 0; j < 2; j++) {
        g.t += 0.25;
        s.draw(-0.23, site > 0, view, false, rain);
      }
      const c = document.createElement("canvas");
      c.width = 96;
      c.height = 54;
      const ctx = c.getContext("2d");
      ctx.drawImage(s.renderer.domElement, 0, 0, 96, 54);
      const data = ctx.getImageData(0, 27, 96, 26).data;
      return new Set(data).size;
    };
  });
  for (const args of [
    ["sunrise", 0, 0, 330, 0.14, false],
    ["noon", 0, 3, 720, -0.57, false],
    ["rain", 1, 2, 900, 0.32, true],
    ["blue", 9, 5, 1060, -0.6, false],
    ["moon", 0, 0, 1320, 0.31, false],
    ["below", 1, 3, 720, 0, false, "below"],
    ["low", 0, 1, 720, 0.6, false, "", 0.55],
  ]) {
    const n = await p.evaluate((a) => window.drawCase(a), args);
    console.log(args[0], n);
    await p.screenshot({ path: (process.env.PREFIX || "") + args[0] + ".png" });
    assert.ok(n > 30);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
