import { crown, foliage, stone, sand as beach } from "./nature.ts";
import { kit } from "./riverkit.ts";
import * as T from "three/webgpu";
import { Game, river, width, posts, dist, type Point } from "./sim.ts";
import { regions, stations, roll } from "./atlas.ts";
import { tags } from "./tracking.ts";
import { specimen } from "./fish.ts";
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
export function terrain(scene: T.Scene) {
  const ground = new T.Group(),
    details = new T.Group();
  scene.add(ground, details);
  const patches = new T.Group();
  details.add(patches);
  const shingle = new T.Group();
  details.add(shingle);
  const signs = new T.Group();
  details.add(signs);
  const camp = kit(details, "Camp");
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
  const guide = kit(details, "Ranger");
  guide.position.set(1.25, 0.48, 3.08);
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
      m = new T.InstancedMesh(
        geo,
        geo === crown
          ? foliage
          : geo === rock
            ? stone
            : new T.MeshLambertMaterial(),
        1200,
      );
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
    if (geo !== crown) m.setColorAt(m.count, new T.Color(col));
    m.count++;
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
            x + side * 31,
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
              crown,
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
    guide.rotation.z = 0.016 * Math.sin(g.t * 1.8);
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
      camp.position.set(p.x - width(p.z) + 3, 0, p.z + 5);
    }
    for (const [i, obj] of proof.entries()) {
      const p = posts[g.local.clues[i]];
      obj.visible = g.pursuit && dist(g, p) < 65;
      obj.position.set(p.x - 4, 0.02, p.z - 6);
    }
    bird.visible =
      g.hour > 5 &&
      g.hour < 19 &&
      ((g.pursuit && g.event === 6) || g.t % 31 < 10);
    bird.position.set(
      g.x + Math.sin(g.t * 0.44) * 8,
      g.event === 6 ? 2.4 : 4.8,
      g.z - 16 + Math.cos(g.t * 0.44) * 3,
    );
    bird.rotation.y = Math.PI / 2 + g.t * 0.44;
    wings.forEach(
      (o, i) => (o.rotation.z = (i ? 1 : -1) * Math.sin(g.t * 5) * 0.52),
    );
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
    const station = kit(room, "Counter", x, 0, z);
    station.rotation.y = yaw;
    sign(room, stations[i], x, 2.75, z, yaw, 3.4);
    if (i === 3) {
      const launch = kit(station, "Launch", 0, 1.22, 0);
      launch.rotation.y = Math.PI / 2;
      launch.scale.setScalar(0.367);
    } else
      kit(
        station,
        ["Awards", "Lab", "Bench", "", "Desk", "Desk", "Stores", "Awards"][i],
        0,
        1.15,
        0,
      );
    return prop(
      room,
      box,
      "#143834",
      x - Math.sign(x) * 0.805,
      0.57,
      z,
      0.041,
      0.105,
      2.55,
    );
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
            !o.userData.sharedFish &&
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
      const mount = specimen(0, k).group;
      const px = ((k % 3) - 1) * 3.42,
        py = k < 3 ? 2.87 : 1.5;
      mount.rotation.y = Math.PI / 2;
      mount.scale.setScalar(cm / 100);
      mount.position.set(px, py, 0.36);
      wall.add(mount);
      prop(wall, box, "#5d3427", px, py, 0, 3.25, 1.21, 0.09);
      sign(
        wall,
        tags[k][0] + "  /  " + cm + " cm",
        px,
        py - 0.46,
        0.06,
        0,
        1.52,
      );
    }
    const key = g.tour.chapters.map((e) => (e.target ? 1 : 0)).join("");
    if (key !== last) {
      last = key;
      mounts.clear();
      g.tour.chapters.forEach((e, i) => {
        if (!e.target) return;
        const display = specimen(i, regions[i].kind).group;
        if (i === 3) display.rotation.z = 1.57;
        display.scale.setScalar(regions[i].cm / 100);
        display.rotation.y = Math.PI / 2;
        display.position.set(
          ((i % 3) - 1) * 3.6,
          0.68 + Math.floor(i / 3) * 0.62,
          -10.7,
        );
        mounts.add(display);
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

import { placesOfInterest } from "./expedition.ts";
// A separate walkable reach keeps the village out of fishing-camera sightlines.
export function settlement(scene: T.Scene) {
  const town = new T.Group();
  scene.add(town);
  const sand = beach.clone();
  sand.map = beach.map!.clone();
  sand.map.repeat.set(10, 14);
  sand.bumpMap = sand.map;
  const street = new T.Mesh(box, sand);
  street.scale.set(30, 1.5, 41);
  street.position.set(0, -0.36, -8);
  town.add(street);
  kit(town, "Jetty", 0, 0, 14.23);
  kit(town, "Canoe", -3, 0.01, 15.48);
  kit(town, "Skiff", 3.45, 0, 15.83);
  sign(town, "RIVER   /   DEPARTURES", 0, 2.36, 16.84, Math.PI, 3.4);
  for (const x of [-1.46, 1.46])
    prop(town, pole, "#594331", x, 1.45, 16.91, 0.062, 2.25, 0.062);
  const shadeCanvas = document.createElement("canvas");
  shadeCanvas.width = shadeCanvas.height = 128;
  const brush = shadeCanvas.getContext("2d")!,
    gradient = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#180b05cd");
  gradient.addColorStop(0.65, "#180b0598");
  gradient.addColorStop(1, "#180b0500");
  brush.fillStyle = gradient;
  brush.fillRect(0, 0, 128, 128);
  const shadowMat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadeCanvas),
    transparent: true,
    depthWrite: false,
  });
  const roofs: T.Group[] = [];
  const marketFish: T.Group[] = [];
  const people = placesOfInterest.map(([label, model, x, z], i) => {
    const yaw = (-Math.sign(x) * Math.PI) / 2;
    const hut = kit(town, model, x + Math.sign(x) * 0.56, 0.39, z);
    hut.rotation.y = yaw;
    roofs.push(hut);
    hut.children.forEach((m) => {
      if (m instanceof T.Mesh) m.material = m.material.clone();
    });
    const shadow = new T.Mesh(new T.PlaneGeometry(10, 8), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, 0.397, z + 0.35);
    town.add(shadow);

    sign(town, label, x - Math.sign(x) * 1.24, 3.29, z, yaw, 3.68);
    const person = kit(town, i % 2 ? "Angler" : "Ranger", x, 0.47, z);
    person.scale.setScalar(0.92 + i * 0.023);
    person.rotation.y = yaw;
    if (i === 0)
      prop(person, box, "#e4d9b8", -0.29, 1.085, 0.14, 0.15, 0.12, 0.139);
    if (i === 2) {
      for (let j = 0; j < 3; j++) {
        const fish = new T.Group();
        marketFish.push(fish);
        fish.scale.setScalar(0.54);
        fish.position.set(x - 1.81, 1.605, z + 0.56 * j);
        fish.rotation.z = 1.5;
        town.add(fish);
      }
    }
    const shade = new T.Mesh(
      new T.CircleGeometry(1.04, 22),
      new T.MeshBasicMaterial({
        color: 0x281907,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    shade.rotation.x = -Math.PI / 2;
    shade.position.set(x, 0.472, z);
    town.add(shade);
    return person;
  });
  for (let i = 0; i < 3; i++) kit(town, "Awning", 0, 0.39, -6 + i * 8);
  const branches = new T.InstancedMesh(crown, foliage, 21 * 15);
  town.add(branches);
  const frond = new T.Object3D();
  for (let i = 0; i < 21; i++) {
    const tree = kit(
      town,
      "Kapok",
      i < 14 ? (i % 2 ? 1 : -1) * 10.6 : (i - 17) * 3.7,
      0.3,
      i < 14 ? -14 + Math.floor(i / 2) * 4.3 : -16,
    );
    tree.rotation.y = i * 7.885;
    tree.scale.setScalar(1 + roll(i) * 0.79);
    for (let j = 0; j < 15; j++) {
      const a = i + j * 2.4,
        k = tree.scale.x;
      frond.position.set(
        tree.position.x + k * 1.75 * Math.sin(a),
        (0.48 + roll(j + i) * 0.54 + (j < 12 ? 2.78 : 0)) * k,
        tree.position.z + k * 1.8 * Math.cos(a),
      );
      frond.rotation.set(0.16, a, 0.42 * Math.sin(a));
      frond.scale.setScalar((j < 12 ? 1.56 : 0.82) * k);
      frond.updateMatrix();
      branches.setMatrixAt(i * 15 + j, frond.matrix);
    }
  }
  const verge = new T.InstancedMesh(
    new T.ConeGeometry(0.022, 1, 4),
    new T.MeshStandardMaterial({ roughness: 0.86 }),
    3200,
  );
  const plant = new T.Object3D();
  for (let i = 0; i < 3200; i++) {
    const x = (i % 2 ? 1 : -1) * (3.6 + roll(i * 11) * 5.38),
      z = -13.7 + roll(i * 13) * 25.9;
    plant.position.set(x, 0.405, z);
    plant.rotation.z = roll(i * 17) - 0.5;
    const path = placesOfInterest.some(([, , a, b]) => Math.abs(z - b) < 2.8);
    if (path) plant.position.y = -1;
    plant.scale.set(1, 0.22 + 0.62 * roll(i * 43), 1);
    plant.updateMatrix();
    verge.setMatrixAt(i, plant.matrix);
    verge.setColorAt(
      i,
      new T.Color([0x687229, 0x344d2e, 0x87954b, 0x9f974c][i % 4]),
    );
  }
  town.add(verge);
  const visitor = kit(town, "Ranger", 0, 0.4, -5);
  const sun = new T.PointLight(0xffbb70, 16, 10);
  sun.position.set(-4, 2, -1);
  town.add(sun);
  const school = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshStandardMaterial({
      color: 0xabc6b4,
      metalness: 0.35,
      roughness: 0.34,
    }),
    480,
  );
  school.frustumCulled = false;
  scene.add(school);
  const dot = new T.Object3D();
  return (g: Game, hide: boolean) => {
    const e = g.expedition;
    town.visible = e.village;
    school.visible = e.active && !e.village && !hide;
    if (town.visible) {
      sand.roughness = beach.roughness;
      if (!town.userData.shaded) {
        town.traverse((o) => {
          if (o instanceof T.Mesh && !o.material.transparent) {
            o.castShadow = o !== street;
            o.receiveShadow = true;
          }
        });
        town.userData.shaded = true;
      }

      const phase = g.t * 0.17;
      visitor.position.set(
        1.64 + 0.38 * Math.sin(phase * 2),
        0.398 + 0.016 * Math.abs(Math.sin(g.t * 6)),
        Math.sin(phase) * 10,
      );
      visitor.rotation.y = Math.cos(phase) > 0 ? 0 : Math.PI;
      visitor.visible = g.hour >= 5 && g.hour < 20;
      if (town.userData.region !== g.tour.region) {
        town.userData.region = g.tour.region;
        marketFish.forEach((m, i) => {
          m.clear();
          m.add(specimen(g.tour.region, i).group);
        });
        const tint = new T.Color(g.local.green);
        sand.color.set(0xffffff).lerp(tint, 0.27);
        roofs.forEach((roof, i) =>
          roof.children.forEach((m) => {
            if (m instanceof T.Mesh)
              m.material.color
                .set(0xffffff)
                .lerp(i % 2 ? tint : new T.Color(g.local.color), 0.28);
          }),
        );
      }
      sand.roughness = g.event === 1 ? 0.39 : 0.92;
      sun.intensity = g.hour < 7 || g.hour > 17 ? 20 : 3;
      people.forEach((o, i) => {
        const [, , x, z] = placesOfInterest[i];
        o.rotation.y = Math.atan2(g.x - x, g.z - z) + 0.03 * Math.sin(g.t + i);
        o.position.z = z + 0.26 * Math.sin(g.t * 0.48 + i);
        o.rotation.z = 0.02 * Math.sin(g.t * 2 + i);
      });
    }
    if (!school.visible) return;
    let n = 0;
    for (const [index, s] of e.schools.entries())
      for (let j = 0; j < 16; j++) {
        if (n >= 480) break;
        const a = index * 74 + j * 8.61 + g.t * (0.7 + s.panic);
        dot.position.set(
          s.x + Math.sin(a) * (1 + s.panic) * roll(j + 12),
          -0.17 -
            0.14 * roll(j + 9) +
            s.panic * 0.41 * Math.max(0, Math.sin(a * 5)) ** 7,
          s.z + Math.cos(a) * 1.44,
        );
        dot.rotation.y = -a + 1.57;
        dot.scale.set(0.019, 0.026, 0.085);
        dot.updateMatrix();
        school.setMatrixAt(n++, dot.matrix);
      }
    school.count = n;
    school.instanceMatrix.needsUpdate = true;
  };
}
