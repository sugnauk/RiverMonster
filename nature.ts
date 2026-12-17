import { wetWood } from "./riverkit.ts";
import * as T from "three/webgpu";
import src from "./nature.webp?inline";
import { river, width, type Game } from "./sim.ts";
import { roll } from "./atlas.ts";
const planes = [0, Math.PI / 2].map((a) =>
  new T.PlaneGeometry(2, 2).rotateX(-0.23).rotateY(a).toNonIndexed(),
);
export const crown = new T.BufferGeometry();
for (const attr of ["position", "normal", "uv"]) {
  crown.setAttribute(
    attr,
    new T.Float32BufferAttribute(
      planes.flatMap((p) => Array.from(p.getAttribute(attr).array)),
      attr === "uv" ? 2 : 3,
    ),
  );
}
export const foliage = new T.MeshStandardMaterial({
  alphaTest: 0.49,
  side: T.DoubleSide,
});
export const mud = new T.MeshStandardMaterial({ side: T.DoubleSide });
export const sand = mud.clone(),
  stone = mud.clone();
const image = new Image();
image.src = src;
export const textures = image.decode().then(() => {
  [mud, sand, stone, foliage].forEach((mat, i) => {
    const c = document.createElement("canvas"),
      n = (c.width = c.height = Math.floor(image.width / 2) - 6);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(
      image,
      (i % 2) * (n + 6) + 3,
      (i >> 1) * (n + 6) + 3,
      n,
      n,
      0,
      0,
      n,
      n,
    );
    if (i === 3) {
      const data = ctx.getImageData(0, 0, n, n),
        d = data.data;
      for (let j = 0; j < d.length; j += 4) {
        if (d[j + 2] > d[j + 1] * 1.05 && d[j] > d[j + 1] * 1.1) {
          d[j] = 38;
          d[j + 1] = 60;
          d[j + 2] = 21;
          d[j + 3] = 0;
        }
      }
      ctx.putImageData(data, 0, 0);
    }
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = i === 3 ? 1 : 2;
    map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
    mat.map = map;
    if (i !== 3) {
      mat.bumpMap = map;
      mat.bumpScale = i === 2 ? 0.18 : 0.035;
    }
  });
});
function vapour() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext("2d")!;
  for (let i = 0; i < 420; i++) {
    const a = roll(i + 10) * 6.283,
      r = Math.sqrt(roll(i + 605)),
      x = 256 + 190 * r * Math.cos(a),
      y = 100 + 52 * r * Math.sin(a),
      s = 10 + 32 * roll(i + 905);
    const p = ctx.createRadialGradient(x, y, 0, x, y, s);
    p.addColorStop(0, "rgba(255,255,255,.38)");
    p.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = p;
    ctx.fillRect(x - s, y - s, 2 * s, 2 * s);
  }
  return new T.CanvasTexture(c);
}
export function nature(scene: T.Scene) {
  const strip = new T.Group();
  scene.add(strip);
  const roots = new T.InstancedMesh(
    new T.CylinderGeometry(0.56, 1, 1, 7),
    new T.MeshStandardMaterial({ color: 0x493424, map: stone.map }),
    3200,
  );
  const shrubs = new T.InstancedMesh(crown, foliage, 1300);
  roots.count = shrubs.count = 0;
  strip.add(roots, shrubs);
  const obj = new T.Object3D(),
    axis = new T.Vector3(0, 1, 0);
  for (const side of [-1, 1]) {
    for (let start = -1040; start < 80; start += 40) {
      const geo = new T.PlaneGeometry(1, 1, 7, 40),
        p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const z = start + Math.floor(i / 8),
          u = i % 8,
          x =
            river(z) +
            side * (width(z) - 3 + u * 1.12 + 0.33 * Math.sin(0.63 * z));
        p.setXYZ(
          i,
          x,
          [-0.65, -0.08, 0.12, 0.32, 0.61, 0.8, 0.93, 0.91][u] +
            0.085 * Math.sin(z * 1.77 + u),
          z,
        );
        geo.attributes.uv.setXY(i, u * 0.35, z * 0.32);
      }
      geo.computeVertexNormals();
      const shore = new T.Mesh(
        geo,
        start === -200 || start === -160 ? sand : mud,
      );
      shore.receiveShadow = true;
      strip.add(shore);
    }
    for (let z = -1030; z < 48; z += 2) {
      const x = river(z) + side * width(z);
      if (Math.abs(z + 165) < 29) continue;
      obj.position.set(x + side * roll(z + 1637) * 2, 1.05, z);
      obj.rotation.set(0, z * 7.9, 0.26 * Math.cos(z));
      obj.scale.setScalar(0.68 + roll(z + 1412) * 1.3);
      obj.updateMatrix();
      shrubs.setMatrixAt(shrubs.count++, obj.matrix);
      if (z % 10) continue;
      for (let k = -1; k <= 1; k++) {
        let a = new T.Vector3(x + side, 1.55, z);
        for (let j = 1; j <= 4; j++) {
          const b = new T.Vector3(
            x + side * (1 - j * 0.87),
            [0, 1.08, 0.43, 0.28, -0.11][j],
            z + 0.52 * k * j + 0.23 * Math.sin(j + z),
          );
          const v = b.clone().sub(a);
          obj.position.lerpVectors(a, b, 0.5);
          obj.scale.set(0.29 - j * 0.052, v.length() + 0.085, 0.28 - j * 0.05);
          obj.quaternion.setFromUnitVectors(axis, v.normalize());
          obj.updateMatrix();
          roots.setMatrixAt(roots.count++, obj.matrix);
          a = b;
        }
      }
    }
  }
  const cloud = vapour();
  const layers = Array.from({ length: 34 }, (_, i) => {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: cloud,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    scene.add(s);
    s.scale.set(i < 14 ? 118 : 34, i < 14 ? 36 : 4, 1);
    return s;
  });
  const falls = new T.Group();
  scene.add(falls);
  const spray = document.createElement("canvas");
  spray.width = spray.height = 512;
  const brush = spray.getContext("2d")!;
  for (let i = 0; i < 6400; i++) {
    brush.fillStyle = "rgba(215,239,242," + (0.05 + roll(i) * 0.27) + ")";
    const x = roll(i + 500) * 512,
      y = roll(i + 6600) * 512,
      h = 6 + roll(i + 13550) * 98;
    for (const off of [0, -512])
      brush.fillRect(x, y + off, 0.4 + roll(i + 80) * 3, h);
  }
  const streaks = new T.CanvasTexture(spray);
  streaks.wrapT = T.RepeatWrapping;
  const water = new T.MeshBasicMaterial({
    map: streaks,
    transparent: true,
    opacity: 0.83,
    depthWrite: false,
    side: T.DoubleSide,
  });
  for (let i = -1; i <= 1; i++) {
    const cliff = new T.Mesh(new T.DodecahedronGeometry(1, 2), stone);
    cliff.scale.set(i ? 4 : 5, i ? 5 : 3.3, 3.8);
    cliff.position.set(i ? 2.45 : 4.7, i ? 2.4 : 2.55, i * 4.9);
    falls.add(cliff);
  }
  const lip = new T.Mesh(new T.DodecahedronGeometry(1, 1), stone);
  lip.scale.set(3.9, 0.85, 3.6);
  lip.position.set(3.25, 4.36, 0);
  falls.add(lip);
  for (let k = 0; k < 2; k++) {
    const geo = new T.PlaneGeometry(4, 5.6, 32, 18);
    const p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const u = Math.floor(j / 33) / 18,
        v = j % 33;
      p.setXYZ(
        j,
        0.52 - 2.95 * u - 0.18 * k + 0.16 * Math.sin(v * 1.7 + k),
        5.24 - 5.45 * u * u,
        0.125 * (v - 16) * (1 + 0.24 * u),
      );
    }
    falls.add(new T.Mesh(geo, water));
  }
  const foam = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: cloud,
      transparent: true,
      depthWrite: false,
      opacity: 0.28,
      side: T.DoubleSide,
    }),
    170,
  );
  falls.add(foam);
  foam.frustumCulled = false;
  let last = 0;
  let wet = 0;
  return (
    g: Game,
    cam: T.Camera,
    rain: boolean,
    hidden: boolean,
    town: boolean,
  ) => {
    const dt = Math.max(0, Math.min(0.2, g.t - last));
    last = g.t;
    wet = T.MathUtils.damp(wet, rain ? 1 : 0, rain ? 0.83 : 0.092, dt);
    wetWood(wet);
    for (const m of [stone, mud, sand, foliage]) {
      m.roughness = 0.91 - 0.64 * wet;
      m.color.setScalar(1 - 0.32 * wet);
    }
    strip.visible = !hidden && !town;
    const dawn = Math.exp(-((g.hour - 5.8) ** 2) / 3.3);
    layers.forEach((s, i) => {
      const high = i < 14;
      s.visible = !hidden && (high || (!town && dawn > 0.025));
      if (!s.visible) return;
      const a = i * 2.4 + g.t * 0.003;
      if (high)
        s.position.set(
          cam.position.x + 132 * Math.cos(a),
          28 + 12 * Math.sin(i * 66),
          cam.position.z + 132 * Math.sin(a),
        );
      else
        s.position.set(
          river(g.z) + 18 * Math.sin(a * 4),
          1.2 + 0.49 * Math.cos(i),
          g.z - 6 * i + 57 + Math.sin(g.t * 0.06 + i) * 3,
        );
      s.material.color.setScalar(
        (g.hour < 4.8 || g.hour > 19 ? 0.085 : 1) *
          (high && rain ? 0.43 : 0.95),
      );
      s.material.opacity = high
        ? (rain ? 0.72 : 0.36) + 0.12 * Math.sin(a + g.t * 0.05)
        : dawn * 0.23;
    });
    const z = Math.round((g.z + 25) / 160) * 160 - 25;
    falls.visible =
      strip.visible &&
      ["rapids", "gorge", "alpine"].includes(g.local.biome) &&
      Math.abs(g.z - z) < 76;
    if (falls.visible) {
      streaks.offset.y = g.t * 0.93;
      falls.position.set(river(z) + width(z) - 1.4, 0, z);
      for (let i = 0; i < foam.count; i++) {
        const u = (g.t * (0.68 + roll(i) * 0.27) + roll(2 * i + 333)) % 1;
        if (i < 90) {
          obj.position.set(
            -2.1 - 1.7 * u,
            0.09 + Math.sin(Math.PI * u) * (0.4 + roll(i) * 0.79),
            4 * roll(i + 11) - 2,
          );
          obj.scale.set(1.39, 0.87 * (1 - u), 1);
        } else {
          obj.position.set(
            -1.85 - u * 6,
            0.08 + 0.14 * Math.sin(u * 19 + i),
            roll(i + 17) * 5 - 2 + u * 5,
          );
          obj.scale.set(1.52, 0.56, 1);
        }
        if (i < 90) obj.quaternion.copy(cam.quaternion);
        else obj.rotation.set(-Math.PI / 2, 0, 0.7 + roll(i) * 1.13);
        obj.updateMatrix();
        foam.setMatrixAt(i, obj.matrix);
      }
      foam.instanceMatrix.needsUpdate = true;
    }
  };
}
