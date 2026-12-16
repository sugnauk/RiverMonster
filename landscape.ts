import * as T from "three/webgpu";
import { Game, river, width, posts, dist, type Point } from "./sim.ts";
import { regions, stations, roll } from "./atlas.ts";
import { tags } from "./tracking.ts";
import { fins, skin } from "./fish.ts";
const box = new T.BoxGeometry(),
  rock = new T.DodecahedronGeometry(),
  cone = new T.ConeGeometry(1, 1, 9),
  pole = new T.CylinderGeometry(1, 1, 1, 8);
const shared = new Map<string, T.MeshStandardMaterial>();
function prop(
  group: T.Object3D,
  geo: T.BufferGeometry,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  angle = 0,
) {
  if (!shared.has(color))
    shared.set(color, new T.MeshStandardMaterial({ color }));
  const o = new T.Mesh(geo, shared.get(color)!);
  o.scale.set(w, h, d);
  o.position.set(x, y, z);
  o.rotation.y = angle;
  group.add(o);
  return o;
}
function sign(
  parent: T.Object3D,
  str: string,
  x: number,
  y: number,
  z: number,
  angle: number,
  w = 3,
) {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 104;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#132f30";
  ctx.fillRect(0, 0, 640, 104);
  ctx.strokeStyle = "#debb78";
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 632, 96);
  ctx.font = "bold 42px Georgia";
  ctx.fillStyle = "#ffe2a3";
  ctx.textAlign = "center";
  ctx.fillText(str, 320, 67, 610);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const o = new T.Mesh(
    new T.PlaneGeometry(w, (w * 104) / 640),
    new T.MeshBasicMaterial({ map }),
  );
  o.position.set(x, y, z);
  o.rotation.y = angle;
  parent.add(o);
}
export function bars(i: number) {
  return Array.from({ length: 6 }, (_, k) => {
    const z = posts[k].z - 57 - ((i * 7 + k * 13) % 44);
    return {
      x: river(z) + (k % 2 ? -1 : 1) * (width(z) - 10),
      z,
      r: 4 + ((i + k) % 4),
    };
  });
}
export function obstruction(g: Game, p: Point) {
  if (!g.pursuit || g.event === 2) return false;
  return bars(g.tour.region).some(
    (b) => dist(p, b) < b.r + (g.event === 3 ? 4 : 1),
  );
}
export function terrain(scene: T.Scene, boat: T.Group) {
  const ground = new T.Group(),
    details = new T.Group();
  scene.add(ground, details);
  const patches = new T.Group();
  details.add(patches);
  const shingle = new T.Group();
  details.add(shingle);
  const signs = new T.Group();
  details.add(signs);
  const camp = new T.Group();
  details.add(camp);
  prop(camp, cone, "#c37831", 0, 1.7, 0, 2.6, 2.8, 2.6);
  prop(camp, box, "#413224", 1, 1.1, 0, 1.2, 1.45, 1.1);
  prop(camp, pole, "#6f4123", 0, 3, 0, 0.06, 4, 0.06);
  prop(camp, box, "#ffc860", 0.55, 4.6, 0, 1.1, 0.55, 0.05);
  const bird = new T.Group();
  details.add(bird);
  prop(bird, rock, "#ebebdc", 0, 0, 0, 0.33, 0.25, 0.68);
  prop(bird, pole, "#efeedd", 0, 0.21, -0.52, 0.115, 0.6, 0.115).rotation.x =
    -0.65;
  prop(bird, rock, "#ffb74a", 0, 0.45, -1, 0.08, 0.09, 0.32);
  const wings = [-1, 1].map((k) => {
    const group = new T.Group();
    bird.add(group);
    prop(group, rock, "#ede5cb", k * 0.72, 0, 0, 0.94, 0.095, 0.38);
    prop(group, rock, "#284455", k * 1.43, 0, 0, 0.52, 0.057, 0.26);
    return group;
  });
  const cargo = prop(boat, box, "#996632", 0.59, 0.41, -1.05, 0.51, 0.42, 0.59);
  prop(boat, box, "#473827", 0.59, 0.65, -1.05, 0.54, 0.07, 0.61);
  prop(boat, box, "#c89351", -0.75, 0.47, -0.84, 0.09, 0.08, 2.7);
  const canopy = prop(boat, box, "#da9d51", 0, 2.34, 1.34, 2.4, 0.085, 2.15);
  const rails = [-1, 1].map((k) =>
    prop(boat, pole, "#344544", k * 0.87, 1.4, 1.34, 0.043, 1.9, 0.043),
  );
  const proof = Array.from({ length: 3 }, (_, i) => {
    const root = new T.Group();
    details.add(root);
    prop(root, pole, "#4f3924", 0, 0.53, 0, 0.07, 1.5, 0.07);
    prop(root, box, "#ffb644", 0, 1.14, 0, 0.52, 0.31, 0.18);
    if (i === 0) {
      for (let n = 0; n <= 8; n++) {
        prop(root, box, "#a28d65", n * 0.16, 0.49, 0, 0.016, 0.9, 0.02);
        prop(root, box, "#ae996b", 0.64, 0.12 + n * 0.1, 0, 1.28, 0.014, 0.02);
      }
    } else if (i === 1) {
      prop(root, pole, "#c65b29", 0, 1, 0, 0.035, 2, 0.035).rotation.z = -0.7;
      prop(root, rock, "#ead397", -0.35, 0.35, 0, 0.25, 0.28, 0.18);
    } else prop(root, box, "#18373c", 0, 0.7, 0, 0.44, 0.33, 0.4);
    return root;
  });
  const guide = new T.Group();
  details.add(guide);
  const face = "#9b6442",
    cloth = "#ca753d";
  prop(guide, rock, face, 0, 1.55, 0, 0.157, 0.21, 0.16);
  prop(guide, pole, "#d0ae64", 0, 1.715, 0, 0.34, 0.038, 0.34);
  prop(guide, pole, "#bc8946", 0, 1.792, 0, 0.19, 0.136, 0.19);
  prop(guide, pole, "#33443e", 0, 1.747, 0, 0.192, 0.047, 0.192);
  const shirt = prop(guide, rock, cloth, 0, 1.071, 0, 0.28, 0.39, 0.185);
  prop(guide, box, "#364339", 0, 1.1, 0.165, 0.17, 0.17, 0.064);
  prop(guide, pole, "#273033", 0, 1.1, 0.198, 0.059, 0.076, 0.059).rotation.x =
    Math.PI / 2;
  const hands: T.Mesh[] = [];
  for (const side of [-1, 1]) {
    prop(
      guide,
      rock,
      "#28251f",
      side * 0.065,
      1.57,
      0.145,
      0.022,
      0.014,
      0.012,
    );
    prop(guide, rock, "#3e5046", side * 0.114, 0.48, 0, 0.133, 0.475, 0.132);
    prop(
      guide,
      rock,
      "#382e23",
      side * 0.12,
      0.075,
      0.039,
      0.119,
      0.095,
      0.195,
    );
    prop(guide, rock, cloth, side * 0.268, 1.22, 0, 0.108, 0.18, 0.106);
    const hand = prop(
      guide,
      rock,
      face,
      side * 0.3,
      1,
      0.071,
      0.084,
      0.214,
      0.081,
    );
    hand.rotation.x = -0.31;
    hands.push(hand);
  }
  guide.position.set(1.1, 0.48, 1.15);
  guide.rotation.y = -2.38;
  const instances = new Map<string, T.InstancedMesh>();
  const put = (
    geo: T.BufferGeometry,
    col: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rz = 0,
  ) => {
    const chunk = Math.floor(z / 100),
      key = geo.uuid + chunk;
    let m = instances.get(key);
    if (!m) {
      m = new T.InstancedMesh(geo, new T.MeshLambertMaterial(), 1200);
      m.count = 0;
      m.frustumCulled = false;
      instances.set(key, m);
      m.userData.center = chunk * 100 + 50;
      patches.add(m);
    }
    const o = new T.Object3D();
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.set(0, ry, rz);
    o.updateMatrix();
    m.setMatrixAt(m.count, o.matrix);
    m.setColorAt(m.count++, new T.Color(col));
  };
  let region = -1;
  function rebuild(g: Game) {
    region = g.tour.region;
    const { biome, green, sites } = g.local;
    for (const m of instances.values()) m.count = 0;
    for (const o of signs.children as T.Mesh<
      T.PlaneGeometry,
      T.MeshBasicMaterial
    >[]) {
      o.geometry.dispose();
      o.material.map?.dispose();
      o.material.dispose();
    }
    signs.clear();
    shingle.clear();
    for (const [i, p] of posts.entries()) {
      sign(signs, sites[i], p.x - 5, 1.45, p.z + 1.72, Math.PI, 3.2);
    }
    for (const b of bars(region))
      prop(
        shingle,
        rock,
        biome === "alpine" ? "#989b96" : "#ae9566",
        b.x,
        -0.48,
        b.z,
        b.r,
        1.1,
        b.r,
      );
    let n = region * 7357 + 66;
    const rand = () => roll(++n);
    if (region)
      for (let z = 36; z > -1030; z -= 4)
        for (const side of [-1, 1]) {
          const x = river(z) + side * width(z),
            a = x + side * (4 + rand() * 8),
            h = 4 + rand() * 12;
          put(
            box,
            biome === "alpine" ? "#8a9789" : "#6b633f",
            x + side * 28,
            -1,
            z,
            57,
            3.05,
            5,
          );
          put(
            rock,
            "#706956",
            x + side * 1,
            0.64,
            z,
            1.3 + rand(),
            rand() * 1.9,
            2.6,
            rand(),
          );
          if (["gorge", "rapids", "alpine", "ruins"].includes(biome)) {
            const high = biome === "gorge" ? 36 : biome === "alpine" ? 26 : 10;
            put(
              rock,
              biome === "ruins" ? "#a6845b" : "#656c70",
              a + side * 14,
              2,
              z,
              15,
              high * (0.35 + rand()),
              11,
              rand(),
            );
            if (biome === "alpine") {
              put(cone, "#c9dfed", a + side * 32, 24, z, 17, 23, 21);
              for (let j = 0; j < 3; j++)
                put(
                  cone,
                  green,
                  a,
                  h * 0.42 + j * 2,
                  z,
                  3.2 - j * 0.6,
                  h * 0.66,
                  3 - j * 0.6,
                );
            } else if (biome === "ruins" && z % 12 === 0) {
              put(box, "#c0ab81", x + side * 3, 2, z, 3, h * 0.63, 3);
              put(box, "#e2ce9c", x + side * 3, 2 + h * 0.315, z, 4, 0.55, 4);
            } else if (biome === "rapids")
              put(rock, "#a9c1bd", x - side * 0.7, 0.17, z, 1.5, 0.23, 2.4);
            continue;
          }
          if (biome === "terrace")
            for (let j = 0; j < 4; j++)
              put(
                box,
                j % 2 ? "#7c9738" : "#afad50",
                a + side * (4 + j * 6),
                j * 1.7,
                z,
                9,
                2.3,
                6,
              );
          put(pole, "#55402b", a, h * 0.41, z, 0.34, h, 0.34, 0, 0.05);
          for (let j = 0; j < 5; j++)
            put(
              rock,
              j % 2 ? green : "#355635",
              a + rand() * 5 - 2,
              h * (0.58 + rand() * 0.42),
              z + rand() * 3,
              2 + rand() * 3,
              1.4 + rand() * 2,
              3,
              rand(),
            );
          if (biome === "bayou" || biome === "fern")
            for (let j = 0; j < 4; j++)
              put(pole, green, x + side * j, h * 0.4, z, 0.1, h * 0.48, 0.12);
          if (biome === "mangrove" || biome === "fern")
            for (let j = -2; j < 3; j++)
              put(
                pole,
                "#5e4030",
                x + side * 1,
                1.2,
                z + j * 0.64,
                0.15,
                4,
                0.15,
                j,
                j * 0.38,
              );
          if (biome === "lotus" || biome === "mangrove")
            for (let j = 0; j < 5; j++) {
              put(
                rock,
                green,
                x - side * (2 + rand() * 4),
                0.05,
                z + j,
                0.56,
                0.03,
                0.39,
              );
              if (j === 0)
                put(rock, "#eeaabb", x - side * 3, 0.16, z, 0.19, 0.13, 0.21);
            }
        }
    for (const b of instances.values()) {
      b.instanceMatrix.needsUpdate = true;
      if (b.instanceColor) b.instanceColor.needsUpdate = true;
    }
  }
  return (g: Game, hide: boolean) => {
    if (region !== g.tour.region) rebuild(g);
    details.visible = !hide;
    patches.visible = !!region;
    for (const m of instances.values())
      m.visible = Math.abs(g.z - m.userData.center) < 202;
    guide.visible = g.pursuit && dist(g, posts[0]) < 28;
    shirt.material.color.set(
      ["#bf6640", "#577c89", "#b38239", "#cc6243", "#739986"][region % 5],
    );
    hands[0].rotation.x = -0.38 + 0.19 * Math.sin(g.t * 2);
    const e = g.tour.current;
    signs.visible = g.pursuit;
    shingle.visible = g.pursuit && g.event !== 2;
    shingle.children.forEach((m, i) => {
      const r = 4 + ((region + i) % 4) + (g.event === 3 ? 3 : 0);
      m.scale.set(r, g.event === 3 ? 2 : 1.1, r);
    });
    camp.visible = e.camp >= 0;
    if (camp.visible) {
      const p = posts[e.camp];
      camp.position.set(p.x - width(p.z) + 3, 0, p.z + 2);
    }
    for (const [i, obj] of proof.entries()) {
      const p = posts[g.local.clues[i]];
      obj.visible = g.pursuit && dist(g, p) < 65;
      obj.position.set(p.x - 4, 0.02, p.z - 6);
    }
    bird.visible = g.pursuit && (g.event === 6 || g.t % 30 < 8);
    bird.position.set(
      g.x + Math.sin(g.t * 0.44) * 8,
      g.event === 6 ? 2.4 : 4.8,
      g.z - 16 + Math.cos(g.t * 0.44) * 3,
    );
    bird.rotation.y = Math.PI / 2 + g.t * 0.44;
    wings.forEach(
      (o, i) => (o.rotation.z = (i ? 1 : -1) * Math.sin(g.t * 5) * 0.52),
    );
    boat.scale.x = [1, 0.77, 1.12][g.tour.vessel];
    canopy.visible = g.tour.vessel === 2;
    rails.forEach((o) => (o.visible = canopy.visible));
    cargo.material.color.set(["#996632", "#338375", "#e49f32"][g.tour.vessel]);
  };
}
export const counters = stations.map((_, i) => ({
  x: i % 2 ? 4 : -4,
  z: 4 - Math.floor(i / 2) * 4,
}));
export function lodge() {
  const room = new T.Scene(),
    cam = new T.PerspectiveCamera(72, 1, 0.02, 60);
  room.background = new T.Color("#d9ad70");
  room.add(new T.HemisphereLight(0xffeaca, 0x826047, 1.8));
  const lamp = new T.PointLight(0xffbf78, 56, 22);
  lamp.position.set(0, 3, -2);
  room.add(lamp);
  for (let j = 0; j < 29; j++)
    prop(
      room,
      box,
      j % 2 ? "#76513b" : "#81573b",
      0,
      0,
      6.9 - j * 0.64,
      12,
      0.11,
      0.63,
    );
  for (const side of [-1, 1]) {
    prop(room, box, "#254843", side * 6, 2, -2, 0.25, 5, 19);
    prop(room, box, "#33504b", 0, 2, -2 + side * 9.2, 12, 5, 0.2);
    for (let i = 0; i <= 4; i++)
      prop(room, box, "#503222", side * 5.72, 2.1, 6 - i * 4.15, 0.3, 4.4, 0.3);
  }
  prop(room, box, "#412d25", 0, 4.45, -2, 12, 0.3, 19);
  prop(room, box, "#93482e", 0, 0.075, -2, 3.9, 0.035, 16);
  for (let i = 0; i < 5; i++) {
    prop(room, box, "#372a21", 0, 4.19, 6 - i * 4, 12, 0.32, 0.25);
    const b = prop(room, pole, "#ffcb78", 0, 3.88, 6 - i * 4, 0.34, 0.32, 0.34);
    b.material.emissive.setHex(0xffbf62);
  }
  sign(room, "SOUNDINGS   /   FIELD STATION", 0, 3, -11.05, 0, 6);
  const mounts = new T.Group();
  room.add(mounts);
  const displayLight = new T.PointLight(0xffda96, 18, 9);
  displayLight.position.set(0, 2.6, -8);
  room.add(displayLight);
  const ben = counters.map(({ x, z }, i) => {
    const yaw = x > 0 ? -Math.PI / 2 : Math.PI / 2;
    prop(room, box, "#69412b", x, 0.55, z, 1.5, 1, 3.3);
    prop(room, box, "#b7814d", x, 1.09, z, 1.7, 0.12, 3.5);
    sign(room, stations[i], x, 2.75, z, yaw, 3.4);
    if (i === 0 || i === 7) {
      for (const dz of [-0.75, 0, 0.75]) {
        prop(room, box, "#37281c", x, 1.2, z + dz, 0.44, 0.12, 0.42);
        prop(room, pole, "#dfb866", x, 1.4, z + dz, 0.045, 0.36, 0.045);
        prop(room, rock, "#dfb866", x, 1.61, z + dz, 0.165, 0.133, 0.31);
      }
    } else if (i === 1) {
      for (let j = 0; j < 5; j++) {
        prop(
          room,
          pole,
          j % 2 ? "#6fb1a1" : "#b27431",
          x,
          1.39,
          z - 1 + j * 0.49,
          0.15,
          0.5,
          0.15,
        );
        prop(
          room,
          pole,
          "#e0d6aa",
          x,
          1.67,
          z - 1 + j * 0.49,
          0.15,
          0.08,
          0.15,
        );
      }
    } else if (i === 2) {
      for (let j = 0; j < 4; j++) {
        prop(
          room,
          pole,
          "#c58e56",
          x,
          1.8,
          z - 1 + j * 0.6,
          0.035,
          1.38,
          0.035,
        );
        prop(room, rock, "#899b95", x, 1.4, z - 1 + j * 0.6, 0.09, 0.11, 0.15);
      }
    } else if (i === 3) {
      prop(room, rock, "#81adaa", x, 1.36, z, 0.46, 0.19, 1.36);
      prop(room, box, "#4b3322", x, 1.51, z, 0.69, 0.06, 1.77);
    } else if (i === 4 || i === 5) {
      prop(room, box, "#192827", x, 1.62, z, 0.19, 0.84, 1.6);
      prop(
        room,
        box,
        "#537e7a",
        x - Math.sign(x) * 0.1,
        1.62,
        z,
        0.02,
        0.71,
        1.45,
      );
      prop(
        room,
        box,
        "#bac5b6",
        x - Math.sign(x) * 0.45,
        1.19,
        z,
        0.32,
        0.05,
        1.2,
      );
    } else
      for (let j = 0; j < 4; j++)
        prop(
          room,
          box,
          j % 2 ? "#b28b5c" : "#456453",
          x,
          1.36,
          z - 0.85 + j * 0.48,
          0.52,
          0.42 + ((i + j) % 3) * 0.14,
          0.36,
        );
    return prop(room, box, "#143834", x, 1.82, z, 1.33, 0.085, 3.2);
  });
  const wall = new T.Group();
  room.add(wall);
  wall.rotation.y = Math.PI;
  wall.position.z = 6.82;
  sign(wall, "LOST SIGNALS   /   AMAZON", 0, 3.66, 0, 4);
  const plates = new Set<number>();
  let wallOwner: Game | undefined;
  let last = "";
  return (
    g: Game,
    renderer: T.WebGPURenderer,
    aspect: number,
    x: number,
    z: number,
    yaw: number,
  ) => {
    displayLight.intensity = g.tour.facilities.includes(0) ? 55 : 15;
    if (wallOwner !== g) {
      wallOwner = g;
      plates.clear();
      for (const obj of wall.children.slice(1)) {
        obj.traverse((o) => {
          if (
            o instanceof T.Mesh &&
            !Array.from(shared.values()).includes(o.material)
          ) {
            o.geometry.dispose();
            o.material.map?.dispose();
            o.material.dispose();
          }
        });
        wall.remove(obj);
      }
    }
    for (let k = 0; k < 6; k++) {
      const cm = g.tour.tagged[k];
      if (!cm || plates.has(k)) continue;
      plates.add(k);
      const mount = new T.Group(),
        deep = [0.13, 0.22, 0.19, 0.085, 0.12, 0.093][k];
      const f = g.amazon.find((f) => f.kind === k)!;
      mount.add(skin(f, deep), fins(k, deep));
      prop(
        mount,
        rock,
        k === 4 ? "#ef5427" : "#96623e",
        0,
        0,
        -0.44,
        0.035,
        0.14,
        0.105,
      );
      prop(mount, rock, "#171812", -0.078, 0.02, 0.26, 0.02, 0.02, 0.02);
      const px = ((k % 3) - 1) * 3.42,
        py = k < 3 ? 2.87 : 1.5;
      mount.rotation.y = Math.PI / 2;
      mount.scale.setScalar(cm / 100);
      mount.position.set(px, py, 0.36);
      wall.add(mount);
      prop(wall, box, "#5d3427", px, py, 0, 3.25, 1.21, 0.09);
      sign(wall, tags[k][0] + "  /  " + cm + " cm", px, py - 0.46, 0.06, 0, 1.52);
    }
    const key = g.tour.chapters.map((e) => (e.target ? 1 : 0)).join("");
    if (key !== last) {
      last = key;
      mounts.clear();
      g.tour.chapters.forEach((e, i) => {
        if (!e.target) return;
        const specimen = new T.Group(),
          f = g.fish.find((f) => f.kind === regions[i].kind)!;
        specimen.add(skin(f, i === 3 ? 0.042 : 0.12, i));
        prop(specimen, rock, regions[i].color, 0, 0, -0.44, 0.04, 0.14, 0.13);
        specimen.scale.setScalar(regions[i].cm / 100);
        specimen.rotation.y = Math.PI / 2;
        specimen.position.set(
          ((i % 3) - 1) * 3.6,
          0.68 + Math.floor(i / 3) * 0.62,
          -10.7,
        );
        mounts.add(specimen);
      });
    }
    ben.forEach((o, i) => {
      o.material = g.tour.facilities.includes(i)
        ? shared.get("#b7814d")!
        : shared.get("#143834")!;
    });
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    cam.position.set(x, 1.72, z);
    cam.rotation.y = -yaw;
    renderer.render(room, cam);
  };
}
