import * as T from "three/webgpu";
import photo from "./crosscut.webp?inline";
export { photo };
export const tigerTexture = new T.TextureLoader()
  .loadAsync(photo)
  .then((tex) => {
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    map = tex;
  });
let map: T.Texture;
// The painting supplies albedo. Elliptical cross sections define the 3D body,
// with matching UVs on both flanks and separately articulated jaw and tail.
export function tiger() {
  const group = new T.Group(),
    jaw = new T.Group(),
    tail = new T.Group();
  const mat = new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    roughness: 0.31,
    metalness: 0.07,
    emissiveMap: map,
    emissive: 0x63605a,
  });
  const ivory = new T.MeshStandardMaterial({
    color: 0xffedbd,
    roughness: 0.28,
  });
  const z = (x: number) => (x - 19) / 1874 - 0.57;
  const y = (h: number) => (403 - h) / 1874;
  function section(parent: T.Group, rows: number[][]) {
    const p: number[] = [],
      uv: number[] = [],
      idx: number[] = [];
    const n = 36;
    rows.forEach(([x, t, b, w], i) => {
      for (let j = 0; j <= n; j++) {
        const a = (j * Math.PI * 2) / n,
          h = (t + b) / 2 - ((b - t) * Math.cos(a)) / 2;
        p.push((Math.sin(a) * w) / 1874, y(h), z(x));
        uv.push(x / 1922, 1 - h / 818);
        const k = i * (n + 1) + j;
        if (i && j < n) idx.push(k - n - 1, k - n, k, k - n, k + 1, k);
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    parent.add(new T.Mesh(g, mat));
  }
  section(group, [
    [184, 367, 383, 2],
    [219, 303, 446, 31],
    [311, 297, 444, 45],
    [450, 269, 465, 68],
    [615, 230, 514, 95],
    [836, 203, 566, 126],
    [1030, 180, 594, 141],
    [1195, 174, 595, 146],
    [1340, 183, 586, 133],
    [1470, 213, 567, 116],
    [1580, 248, 542, 98],
    [1658, 287, 496, 84],
    [1720, 315, 435, 70],
    [1820, 346, 401, 44],
    [1877, 369, 388, 20],
    [1884, 379, 384, 1],
  ]);
  // Jaw hinge is just behind the corner of the mouth.
  section(jaw, [
    [1548, 499, 524, 68],
    [1642, 469, 548, 86],
    [1702, 471, 555, 72],
    [1760, 501, 551, 55],
    [1856, 509, 543, 43],
    [1890, 503, 526, 15],
    [1893, 514, 522, 2],
  ]);
  const tp = new T.Group(),
    jp = new T.Group();
  tp.position.z = z(245);
  tail.position.z = -tp.position.z;
  tp.add(tail);
  jp.position.set(0, y(483), z(1640));
  jaw.position.copy(jp.position).negate();
  jp.add(jaw);
  group.add(tp, jp);
  function fin(parent: T.Group, root: number[], edge: number[][], offset = 0) {
    const p: number[] = [],
      uv: number[] = [];
    for (let i = 1; i < edge.length; i++) {
      for (const [x, h] of [root, edge[i - 1], edge[i]]) {
        p.push(offset * (1 + (root[0] - x) / 700), y(h), z(x));
        uv.push(x / 1922, 1 - h / 818);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    parent.add(new T.Mesh(geo, mat));
  }
  fin(
    tail,
    [251, 371],
    [
      [257, 315],
      [160, 208],
      [66, 145],
      [28, 130],
      [72, 221],
      [146, 363],
      [137, 422],
      [29, 663],
      [96, 625],
      [170, 551],
      [263, 434],
    ],
  );
  fin(
    group,
    [861, 237],
    [
      [757, 224],
      [653, 76],
      [710, 78],
      [804, 98],
      [953, 160],
      [1060, 193],
    ],
  );
  fin(
    group,
    [494, 465],
    [
      [405, 445],
      [318, 564],
      [398, 538],
      [568, 493],
    ],
  );
  fin(
    group,
    [831, 548],
    [
      [756, 540],
      [663, 687],
      [756, 654],
      [939, 579],
    ],
  );
  for (const s of [-1, 1]) {
    fin(
      group,
      [1329, 482],
      [
        [1379, 527],
        [1162, 645],
        [1043, 661],
        [1164, 564],
        [1336, 484],
      ],
      s * 0.081,
    );
    const eye = new T.Mesh(
      new T.SphereGeometry(0.012, 16, 10),
      new T.MeshStandardMaterial({ color: 0x151203, roughness: 0.12 }),
    );
    eye.position.set(0.041 * s, y(342), z(1641));
    group.add(eye);
    for (let i = 0; i < 6; i++) {
      const x = 1724 + i * 29,
        h = 34 + 22 * Math.sin(i * 1.97) ** 2;
      for (const lower of [true, false]) {
        const tooth = new T.Mesh(new T.ConeGeometry(0.005, h / 1874, 9), ivory);
        tooth.position.set(
          s * (0.027 - i * 0.002),
          y(lower ? 493 + i * 3 - h / 2 : 425 - i * 8 + h / 2),
          z(x + (lower ? 10 : 0)),
        );
        tooth.rotation.x = lower ? -0.12 : Math.PI + 0.17;
        (lower ? jaw : group).add(tooth);
      }
    }
  }
  function pose(t: number, kick: number, land: boolean) {
    tp.rotation.y = kick * (land ? 0.065 : 0.45);
    jp.rotation.x = (land ? 0.025 : 0.07) * Math.sin(t * 4) - 0.035;
  }
  return { group, pose };
}
