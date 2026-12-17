import * as T from "three/webgpu";
import { tiger, tigerTexture } from "./tiger.ts";
import a from "./plates0.webp?inline";
import b from "./plates1.webp?inline";
import c from "./plates2.webp?inline";
import d from "./plates3.webp?inline";
import e from "./plates4.webp?inline";

// Separators in the original specimen sheets. Each column is a river.
const cuts = [
  [0, 209, 446, 675, 850, 1068, 1254],
  [0, 211, 446, 648, 864, 1049, 1254],
  [0, 188, 426, 635, 830, 1024, 1254],
  [0, 190, 430, 631, 843, 1024, 1254],
  [0, 216, 462, 681, 858, 1083, 1254],
  [0, 217, 447, 700, 862, 1083, 1254],
  [0, 222, 448, 661, 860, 1046, 1254],
  [0, 223, 468, 662, 871, 1039, 1254],
  [0, 220, 431, 644, 854, 1035, 1254],
  [0, 201, 430, 635, 868, 1036, 1254],
];
const sheets = [a, b, c, d, e].map((src) => {
  const im = new Image();
  im.src = src;
  return im;
});
export const readyFish = Promise.all([
  tigerTexture,
  ...sheets.map((im) => im.decode()),
]);
const cache = new Map<number, ReturnType<typeof sculpt>>();
const skins = new Map<string, T.MeshStandardMaterial>();

function sculpt(region: number, kind: number) {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d")!;
  const top = cuts[region][kind],
    w = (canvas.width = 627),
    h = (canvas.height = cuts[region][kind + 1] - top);
  ctx.drawImage(sheets[region >> 1], -(region % 2) * w, -top);
  const img = ctx.getImageData(0, 0, w, h),
    pixels = img.data;
  // Keep internal silver highlights. Only key out paper connected to the outside.
  const stack: number[] = [],
    mask = new Uint8Array(w * h);
  function visit(i: number) {
    if (i < 0 || i >= mask.length || mask[i]) return;
    const j = i * 4;
    if (Math.min(pixels[j], pixels[j + 1], pixels[j + 2]) > 225) {
      mask[i] = 1;
      stack.push(i);
    }
  }
  for (let x = 0; x < w; x++) {
    visit(x);
    visit(x + w * (h - 1));
  }
  for (let y = 0; y < h; y++) {
    visit(y * w);
    visit(y * w + w - 1);
  }
  while (stack.length) {
    const i = stack.pop()!;
    visit(i + 1);
    visit(i - 1);
    visit(i + w);
    visit(i - w);
  }
  // Exclude disconnected pieces along the edge of adjoining cells.
  const labels = new Int32Array(mask.length);
  let label = 0,
    best = 0,
    max = 0;
  for (let start = 0; start < mask.length; start++) {
    if (mask[start] || labels[start]) continue;
    labels[start] = ++label;
    let area = 0;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop()!;
      area++;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const k = i + dy * w + dx;
          if (mask[k] === 0 && !labels[k]) {
            labels[k] = label;
            stack.push(k);
          }
        }
    }
    if (area > max) {
      best = label;
      max = area;
    }
  }
  for (let i = 0; i < mask.length; i++) mask[i] = Number(labels[i] !== best);
  let l = w,
    r = 0,
    mid = 0,
    count = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) {
      pixels[i * 4 + 3] = 0;
      continue;
    }
    const x = i % w;
    l = Math.min(x, l);
    r = Math.max(x, r);
    mid += Math.floor(i / w);
    count++;
  }
  mid /= count;
  ctx.putImageData(img, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  // Estimate thickness from the distance to the contour. Thin fin rays and
  // barbels remain narrow, while the head and trunk have rounded cross sections.
  const nx = 111,
    ny = Math.ceil((h * nx) / w),
    size = nx * ny;
  const depth = new Float32Array(size);
  for (let j = 1; j < ny - 1; j++)
    for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i;
      if (
        !mask[
          Math.round((j * (h - 1)) / (ny - 1)) * w +
            Math.round((i * (w - 1)) / (nx - 1))
        ]
      )
        depth[k] = Math.min(
          depth[k - 1] + 1,
          depth[k - nx] + 1,
          depth[k - nx - 1] + 1.414,
          depth[k - nx + 1] + 1.414,
        );
    }
  for (let k = size - nx - 2; k > nx; k--)
    if (depth[k])
      depth[k] = Math.min(
        depth[k],
        depth[k + 1] + 1,
        depth[k + nx] + 1,
        depth[k + nx + 1] + 1.414,
        depth[k + nx - 1] + 1.414,
      );
  const ray = region === 3 && kind === 5;
  const radius = Math.max(...depth);
  for (let n = 0; n < 6; n++) {
    const prev = depth.slice();
    for (let k = nx + 1; k < size - nx - 1; k++)
      if (prev[k])
        depth[k] =
          (prev[k] * 2 +
            prev[k - 1] +
            prev[k + 1] +
            prev[k + nx] +
            prev[k - nx]) /
          6;
  }
  const data: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    bend: number[] = [];
  const span = r - l;
  const breadth = ray
    ? 0.046
    : Math.min(0.102, (radius / nx) * 0.78) * (kind === 4 ? 1.2 : 1);
  for (const side of [1, -1])
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const u = i / (nx - 1),
          v = j / (ny - 1),
          t = (u * (w - 1) - l) / span;
        const k = j * nx + i,
          f = depth[k] / radius;
        const width =
          side *
          breadth *
          Math.sqrt(f * (2 - f)) *
          (ray ? 1 : 1 - 0.82 * T.MathUtils.smoothstep(t, 0.56, 0.88));
        const height = ((mid - v * (h - 1)) / span) * (ray ? 1.28 : 1);
        data.push(ray ? -height : width, ray ? width : height, 0.5 - t);
        uv.push(u, 1 - v);
        const wave = Math.max(0, t - 0.37) ** 2;
        bend.push(wave * 0.35, ray ? Math.abs(height) ** 2 * 1.5 : 0, 0);
        if (i && j) {
          const q = k + (side === 1 ? 0 : size);
          if (side === 1)
            indices.push(q - nx - 1, q, q - nx, q - nx - 1, q - 1, q);
          else indices.push(q - nx - 1, q - nx, q, q - nx - 1, q, q - 1);
        }
      }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(data, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = [new T.Float32BufferAttribute(bend, 3)];
  return { map, geo, canvas };
}

