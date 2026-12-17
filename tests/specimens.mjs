import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { port: 5197, host: "127.0.0.1", hmr: false },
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
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(server.resolvedUrls.local[0] + "sim.ts?gl2");
  const png = await page.evaluate(async () => {
    const { setup } = await import("/scene.ts"),
      { Game } = await import("/sim.ts"),
      { specimen } = await import("/fish.ts");
    const { renderer, cam } = await setup(new Game());
    const scene = cam.parent;
    scene.children.slice().forEach((o) => {
      if (!o.isLight && o !== cam) scene.remove(o);
    });
    cam.clear();
    scene.children.forEach((o) => {
      if (o.isHemisphereLight) o.intensity = 2.35;
    });
    scene.fog = null;
    scene.background = scene.children
      .find((o) => o.isLight)
      .color.clone()
      .set(0x102325);
    renderer.setPixelRatio(1);
    renderer.setSize(2400, 2100);
    cam.aspect = 2400 / 2100;
    cam.fov = 30;
    cam.updateProjectionMatrix();
    cam.position.set(0, 0, 5.25 / 2 / Math.tan(Math.PI / 12));
    const list = [];
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 6; j++) {
        const o = specimen(i, j);
        o.group.position.set(j - 2.5, (4.5 - i) * 0.525, 0);
        o.group.rotation.y = 1.48;
        o.group.rotation.z = i === 3 && j === 5 ? 1.45 : -0.12;
        o.group.scale.setScalar(0.92);
        scene.add(o.group);
        list.push(o);
      }
    await Promise.all(
      list.flatMap((o) => {
        const images = [];
        o.group.traverse((m) => {
          if (m.material?.map?.image?.decode)
            images.push(m.material.map.image.decode());
        });
        return images;
      }),
    );
    renderer.render(scene, cam);
    const c = document.createElement("canvas");
    c.width = 2400;
    c.height = 2100;
    const ctx = c.getContext("2d");
    ctx.drawImage(renderer.domElement, 0, 0);
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 6; j++) {
        const data = ctx.getImageData(j * 400, i * 210, 400, 210).data;
        let n = 0;
        for (let p = 0; p < data.length; p += 4) if (data[p] > 60) n++;
        if (n < 800) throw Error("Empty specimen " + i + " " + j);
      }
    return c.toDataURL("image/jpeg", 0.94).split(",")[1];
  });
  const { writeFile } = await import("node:fs/promises");
  await writeFile(
    process.env.SHEET || "specimens.jpg",
    Buffer.from(png, "base64"),
  );
  assert.deepEqual(errors, []);
  console.log("60 specimens rendered");
} finally {
  await browser.close();
  await server.close();
}
