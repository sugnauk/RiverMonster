import * as T from "three/webgpu";

// Periodic height field. Central differences keep slopes continuous at tile edges.
export function rippleMap() {
  const size = 256,
    h = new Float32Array(size * size),
    data = new Uint8Array(h.length * 4);
  let seed = 197;
  const smooth = (x: number) => x * x * (3 - 2 * x);
  for (const n of [4, 8, 16, 32, 64]) {
    const lattice = Float32Array.from(
      { length: n * n },
      () =>
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 -
        0.5,
    );
    const at = (x: number, y: number) => lattice[(x % n) + (y % n) * n];
    for (let i = 0; i < h.length; i++) {
      const u = ((i % size) * n) / size,
        v = (Math.floor(i / size) * n) / size,
        x = Math.floor(u),
        y = Math.floor(v);
      const row = (j: number) =>
        T.MathUtils.lerp(at(x, j), at(x + 1, j), smooth(u - x));
      h[i] += (T.MathUtils.lerp(row(y), row(y + 1), smooth(v - y)) * 4) / n;
    }
  }
  const byte = (x: number) => Math.max(0, Math.min(255, 128 + x));
  for (let i = 0; i < h.length; i++) {
    const x = i % size,
      y = i - x;
    data[i * 4] = byte(
      (h[y + ((x + 1) % size)] - h[y + ((x + 255) % size)]) * 1500,
    );
    data[i * 4 + 1] = byte(
      (h[(i + size) % h.length] - h[(i + h.length - size) % h.length]) * 1500,
    );
    data[i * 4 + 2] = byte(h[i] * 190);
    data[i * 4 + 3] = 255;
  }
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}