export function specimen(region: number, kind: number, form = "") {
  if (region === 1 && kind === 5) return tiger();
  const id = region * 6 + kind;
  if (!cache.has(id)) cache.set(id, sculpt(region, kind));
  const { geo, canvas, map } = cache.get(id)!;
  const variant = [
    "Scarred",
    "Piebald",
    "Old gold",
    "Albino",
    "Melanistic",
  ].includes(form)
    ? form
    : "";
  const key = id + variant;
  if (!skins.has(key)) {
    let skin: T.Texture = map;
    if (variant) {
      const out = document.createElement("canvas");
      out.width = canvas.width;
      out.height = canvas.height;
      const brush = out.getContext("2d")!;
      brush.drawImage(canvas, 0, 0);
      brush.globalCompositeOperation = "source-atop";
      brush.fillStyle =
        (
          {
            "Old gold": "#ffaf287d",
            Albino: "#ffe1d3bc",
            Melanistic: "#090f1ad9",
          } as Record<string, string>
        )[variant] ?? "#ffefdbc4";
      if (variant === "Scarred") {
        brush.transform(1, 0, -0.43, 1, 70, 0);
        for (let j = 0; j < 3; j++)
          brush.fillRect(200 + j * 15, 70, 5, 73 - j * 8);
      } else if (variant === "Piebald") {
        for (let j = 0; j < 8; j++) {
          brush.beginPath();
          brush.ellipse(
            149 + j * 56,
            100 + 65 * Math.sin(j * 4),
            27,
            53,
            0.52,
            0,
            7,
          );
          brush.fill();
        }
      } else brush.fillRect(0, 0, out.width, out.height);
      skin = new T.CanvasTexture(out);
      skin.colorSpace = T.SRGBColorSpace;
      skin.anisotropy = 4;
    }
    skins.set(
      key,
      new T.MeshStandardMaterial({
        map: skin,
        alphaTest: 0.5,
        roughness: 0.34,
        metalness: 0.08,
        emissiveMap: skin,
        emissive: 0x686460,
      }),
    );
  }
  const body = new T.Mesh(geo, skins.get(key)!);
  body.userData.sharedFish = true;
  const group = new T.Group();
  group.add(body);
  return {
    group,
    pose(t: number, kick: number, land: boolean) {
      body.morphTargetInfluences![0] = kick * (land ? 0.11 : 1);
    },
  };
}
