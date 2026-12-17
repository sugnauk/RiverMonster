import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { port: 5196, host: "127.0.0.1", hmr: false },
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
      vessel,
      yaw,
      rain,
      view = "",
      scale = 1,
    ]) => {
      g.populate(region);
      Object.assign(g, posts[site]);
      g.t = 12;
      g.minute = 505;
      g.tour.vessel = vessel;
      if (view === "chase") g.z -= 18;
      if (label === "landing") {
        g.x += 0.5;
      }
      if (label === "loaded") {
        g.force = g.limit * 0.88;
        g.lift = true;
        g.rig = 2;
        g.reel = true;
      }

      g.yaw = yaw;
      s.resize(scale);
      for (let j = 0; j < 2; j++) {
        g.t += 0.25;
        if (label === "photo-desk") s.interior(-1.85, -4, -Math.PI / 2);
        else if (label === "lodge") s.interior(0, 5, 0);
        else
          s.draw(
            label === "landing" ? -0.38 : -0.23,
            site > 0,
            view,
            false,
            rain,
          );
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
    ["skiff", 0, 1, 0, 0.05, false, "chase"],
    ["canoe", 0, 1, 1, 0.05, false, "chase"],
    ["launch", 0, 1, 2, 0.05, false, "chase"],
    ["landing", 0, 0, 0, 3.17, false],
    ["loaded", 1, 1, 2, 0, false],
    ["photo-desk", 0, 0, 0, 0, false],
    ["lodge", 0, 0, 0, 0, false],
    ["wharf", 0, 0, 0, -1.2, false],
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
