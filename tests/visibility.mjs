import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { port: 5191, host: "127.0.0.1", hmr: false },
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
  const page = await browser.newPage({ viewport: { width: 720, height: 405 } });
  await page.goto(server.resolvedUrls.local[0] + "sim.ts?gl2");
  await page.evaluate(async () => {
    document.body.replaceChildren();
    document.body.style.margin = "0";
    const { Game, posts } = await import("/sim.ts");
    const { setup } = await import("/scene.ts");
    const g = new Game(),
      graphics = await setup(g);
    window.renderFish = (site, phase, aboard, offset, view) => {
      Object.assign(g, posts[site]);
      const f = g.fish.find((f) => f.id === (site === 0 ? "0-0" : site + "-6"));
      Object.assign(f, { x: g.x + offset, z: g.z - 1.48, depth: 0.18 });
      Object.assign(g, {
        phase,
        target: f,
        hook: { x: f.x, z: f.z, depth: f.depth },
        line: 1.6,
        age: 12,
        t: 12,
      });
      graphics.draw(-0.205, aboard, view, false, false);
      if (phase === "land") {
        const [left, right] = graphics.reference();
        const perMetre = (right - left) / f.length;
        window.pixelsPerMetre ??= perMetre;
        if (
          Math.abs(window.pixelsPerMetre - perMetre) > 0.001 ||
          left < 0 ||
          right > 100
        )
          throw Error("Inconsistent inspection scale or cropped fish");
      }
      const c = document.createElement("canvas");
      c.width = 720;
      c.height = 405;
      const ctx = c.getContext("2d");
      ctx.drawImage(graphics.renderer.domElement, 0, 0, c.width, c.height);
      const before = ctx.getImageData(270, 150, 180, 106).data;
      const scene = graphics.cam.parent;
      const model = scene.getObjectByName("fish-" + f.id);
      model.visible = false;
      graphics.renderer.render(scene, graphics.cam);
      ctx.drawImage(graphics.renderer.domElement, 0, 0, c.width, c.height);
      const after = ctx.getImageData(270, 150, 180, 106).data;
      model.visible = true;
      graphics.renderer.render(scene, graphics.cam);
      let changed = 0;
      for (let i = 0; i < before.length; i += 4)
        if (
          Math.abs(before[i] - after[i]) +
            Math.abs(before[i + 1] - after[i + 1]) +
            Math.abs(before[i + 2] - after[i + 2]) >
          10
        )
          changed++;
      return changed;
    };
  });
  for (const [label, site, phase, aboard, x, view] of [
    ["timber", 0, "land", false, 0.6, ""],
    ["fight", 0, "fight", false, 0.6, ""],
    ["post", 0, "land", false, 1.85, ""],
    ["fig", 2, "land", false, 0, ""],
    ["lake", 5, "land", true, 0, ""],
    ["hull", 5, "fight", true, 0, "below"],
  ]) {
    const render = (offset) =>
      page.evaluate(
        (args) => window.renderFish(...args),
        [site, phase, aboard, offset, view],
      );
    const center = await render(x);
    await page.screenshot({
      path: (process.env.PREFIX || "") + label + ".png",
    });
    console.log(label, center);
    assert.ok(center > 100, label + " fish is obscured");
  }
} finally {
  await browser.close();
  await server.close();
}
