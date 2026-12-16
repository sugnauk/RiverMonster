import * as T from "three/webgpu";
import { regions } from "./atlas.ts";
import { species, type Fish } from "./sim.ts";

let scaleMap: T.CanvasTexture | undefined;
function scales() {
  if (scaleMap) return scaleMap;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#e9e9e9";
  ctx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 35; i++)
    for (let j = -1; j <= 32; j++) {
      const x = 26 * i,
        y = 16 * j + 8 * (i % 2);
      ctx.globalAlpha = Math.min(1, i / 7, (35 - i) / 7) * 0.92;
      const glint = ctx.createLinearGradient(x - 11, y - 6, x + 7, y + 7);
      glint.addColorStop(0, "#777675");
      glint.addColorStop(0.25, "#fffef8");
      glint.addColorStop(0.7, "#d1d7d9");
      glint.addColorStop(1, "#fffffd");
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.ellipse(x, y, 17, 8.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#636965";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  scaleMap = new T.CanvasTexture(canvas);
  scaleMap.colorSpace = T.SRGBColorSpace;
  scaleMap.anisotropy = 4;
  return scaleMap;
}
// A tapered body with offset rows of scales, pale belly and a coloured caudal peduncle.
export function skin(f: Fish, depth: number, region = 0) {
  const geo = new T.BufferGeometry(),
    v: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    index: number[] = [];
  const base = new T.Color(region ? regions[region].color : species[f.kind][1]),
    belly = new T.Color("#f0d7a6"),
    red = new T.Color("#ed6938");
  const rings = 38,
    sides = 26;
  for (let j = 0; j <= rings; j++) {
    const u = j / rings,
      z = -0.41 + 0.84 * u;
    const r =
      Math.pow(Math.sin(u * Math.PI), 0.55) * (0.62 + 0.55 * u) +
      0.16 * (1 - u);
    for (let k = 0; k <= sides; k++) {
      const a = ((k + (j % 2) * 0.48) * Math.PI * 2) / sides,
        y = Math.cos(a);
      uv.push(u, k / sides);
      const wide =
        region === 3
          ? 2.6
          : region === 6
            ? 1.55
            : region === 5
              ? 0.84
              : region
                ? 1
                : [1, 0.92, 0.74, 0.7, 1.12 + 0.34 * u, 1.04][f.kind];
      const head =
        region === 5 && u > 0.78 ? Math.max(0.35, 1 - (u - 0.78) * 5) : 1;
      v.push(
        Math.sin(a) * 0.092 * r * wide * head,
        y * depth * r * head * (!region && f.kind === 4 ? 1 - 0.38 * u : 1) +
          (!region && f.kind === 3
            ? 0.052 * Math.pow(u, 5)
            : 0.012 * Math.sin(u * 5)),
        z,
      );
      const c = base.clone().multiplyScalar(0.48 + 0.65 * (1 - y));
      if (!region) {
        if (f.kind === 4) {
          if (Math.abs(y + 0.24) < 0.17 + 0.05 * Math.cos(u * 16))
            c.set("#ead4a2");
          if (y > 0.12 && Math.sin(k * 17.5 + j * 4.25) > 0.74)
            c.multiplyScalar(0.35);
          if (u < 0.13) c.lerp(red, 0.82);
        }
        if (f.kind === 2 && y < -0.14) c.lerp(red, 0.88);
        if (f.kind === 1 && y < -0.04) c.multiplyScalar(0.37);
        if (f.kind === 3 && j % 3 === 0) c.lerp(new T.Color("#effafa"), 0.46);
        if (f.kind === 0) {
          const eye = Math.hypot((u - 0.14) * 6, y - 0.08);
          if (eye < 0.41) c.set(eye < 0.27 ? "#18160e" : "#ffc64f");
        }
        if (f.kind === 5 && j % 2 === 0 && k % 2 === 1) c.multiplyScalar(0.6);
      }
      if (!region && f.kind === 5 && u < 0.57 && y < 0.8)
        c.lerp(red, (0.57 - u) * 1.4 * (j % 2 ? 0.9 : 0.5));
      if (region === 1 && Math.abs(y) < 0.96 && j > 4 && j < 31 && k % 3 === 0)
        c.multiplyScalar(0.38);
      if (region === 7 && y < 0.3) c.lerp(new T.Color("#fffde7"), 0.4);
      if (
        [3, 4, 5, 6, 8, 9].includes(region) &&
        Math.sin(j * 3.71 + k * 6.814) > 0.77
      )
        c.multiplyScalar(0.38);
      if (region === 9 && u < 0.24) c.lerp(red, 0.65);
      if (region === 8 && j % 6 < 2) c.multiplyScalar(0.52);
      if (f.kind === 0 && [11, 12, 17, 18, 23, 24].includes(j) && y > -0.35)
        c.multiplyScalar(0.13);
      if (f.kind === 3) c.lerp(belly, 0.3);
      c.lerp(belly, Math.max(0, -y - 0.32) * 1.15);
      c.multiplyScalar(
        0.83 + 0.23 * ((k + j) % 2) + 0.1 * Math.sin(k * 17 + j * 15),
      );
      colors.push(...c.toArray());
      if (k < sides && j < rings) {
        const i = j * (sides + 1) + k;
        index.push(
          i,
          i + sides + 1,
          i + 1,
          i + 1,
          i + sides + 1,
          i + sides + 2,
        );
      }
    }
  }
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      map: f.kind === 4 || [2, 3, 4, 6].includes(region) ? null : scales(),
      roughness: 0.26,
      metalness: 0.1,
    }),
  );
}

// Tapered, double-sided membranes with rays along the leading edges.
export function fins(kind: number, deep: number) {
  const group = new T.Group();
  const pos: number[] = [],
    rgb: number[] = [];
  const tint = new T.Color(
    ["#c19637", "#463f34", "#e24023", "#a5cabc", "#ed5625", "#bd5734"][kind],
  );
  function fan(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    n: number,
  ) {
    for (let i = 0; i < n; i++) {
      for (const u of [-1, i / n, (i + 1) / n]) {
        const d =
          u < 0
            ? 0
            : (0.55 + 0.45 * Math.sin(u * Math.PI)) * (1 - 0.15 * (i % 2));
        pos.push(x + w * d, y + h * d, z - l * (u < 0 ? 0 : u));
        rgb.push(
          ...tint
            .clone()
            .multiplyScalar(u < 0 ? 0.42 : i % 2 ? 0.85 : 1.18)
            .toArray(),
        );
      }
    }
  }
  fan(
    0,
    deep * 0.63,
    kind === 5 ? -0.12 : 0.13,
    0,
    deep * 0.77,
    kind === 5 ? 0.26 : 0.41,
    15,
  );
  fan(0, -deep * 0.56, -0.09, 0, -deep * 0.74, 0.26, 10);
  for (const side of [-1, 1])
    fan(side * 0.054, -0.02, 0.16, side * 0.106, -0.068, 0.23, 8);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geo.computeVertexNormals();
  group.add(
    new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true }),
    ),
  );
  return group;
}
