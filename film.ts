import { regions, cameraKinds, type Career } from "./atlas.ts";
export function sequence(c: Career, index: number) {
  const info = regions[index],
    e = c.chapters[index];
  const text = [
    info.story,
    info.guide + " • " + info.story,
    info.trace,
    info.scan,
    "Life along the riverbank",
    "The line runs. We follow the fish away from cover.",
    info.legend + "  /  " + info.fish[info.kind] + "  /  " + info.cm + " cm",
    info.answer,
  ];
  return cameraKinds.flatMap((label, j) =>
    e.frames[j]?.length
      ? [{ label, caption: text[j], images: e.frames[j] }]
      : [],
  );
}
export function projection(c: Career, i: number) {
  const slides = sequence(c, i);
  const html = slides
    .map(
      (slide, k) =>
        '<figure class="still" style="--delay:' +
        k * 3 +
        's"><img src="' +
        slide.images[0] +
        '"><figcaption><small>' +
        slide.label.toUpperCase() +
        "</small>" +
        slide.caption +
        "</figcaption></figure>",
    )
    .join("");
  return (
    '<div class="screen" style="--duration:' +
    Math.max(3, slides.length * 3) +
    's">' +
    html +
    "</div>"
  );
}
export function play(c: Career, i: number, root: HTMLElement) {
  const stage = root.querySelector(".screen");
  if (!stage) return;
  const slides = sequence(c, i),
    start = performance.now();
  const nodes = [...stage.querySelectorAll("figure")];
  const animate = () => {
    if (!stage.isConnected) return;
    const t = (performance.now() - start) / 1000;
    const idx = Math.floor(t / 3) % slides.length;
    for (let n = 0; n < nodes.length; n++) {
      const active = n === idx;
      nodes[n].hidden = !active;
      if (active) {
        const img = nodes[n].querySelector("img")!,
          urls = slides[n].images;
        const next =
          urls[
            Math.min(urls.length - 1, Math.floor(((t % 3) * urls.length) / 3))
          ];
        if (img.getAttribute("src") !== next) img.src = next;
      }
    }
    setTimeout(animate, 100);
  };
  animate();
}
export async function exportFilm(c: Career, i: number) {
  if (typeof MediaRecorder === "undefined")
    throw Error("Video recording unavailable");
  const scenes = sequence(c, i),
    canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext("2d")!;
  const frames = await Promise.all(
    scenes.map((s) =>
      Promise.all(
        s.images.map(async (url) => {
          const img = new Image();
          img.src = url;
          await img.decode();
          return img;
        }),
      ),
    ),
  );
  const stream = canvas.captureStream(24);
  const type = ["video/webm;codecs=vp9", "video/webm", "video/mp4"].find((t) =>
    MediaRecorder.isTypeSupported(t),
  );
  if (!type) {
    stream.getTracks().forEach((t) => t.stop());
    throw Error("No video encoder");
  }
  const recorder = new MediaRecorder(stream, { mimeType: type });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  const done = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(Error());
  });
  recorder.start();
  const title = c.series + "    /    " + regions[i].title;
  for (let k = 0; k < scenes.length; k++) {
    const scene = scenes[k],
      images = frames[k];
    for (let n = 0; n < 30; n++) {
      const img = images[Math.floor((n / 30) * images.length)];
      const scale = Math.min(960 / img.width, 540 / img.height);
      ctx.fillStyle = "#0a1c1c";
      ctx.fillRect(0, 0, 960, 540);
      ctx.drawImage(
        img,
        (960 - img.width * scale) / 2,
        (540 - img.height * scale) / 2,
        img.width * scale,
        img.height * scale,
      );
      ctx.fillStyle = "#092320dc";
      ctx.fillRect(0, 405, 960, 135);
      ctx.fillRect(0, 0, 960, 48);
      ctx.fillStyle = "#ffda90";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(title, 30, 30, 890);
      ctx.fillText(scene.label.toUpperCase(), 30, 435);
      ctx.fillStyle = "#fff7de";
      ctx.font = "24px Georgia";
      let line = "",
        y = 468;
      for (const w of scene.caption.split(" ")) {
        if (ctx.measureText(line + w).width > 893) {
          ctx.fillText(line, 30, y);
          line = "";
          y += 27;
        }
        line += w + " ";
      }
      ctx.fillText(line, 30, y);
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  recorder.stop();
  await done;
  stream.getTracks().forEach((t) => t.stop());
  if (!chunks.length) throw Error();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(chunks, { type }));
  link.download =
    "Soundings-" + (i + 1) + (type.includes("mp4") ? ".mp4" : ".webm");
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
