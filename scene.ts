function localStorageSafe() {
  try {
    return sessionStorage.getItem("fallback") === "yes";
  } catch {
    return false;
  }
}
import * as T from "three/webgpu";
import {
  positionWorld,
  texture,
  vec2,
  vec3,
  uniform,
  mix,
  sin,
  positionLocal,
} from "three/tsl";
import {
  Game,
  river,
  width,
  posts,
  roots,
  water,
  species,
  dist,
} from "./sim.ts";
const V = T.Vector3;
export async function setup(g: Game) {
  const renderer = new T.WebGPURenderer({
    antialias: true,
    forceWebGL: location.search.includes("gl2") || localStorageSafe(),
  });
  await renderer.init();
  function fallback() {
    if (
      (renderer.backend as any).isWebGPUBackend &&
      !location.search.includes("gl2")
    ) {
      try {
        sessionStorage.setItem("fallback", "yes");
      } catch {}
      const url = new URL(location.href);
      url.searchParams.set("gl2", "1");
      location.replace(url.href);
    }
  }
  renderer.onDeviceLost = fallback;
  window.addEventListener("unhandledrejection", (e) => {
    if (/Instance dropped|GPUDevice|device lost/i.test(String(e.reason)))
      fallback();
  });
  window.addEventListener("error", (e) => {
    if (/GPUDevice|createBuffer/i.test(e.message)) fallback();
  });
  document.body.prepend(renderer.domElement);
  const backend = (renderer.backend as any).isWebGPUBackend
    ? "WebGPU"
    : "WebGL 2";
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(64, 1, 0.025, 350);
  scene.add(cam, new T.HemisphereLight(0xffeed6, 0x788480, 1.65));
  const sun = new T.DirectionalLight(0xffd49b, 2.3);
  sun.position.set(50, 42, -45);
  scene.add(sun);
  const haze = new T.FogExp2(0xffdcaa, 0.013),
    murk = new T.FogExp2(0x346155, 0.19);
  scene.fog = haze;
  let seed = 431;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const cube = new T.BoxGeometry(),
    ball = new T.SphereGeometry(1, 16, 10),
    pole = new T.CylinderGeometry(1, 1, 1, 9),
    bush = new T.DodecahedronGeometry(1, 0);
  function mesh(
    parent: T.Object3D,
    geo: T.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color }));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function beam(
    parent: T.Object3D,
    a: T.Vector3,
    b: T.Vector3,
    r: number,
    c: string,
  ) {
    const p = a.clone().lerp(b, 0.5),
      m = mesh(parent, pole, c, p.x, p.y, p.z, r, a.distanceTo(b), r);
    m.quaternion.setFromUnitVectors(
      new V(0, 1, 0),
      b.clone().sub(a).normalize(),
    );
    return m;
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(260, 48, 32),
    new T.MeshBasicMaterial({
      side: T.BackSide,
      fog: false,
      vertexColors: true,
    }),
  );
  let cols: number[] = [];
  const attr = sky.geometry.attributes.position;
  for (let i = 0; i < attr.count; i++) {
    const p = new V().fromBufferAttribute(attr, i).normalize();
    let c = new T.Color(0xffdab0).lerp(
      new T.Color(0x68919e),
      Math.min(1, Math.max(0, p.y * 2.8)),
    );
    c.lerp(
      new T.Color(0xffaf62),
      Math.pow(Math.max(0, p.dot(new V(0.32, 0.14, -1).normalize())), 28) * 0.7,
    );
    cols.push(...c.toArray());
  }
  sky.geometry.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
  scene.add(sky);
  const disc = new T.Mesh(
    new T.CircleGeometry(5, 64),
    new T.MeshBasicMaterial({ color: 0xfff5c9, fog: false }),
  );
  sky.add(disc);
  disc.position.set(62, 31, -200);
  // Keep hard scenery out of the close-up camera, including instanced posts.
  const scenery = new T.Group();
  scene.add(scenery);
  const bank = new T.Group();
  scene.add(bank);
  let shoreline = true;
  const batches = new Map<string, T.InstancedMesh>();
  function stamp(
    geo: T.BufferGeometry,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    ry = 0,
  ) {
    const key = (shoreline ? "bank" : "timber") + geo.uuid + Math.floor(z / 65);
    let b = batches.get(key);
    if (!b) {
      b = new T.InstancedMesh(geo, new T.MeshLambertMaterial(), 1600);
      b.count = 0;
      batches.set(key, b);
      b.userData.z = z;
      (shoreline ? bank : scenery).add(b);
    }
    let o = new T.Object3D();
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.set(0, ry, rz);
    o.updateMatrix();
    b.setMatrixAt(b.count, o.matrix);
    b.setColorAt(b.count++, new T.Color(c));
  }
  for (let z = 40; z >= -1030; z -= 3)
    for (const side of [-1, 1]) {
      let bank = river(z) + width(z) * side;
      const sand = Math.abs(z + 165) < 30;
      stamp(
        cube,
        sand ? "#caa675" : "#554d32",
        bank + side * 24,
        -1,
        z,
        49,
        3.1,
        4,
      );
      if (sand) continue;
      for (let j = 0; j < 2; j++) {
        let x = bank + side * (rand() * 12 + j * 6),
          h = 3 + rand() * 9 + j * 4;
        stamp(pole, "#473a2d", x, h / 2, z, 0.31, h, 0.31);
        for (let k = 0; k < 7; k++)
          stamp(
            bush,
            ["#183c33", "#284b33", "#4a632d", "#384f23", "#667139"][k % 5],
            x + rand() * 6 - 3,
            h * (0.5 + rand() * 0.58),
            z + rand() * 5 - 2,
            2 + rand() * 3,
            1 + rand() * 2,
            3,
            rand(),
            rand() * 3,
          );
      }
      for (let k = 0; k < 9; k++)
        stamp(
          bush,
          k % 2 ? "#687f38" : "#344d26",
          bank - side * rand() * 2,
          0.65,
          z + rand() * 3,
          0.15,
          0.5 + rand() * 1.1,
          0.17,
          rand() - 0.5,
        );
      if (rand() < 0.28) {
        let x = bank + side * 2,
          h = 8 + rand() * 9;
        stamp(pole, "#514631", x, h / 2, z, 0.2, h, 0.2);
        for (let k = 0; k < 13; k++) {
          let a = (k * 6.28) / 13;
          stamp(
            bush,
            "#34542d",
            x + Math.cos(a) * 2,
            h + rand(),
            z - Math.sin(a) * 2,
            3,
            0.24,
            0.8,
            rand() - 0.5,
            a,
          );
        }
      }
    }
  shoreline = false;
  for (const [i, p] of roots.entries()) {
    const height = 1.3 + rand() * 2;
    for (let j = -1; j < 2; j++)
      beam(
        scenery,
        new V(p.x + j * 1.45, -0.5, p.z + rand()),
        new V(p.x, 1.2, p.z),
        0.105,
        "#574435",
      );
    beam(
      scenery,
      new V(p.x, 0.45, p.z),
      new V(p.x - 0.35, height, p.z - 0.35),
      0.14,
      "#604834",
    );
    if (i === 3)
      for (let k = 0; k < 16; k++) {
        const x = p.x + rand() * 12,
          z = p.z - 12 + rand() * 28;
        stamp(pole, "#433625", x, 3, z, 0.31, 10, 0.31, 0.06);
        stamp(bush, "#32552d", x, 9, z, 4, 3, 5);
      }
  }
  const docks: T.Group[] = [];
  for (const [i, p] of posts.entries()) {
    const x = p.x - width(p.z) + 2;
    const dock = new T.Group();
    scenery.add(dock);
    docks.push(dock);
    if (i > 0)
      for (let j = 0; j < 14; j++)
        mesh(
          dock,
          cube,
          j % 2 ? "#795a3e" : "#705338",
          p.x,
          0.37,
          p.z + j * 0.35 - 1.25,
          4,
          0.19,
          0.342,
        );
    stamp(
      cube,
      "#85654a",
      (x + p.x) / 2 - 1.5,
      0.35,
      p.z + 2,
      p.x - x - 3,
      0.17,
      1.5,
    );
    for (let j = 0; j < 6; j++)
      stamp(cube, "#796146", x + j * 1.7, 0.48, p.z, 1.66, 0.19, 3);
    stamp(cube, "#b37635", x + 8, 2, p.z, 0.14, 3, 0.13);
    stamp(cube, "#f6ad3b", x + 8.6, 3.2, p.z, 1.2, 0.6, 0.06);
    if (i === 0 || i === 4)
      for (let j = 0; j < 3; j++) {
        let z = p.z - j * 6 - 5;
        for (let k of [-1, 1])
          stamp(pole, "#32271d", x + 4 + k * 2, 1, z, 0.15, 3, 0.15);
        stamp(cube, j === 1 ? "#ae562c" : "#b7915a", x + 4, 2.6, z, 5, 3, 5);
        stamp(cube, "#44382d", x + 6.52, 2.6, z, 0.1, 1, 2);
        for (let k of [-1, 1])
          stamp(
            cube,
            "#62483c",
            x + 4 + k * 1.5,
            4.5,
            z,
            3.6,
            0.2,
            6,
            -k * 0.4,
          );
      }
    if (i === 2)
      for (let j of [-1, 1]) {
        stamp(pole, "#49362a", x + 6 + j * 1.6, 4, p.z, 0.7, 10, 0.7, -j * 0.4);
        stamp(bush, "#465526", x + 6 + j * 4, 9, p.z, 6, 3, 5);
      }
  }
  for (let i = 0; i < 36; i++)
    mesh(
      docks[0],
      cube,
      ["#88644a", "#725339", "#916f50"][i % 3],
      0,
      0.38,
      i * 0.36 - 1.8,
      4,
      0.22,
      0.348,
    ).rotation.y = rand() * 0.012;
  for (const x of [-1.85, 1.85])
    for (let z = -1.5; z < 12; z += 3) {
      stamp(pole, "#463223", x, 0.35, z, 0.155, 2, 0.155);
      for (let j = 0; j < 4; j++)
        stamp(pole, "#bc9e70", x, 1 + j * 0.05, z, 0.173, 0.04, 0.173);
    }
  const noise = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < noise.length; i++) noise[i] = rand() * 255;
  const tex = new T.DataTexture(noise, 256, 256);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  const mat = new T.MeshBasicNodeMaterial(),
    clock = uniform(0);
  const p = positionWorld;
  const n = texture(
    tex,
    vec2(p.x.mul(0.006), p.z.mul(0.04).add(clock.mul(0.009))),
  )
    .r.add(
      texture(tex, vec2(p.x.mul(0.018).add(clock.mul(0.005)), p.z.mul(0.095)))
        .g,
    )
    .mul(0.5);
  const gleam = p.x
    .sub(p.z.mul(-0.31))
    .abs()
    .div(p.z.abs().add(3))
    .add(n.mul(0.35))
    .oneMinus()
    .smoothstep(0.58, 0.88);
  mat.colorNode = mix(
    mix(vec3(0.025, 0.085, 0.077), vec3(0.36, 0.46, 0.39), n.pow(2)),
    vec3(1, 0.59, 0.23),
    gleam.mul(n.smoothstep(0.31, 0.81)),
  );
  mat.positionNode = positionLocal.add(
    vec3(
      0,
      0,
      sin(
        positionLocal.x
          .mul(0.6)
          .sub(positionLocal.y.mul(0.45))
          .add(clock.mul(2)),
      ).mul(0.035),
    ),
  );
  mat.transparent = true;
  mat.opacity = 0.89;
  mat.side = T.DoubleSide;
  const surface = new T.Mesh(new T.PlaneGeometry(180, 1150, 45, 288), mat);
  surface.rotation.x = -Math.PI / 2;
  surface.position.z = -480;
  scene.add(surface);
  mesh(scene, cube, "#695633", 0, -4.2, -480, 180, 0.2, 1150);
  const boat = new T.Group();
  scene.add(boat);
  mesh(boat, cube, "#455952", 0, 0.11, 0, 2, 0.16, 4.9);
  for (let i of [-1, 1]) {
    mesh(boat, cube, "#8e9e96", i, 0.35, 0, 0.09, 0.6, 5);
    mesh(boat, cube, "#d4d6c5", i, 0.67, 0, 0.12, 0.06, 5);
    mesh(boat, cube, "#82573a", 0, 0.5, i * 1.35, 2, 0.1, 0.45);
    mesh(boat, cube, "#687976", 0, 0.33, i * 2.45, 2, 0.57, 0.08);
  }
  mesh(boat, cube, "#1d2b2c", 0, 0.6, 2.7, 0.63, 1, 0.55);
  const models = g.fish.map((f) => {
    const m = new T.Group();
    m.name = "fish-" + f.id;
    scene.add(m);
    const c = species[f.kind][1],
      deep = [0.13, 0.22, 0.19, 0.085, 0.12, 0.093][f.kind];
    mesh(m, ball, c, 0, 0, 0, 0.09, deep, 0.42);
    const tail = mesh(
      m,
      bush,
      f.kind >= 4 ? "#c35834" : c,
      0,
      0,
      -0.44,
      0.04,
      0.14,
      0.13,
    );
    mesh(m, bush, c, 0, deep * 0.8, -0.13, 0.025, 0.08, 0.19);
    for (const k of [-1, 1]) {
      mesh(m, ball, "#201e10", k * 0.061, 0.025, 0.27, 0.017, 0.017, 0.017);
      mesh(m, bush, c, k * 0.08, -0.04, 0.08, 0.06, 0.02, 0.1);
      if (f.id === "5-6")
        mesh(
          m,
          new T.TorusGeometry(0.042, 0.009, 6, 14, 4.1),
          "#ffeaba",
          k * 0.075,
          0.01,
          -0.227,
          1,
          1,
          1,
        ).rotation.y = 1.57;
      if (f.kind === 0)
        for (let j = -1; j < 2; j++)
          mesh(
            m,
            ball,
            "#373724",
            k * (j ? 0.078 : 0.082),
            0.01,
            j * 0.12,
            0.009,
            0.083,
            0.023,
          );
    }
    m.scale.setScalar(f.length);
    return { m, tail };
  });
  const rod = new T.Group();
  cam.add(rod);
  rod.position.x = 0.14;
  const base = new V(0.26, -0.28, -0.44),
    tip = new V();
  const shafts = Array.from({ length: 14 }, (_, i) =>
    mesh(
      rod,
      pole,
      i % 4 === 1 ? "#db9337" : "#223236",
      0,
      0,
      0,
      0.01,
      1,
      0.01,
    ),
  );
  beam(
    rod,
    new V(0.27, -0.32, -0.34),
    new V(0.246, -0.217, -0.62),
    0.025,
    "#b78952",
  );
  const spool = mesh(
    rod,
    pole,
    "#cc8935",
    0.207,
    -0.229,
    -0.536,
    0.053,
    0.064,
    0.053,
  );
  spool.rotation.z = 1.57;
  for (const x of [0.17, 0.244])
    mesh(
      rod,
      pole,
      "#243333",
      x,
      -0.229,
      -0.536,
      0.061,
      0.012,
      0.061,
    ).rotation.z = 1.57;
  const handle = mesh(
    rod,
    cube,
    "#ccb888",
    0.15,
    -0.229,
    -0.536,
    0.02,
    0.022,
    0.14,
  );
  const bob = mesh(scene, ball, "#ff4517", 0, 0, 0, 0.058, 0.1, 0.058);
  mesh(bob, pole, "#fff8ce", 0, 1, 0, 0.38, 1.5, 0.38);
  const line = new T.Line(
    new T.BufferGeometry().setFromPoints(
      Array.from({ length: 25 }, () => new V()),
    ),
    new T.LineBasicMaterial({
      color: 0xf5e5b9,
      transparent: true,
      opacity: 0.74,
    }),
  );
  line.frustumCulled = false;
  scene.add(line);
  const rings = Array.from({ length: 20 }, () => {
    const r = new T.Mesh(
      new T.RingGeometry(0.975, 1, 48),
      new T.MeshBasicMaterial({
        color: 0xffebbc,
        transparent: true,
        side: T.DoubleSide,
      }),
    );
    r.rotation.x = -1.57;
    scene.add(r);
    return r;
  });
  const particles = new T.BufferGeometry(),
    silt = new Float32Array(1800);
  for (let i = 0; i < silt.length; i++) silt[i] = rand() * 16 - 8;
  particles.setAttribute("position", new T.BufferAttribute(silt, 3));
  const motes = new T.Points(
    particles,
    new T.PointsMaterial({
      size: 0.018,
      color: 0xccdda1,
      transparent: true,
      opacity: 0.5,
    }),
  );
  scene.add(motes);
  const rain = new T.BufferGeometry(),
    drops = new Float32Array(900);
  for (let i = 0; i < 900; i++) drops[i] = rand() * 24 - 12;
  rain.setAttribute("position", new T.BufferAttribute(drops, 3));
  const shower = new T.Points(
    rain,
    new T.PointsMaterial({
      size: 0.017,
      color: 0xffffed,
      transparent: true,
      opacity: 0.52,
    }),
  );
  scene.add(shower);
  function resize(scale = 1) {
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6) * scale);
    renderer.setSize(width, height, false);
    cam.aspect = width / height;
    cam.updateProjectionMatrix();
  }
  resize();
  let lastCatch: Game["target"];
  function draw(
    pitch: number,
    aboard: boolean,
    view: string,
    photo: boolean,
    raining: boolean,
  ) {
    const underwater = view === "below",
      third = view === "chase" && aboard,
      land = g.phase === "land",
      h = g.hook;
    if (land) lastCatch = g.target;
    const departing =
      g.phase === "ready" &&
      lastCatch?.cool !== undefined &&
      lastCatch.cool > 7.5
        ? lastCatch
        : undefined;
    if (!land && !departing) lastCatch = undefined;
    const focus = departing ?? (g.phase === "fight" ? g.target : undefined);
    const range = focus ? dist(g, focus) : Infinity;
    const tracking = !!focus && !underwater && range < 6;
    const close = land || !!departing || (tracking && range < 4.5);
    scenery.visible = !(close || underwater);
    bank.visible = !(land || underwater);
    for (const b of batches.values())
      b.visible = Math.abs(b.userData.z - g.z) < 151;
    clock.value = g.t;
    scene.fog = underwater ? murk : haze;
    surface.visible = true;
    sky.visible = !underwater;
    boat.visible = !(close || underwater);
    scene.background = underwater ? murk.color : null;
    mat.opacity = underwater
      ? 0.96
      : land
        ? 0.36
        : tracking
          ? 0.89 - 0.54 * (1 - T.MathUtils.smoothstep(range, 3.6, 6))
          : 0.89;
    docks.forEach(
      (d, i) =>
        (d.visible =
          dist(g, posts[i]) < 120 && (!aboard || dist(g, posts[i]) > 6)),
    );
    const local = posts.reduce((a, b) => (dist(g, a) < dist(g, b) ? a : b));
    boat.position.set(
      aboard ? g.x : local.x - 3.25,
      water(aboard ? g : { x: -3, z: 0 }, g.t).height,
      aboard ? g.z : local.z - 2.3,
    );
    boat.rotation.y = aboard ? -g.yaw : 0.18;
    cam.position.set(g.x, aboard ? 1.69 + boat.position.y : 2.08, g.z);
    cam.rotation.set(pitch, -g.yaw, 0, "YXZ");
    if (tracking && focus) {
      const blend = 1 - T.MathUtils.smoothstep(range, 3.6, 6);
      const yaw = Math.atan2(focus.x - g.x, g.z - focus.z) - g.yaw;
      const angle = -Math.atan2(cam.position.y + focus.depth, range);
      cam.rotation.set(
        T.MathUtils.lerp(pitch, angle, blend),
        -g.yaw - blend * Math.atan2(Math.sin(yaw), Math.cos(yaw)),
        0,
        "YXZ",
      );
    }
    if (third && !tracking) {
      cam.translateZ(7);
      cam.position.y = 4;
      cam.lookAt(g.x, 1, g.z);
    }
    if (underwater) {
      if (g.line) {
        cam.position.set(h.x + 1, -0.52, h.z + 2.2);
        cam.lookAt(h.x, -h.depth, h.z);
      } else {
        cam.translateZ(-7);
        cam.position.y = -0.68;
        cam.rotation.x = -0.04;
      }
    }
    if (land) {
      const zoom = Math.max(1, 0.95 / cam.aspect);
      cam.position.set(
        h.x,
        (0.17 + g.target!.length * 0.61) * zoom,
        h.z + 0.79 * g.target!.length * zoom,
      );
      cam.lookAt(h.x, 0, h.z);
    }
    sky.position.copy(cam.position);
    cam.updateMatrixWorld();
    models.forEach(({ m, tail }, i) => {
      const f = g.fish[i];
      m.visible = land ? g.target === f : dist(f, g) < 50;
      m.position.set(
        f.x,
        land && g.target === f
          ? water(f, g.t).height + 0.043 * f.length
          : -f.depth,
        f.z,
      );
      m.rotation.y = land && g.target === f ? Math.PI / 2 : f.heading;
      m.rotation.z = land && g.target === f ? 0.18 : 0;
      tail.rotation.y = 0.55 * Math.sin(g.t * 8 + i);
    });
    motes.visible = underwater;
    motes.position.copy(cam.position);
    motes.position.y += Math.sin(g.t * 0.25);
    shower.visible = raining && !underwater;
    shower.position.copy(cam.position);
    shower.position.y = 10 - ((g.t * 6) % 12);
    rod.visible = !photo && !underwater && !third && !land && !departing;
    rod.position.x = 0.14 + 0.22 * (1 - T.MathUtils.smoothstep(range, 3.6, 6));
    line.visible = rod.visible;
    bob.visible = !!g.line && !land && g.phase !== "fight";
    let prev = base;
    shafts.forEach((m, i) => {
      const u = (i + 1) / 14;
      tip.set(
        0.26 - 0.29 * u,
        -0.28 +
          (0.51 + (g.lift ? 0.34 : 0) + (g.phase === "load" ? 0.36 : 0)) * u -
          ((0.46 * g.force) / g.limit) * u * u,
        -0.44 - 2.04 * u,
      );
      m.position.copy(prev).lerp(tip, 0.5);
      m.scale.set(
        0.012 - 0.009 * u,
        prev.distanceTo(tip) + 0.002,
        0.012 - 0.009 * u,
      );
      m.quaternion.setFromUnitVectors(
        new V(0, 1, 0),
        tip.clone().sub(prev).normalize(),
      );
      prev = tip.clone();
    });
    if (g.reel) handle.rotation.x = g.t * 10;
    rod.localToWorld(tip);
    bob.position.set(
      h.x,
      g.phase === "flight"
        ? -h.depth
        : g.phase === "take"
          ? -0.34
          : g.method || g.phase === "fight"
            ? -h.depth
            : water(h, g.t).height +
              0.07 +
              (g.phase === "inspect" ? 0.11 * Math.sin(g.t * 21) : 0),
      h.z,
    );
    const end = g.line ? bob.position : tip.clone().add(new V(0, -0.64, 0));
    if (!g.line) {
      bob.visible = rod.visible;
      bob.position.copy(end);
      bob.scale.set(0.016, 0.032, 0.016);
    } else bob.scale.set(0.058, 0.1, 0.058);
    for (let i = 0; i <= 24; i++) {
      let u = i / 24,
        v = tip.clone().lerp(end, u);
      v.y -= Math.sin(u * Math.PI) * (g.force ? 0.025 : g.line ? 0.24 : 0);
      line.geometry.attributes.position.setXYZ(i, v.x, v.y, v.z);
    }
    line.geometry.attributes.position.needsUpdate = true;
    const live = g.fish.filter((f) => dist(f, g) < 28 && f.depth < 0.32);
    rings.forEach((r, i) => {
      let f = i === 0 && g.line ? h : live[Math.floor(i / 3)];
      if (i >= 16 && aboard && g.noise) {
        const d = 3 + ((g.t * 4 + i) % 5);
        f = {
          x: g.x - d * Math.sin(g.yaw),
          z: g.z + d * Math.cos(g.yaw),
          depth: 0,
        };
      } else if (i >= 12 && raining) {
        const t = Math.floor(g.t * 0.54 + i / 3) + i * 31;
        f = {
          x: g.x + 10 * Math.sin(t * 38),
          z: g.z - 6 + 6 * Math.cos(t * 73),
          depth: 0,
        };
      }
      let u = (g.t * 0.54 + i / 3) % 1;
      r.visible = !!f && !underwater && !land;
      if (!f) return;
      r.position.set(f.x, 0.048, f.z);
      r.material.opacity = (1 - u) * 0.68;
      r.scale.setScalar((0.13 + u * 1.35) * (i >= 12 && i < 16 ? 0.22 : 1));
    });
    renderer.render(scene, cam);
  }
  return { draw, resize, backend, renderer, cam };
}
