import * as T from "three/webgpu";
import data from "./riverkit.bin?url&inline";
type Part = [string[], number[][], number[][]];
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
