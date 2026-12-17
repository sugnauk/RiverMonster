import * as T from "three/webgpu";
import data from "./riverkit.bin?url&inline";
type Part = [string[], number[][], number[][]];
let wood: T.MeshStandardMaterial | undefined;
export function wetWood(wet: number) {
  if (wood) {
    wood.roughness = 0.76 - 0.52 * wet;
    wood.color.setScalar(1 - 0.24 * wet);
  }
}
const templates = new Map<string, T.Group>();
// Material batches keep every fixed assembly down to three draw calls.
const surfaces = [
  new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
  new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.29,
    metalness: 0.45,
  }),
  new T.MeshBasicMaterial({ vertexColors: true }),
];
export const readyKit = (async () => {
  const bytes = Uint8Array.from(atob(data.split(",")[1]), (c) =>
    c.charCodeAt(0),
  );
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  const source: Record<string, Part> = await new Response(stream).json();
  // Tileable wood grain with broken fibres and lighter sun-bleached streaks.
  const plank = document.createElement("canvas");
  plank.width = plank.height = 512;
  const ctx = plank.getContext("2d")!;
  const pixels = ctx.createImageData(512, 512);
  let seed = 425;
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 512; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const u = (x * Math.PI) / 256,
        v = (y * Math.PI) / 256;
      const wave =
        v +
        0.016 * Math.sin(3 * u + 4 * Math.sin(2 * v)) +
        0.009 * Math.cos(7 * u + 6 * v);
      const l =
        211 +
        10 * Math.sin(43 * wave) +
        11 * Math.sin(9 * wave + Math.sin(2 * u)) +
        (25 * seed) / 4294967296 -
        28 * Math.max(0, Math.sin(68 * wave)) ** 12;
      pixels.data.set([l + 4, l, l - 4, 255], 4 * (y * 512 + x));
    }
  ctx.putImageData(pixels, 0, 0);
  const grain = new T.CanvasTexture(plank);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.colorSpace = T.SRGBColorSpace;
  grain.anisotropy = 4;
  const weathered = surfaces[0].clone() as T.MeshStandardMaterial;
  wood = weathered;
  weathered.map = grain;
  weathered.bumpMap = grain;
  weathered.bumpScale = 0.006;
  for (const [name, [palette, points, triangles]] of Object.entries(source)) {
    const object = new T.Group();
    object.name = name;
    const colors = palette.map((c) => new T.Color("#" + c));
    const channels = palette.map((c) =>
      c === "ffca6d"
        ? 2
        : ["60757a", "c0cdca", "ce903f", "ffce71"].includes(c)
          ? 1
          : 0,
    );
    surfaces.forEach((material, index) => {
      const position: number[] = [],
        tints: number[] = [];
      for (const [a, b, c, slot] of triangles) {
        if (channels[slot] !== index) continue;
        const col = colors[slot];
        for (const k of [a, b, c]) {
          position.push(...points[k]);
          tints.push(col.r, col.g, col.b);
        }
      }
      if (!position.length) return;
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(position, 3));
      geo.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
      geo.computeVertexNormals();
      if (
        !index &&
        [
          "Lodge",
          "Market",
          "Dispensary",
          "Landing",
          "Jetty",
          "Gangway",
          "Outpost",
          "Canoe",
          "Counter",
        ].includes(name)
      ) {
        const uv: number[] = [];
        for (let i = 0; i < position.length; i += 3) {
          const [x, y, z] = [position[i], position[i + 1], position[i + 2]];
          const ny = Math.abs(geo.attributes.normal.getY(i / 3));
          uv.push((x + z) * 0.59, ny > 0.55 ? z * 1.53 : y * 1.78);
        }
        geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
        material = weathered;
      }
      object.add(new T.Mesh(geo, material));
    });
    templates.set(name, object);
  }
})();
export function kit(parent: T.Object3D, name: string, x = 0, y = 0, z = 0) {
  const o = templates.get(name)!.clone();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
