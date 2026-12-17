import { textures, nature, crown, foliage } from "./nature.ts";
import { swim } from "./expedition.ts";
import { kit, readyKit } from "./riverkit.ts";
import { rippleMap } from "./ripple.ts";

import { settlement, terrain, lodge } from "./landscape.ts";
import { castingPoint } from "./field.ts";
import { readyFish, specimen } from "./fish.ts";
import { timber } from "./sim.ts";
function localStorageSafe() {
  try {
    return sessionStorage.getItem("fallback") === "yes";
  } catch {
    return false;
  }
}
import * as T from "three/webgpu";
import {
  reflector,
  screenUV,
  positionWorld,
  cameraPosition,
  cos,
  texture,
  vec2,
  vec3,
  uniform,
  mix,
  sin,
  positionLocal,
} from "three/tsl";
import { Game, river, width, posts, roots, water, dist } from "./sim.ts";
const V = T.Vector3;
export const netDuration = 2.15;
export async function setup(g: Game) {
  const renderer = new T.WebGPURenderer({
    antialias: true,
    forceWebGL: location.search.includes("gl2") || localStorageSafe(),
  });
  await Promise.all([renderer.init(), readyFish, readyKit, textures]);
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
  // Software rasterizers spend most of the frame on foliage overdraw and reflections.
  const gl =
    backend === "WebGL 2" ? renderer.domElement.getContext("webgl2") : null;
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  const software = !!(
    gl &&
    info &&
    /swiftshader|llvmpipe|software rasterizer/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    )
  );
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(64, 1, 0.025, 350);
  const ambient = new T.HemisphereLight(0xffeed6, 0x788480, 1.65);
  scene.add(cam, ambient);
  const sun = new T.DirectionalLight(0xffd49b, 2.3);
  sun.position.set(50, 42, -45);
  scene.add(sun, sun.target);
  const habitat = nature(scene);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -22,
    right: 22,
    top: 22,
    bottom: -22,
    near: 0.5,
    far: 170,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.036;
  sun.shadow.bias = -0.0003;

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
  const sky = new T.Mesh(
    new T.SphereGeometry(260, 48, 32),
    new T.MeshBasicMaterial({
      side: T.BackSide,
      fog: false,
      vertexColors: true,
    }),
  );
  const attr = sky.geometry.attributes.position;
  const gradient = new T.Float32BufferAttribute(
    new Float32Array(attr.count * 3),
    3,
  );
  sky.geometry.setAttribute("color", gradient);
  const lightDir = uniform(new V()),
    skyLight = uniform(new T.Color(0xffd4a1)),
    sunGlint = uniform(new T.Color(0xffcf91)),
    waterLight = uniform(1);
  const starsGeo = new T.BufferGeometry();
  const starsList = [];
  for (let i = 0; i < 1700; i++) {
    const y = 0.035 + 0.965 * ((i * 0.754877666) % 1),
      r = 230 * Math.sqrt(1 - y * y);
    starsList.push(
      Math.cos(i * 2.39996) * r,
      y * 230,
      Math.sin(i * 2.39996) * r,
    );
  }
  starsGeo.setAttribute("position", new T.Float32BufferAttribute(starsList, 3));
  const stars = new T.Points(
    starsGeo,
    new T.PointsMaterial({
      color: 0xe0f3ff,
      size: 0.53,
      fog: false,
      transparent: true,
      depthWrite: false,
    }),
  );
  sky.add(stars);
  let lastLight = "";
  function lighting(rain: boolean) {
    const hour = g.hour;
    const key = Math.floor(hour * 60) + ":" + rain;
    if (lastLight === key) return;
    lastLight = key;
    const up =
      T.MathUtils.smoothstep(hour, 4.25, 5.6) *
      (1 - T.MathUtils.smoothstep(hour, 18.05, 19.65));
    const noon =
      T.MathUtils.smoothstep(hour, 5.65, 9) *
      (1 - T.MathUtils.smoothstep(hour, 15.3, 18));
    const dusk = T.MathUtils.smoothstep(hour, 12, 17);
    const skyColor = (
      night: number,
      dawn: number,
      day: number,
      evening: number,
    ) =>
      new T.Color(night).lerp(
        new T.Color(dawn)
          .lerp(new T.Color(evening), dusk)
          .lerp(new T.Color(day), noon),
        up,
      );
    const horizon = skyColor(0x335377, 0xffdab0, 0xcce6e8, 0xff9673);
    const zenith = skyColor(0x07132b, 0x658899, 0x3488b9, 0x553f75);
    const glow = skyColor(0xa4c9f9, 0xffac52, 0xfffaca, 0xff6737);
    const altitude = 0.145 + noon * 0.78 + (1 - up) * 0.05;
    disc.position.set(62, altitude * 200, -200);
    disc.material.color.set(0xe2f3ff).lerp(new T.Color(0xfff2b3), up);
    disc.scale.setScalar(1.23 - 0.4 * noon);
    const direction = disc.position.clone().normalize(),
      v = new V(),
      c = new T.Color();
    for (let i = 0; i < attr.count; i++) {
      v.fromBufferAttribute(attr, i).normalize();
      c.copy(horizon).lerp(zenith, Math.min(1, Math.max(0, v.y * 2.75)));
      c.lerp(glow, Math.max(0, v.dot(direction)) ** 36 * (0.13 + up * 0.56));
      if (rain) c.lerp(new T.Color(0x7b909b), 0.13 * up);
      gradient.setXYZ(i, c.r, c.g, c.b);
    }
    gradient.needsUpdate = true;
    haze.color.copy(horizon);
    haze.density = rain ? 0.015 : 0.0105;
    skyLight.value.copy(horizon);
    sunGlint.value
      .copy(glow)
      .multiplyScalar((0.22 + up * 0.83) * (rain ? 0.065 : 1));
    waterLight.value = 0.14 + up * 0.86;
    ambient.intensity = 0.69 + up * 0.96;
    ambient.color.copy(skyColor(0x96bcff, 0xffeed6, 0xdcedff, 0xffcfbc));
    sun.intensity = 0.5 + up * (rain ? 1.45 : 2.35);
    sun.color.copy(skyColor(0x94caff, 0xffd49b, 0xfff6e0, 0xffa772));
    sun.position.copy(direction).multiplyScalar(120);
    lightDir.value.copy(direction);
    disc.visible = !rain;
    lights.visible = up < 0.55;
    stars.visible = up < 0.99;
    stars.material.opacity = (1 - up) * (rain ? 0.32 : 1);
  }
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
      b = new T.InstancedMesh(
        geo === bush ? crown : geo,
        geo === bush ? foliage : new T.MeshLambertMaterial(),
        1600,
      );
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
    if (geo !== bush) b.setColorAt(b.count, new T.Color(c));
    b.count++;
  }
  for (let z = 40; z >= -1030; z -= 3)
    for (const side of [-1, 1]) {
      let bank = river(z) + width(z) * side;
      const sand = Math.abs(z + 165) < 30;
      stamp(
        cube,
        sand ? "#caa675" : "#554d32",
        bank + side * 27,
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
    const snag = kit(scenery, "Snag", p.x, 0, p.z);
    snag.scale.y = 0.68 + rand() * 0.61;
    snag.rotation.y = rand() * Math.PI * 2;
    if (i === 3)
      for (let k = 0; k < 16; k++) {
        const { x, z } = timber[k];
        stamp(pole, "#433625", x, 3, z, 0.31, 10, 0.31, 0.06);
        stamp(bush, "#32552d", x, 9, z, 4, 3, 5);
      }
  }
  const lights = new T.Group();
  scenery.add(lights);
  const lampMaterial = new T.MeshBasicMaterial({ color: 0xffbf6a });
  const docks: T.Group[] = [];
  for (const [i, p] of posts.entries()) {
    const x = p.x - width(p.z) + 2;
    const dock = new T.Group();
    scenery.add(dock);
    docks.push(dock);
    kit(dock, i ? "Jetty" : "Landing", p.x, 0, p.z);
    const walkway = kit(scenery, "Gangway", x - 3, 0, p.z + 2.42);
    walkway.scale.x = p.x - x + 1;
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
        for (const side of [-1, 1]) {
          const lamp = new T.Mesh(cube, lampMaterial);
          lamp.position.set(x + 6.59, 2.6, z + side * 0.47);
          lamp.scale.set(0.04, 0.81, 0.8);
          lights.add(lamp);
        }
        kit(scenery, "Outpost", x + 4, 0, z);
      }
    if (i === 2)
      for (let j of [-1, 1]) {
        stamp(pole, "#49362a", x + 6 + j * 1.6, 4, p.z, 0.7, 10, 0.7, -j * 0.4);
        stamp(bush, "#465526", x + 6 + j * 4, 9, p.z, 6, 3, 5);
      }
  }
  const tex = rippleMap(),
    clock = uniform(0),
    weather = uniform(0),
    tint = uniform(new T.Color()),
    flow = uniform(1);
  const regions = [
    0x306457, 0x286067, 0x696048, 0x197775, 0x386570, 0x26516a, 0x685843,
    0x426959, 0x246253, 0x245975,
  ];
  const p = positionWorld,
    ray = p.sub(cameraPosition).normalize();
  const current = clock.mul(flow);
  const swell = texture(
    tex,
    p.xz
      .mul(vec2(0.035, 0.074))
      .sub(vec2(clock.mul(0.003), current.mul(0.019))),
  );
  const chop = texture(
    tex,
    p.zx
      .mul(vec2(0.215, 0.095))
      .add(vec2(current.mul(-0.042), clock.mul(0.012)))
      .add(swell.rg.mul(0.033)),
  );
  const fine = texture(
    tex,
    p.xz.mul(vec2(0.28, 0.6)).sub(vec2(clock.mul(0.028), current.mul(0.09))),
  );
  const slope = swell.rg
    .sub(0.5)
    .mul(vec2(0.11, 0.23))
    .add(chop.gr.sub(0.5).mul(vec2(0.095, 0.21)))
    .add(fine.rg.sub(0.5).mul(0.09))
    .mul(weather.mul(0.83).add(1));
  const normal = vec3(slope.x, 1, slope.y).normalize();
  const bounced = ray.sub(normal.mul(ray.dot(normal).mul(2)));
  const fresnel = ray.dot(normal).abs().oneMinus().pow(3.6).mul(0.77).add(0.17);
  const edge = p.x
    .sub(
      sin(p.z.div(63))
        .mul(12)
        .add(sin(p.z.div(41)).mul(9)),
    )
    .abs()
    .sub(cos(p.z.div(39)).mul(5))
    .sub(p.z.negate().sub(790).div(100).clamp(0, 1).mul(18));
  const shallows = edge.smoothstep(15, 24);
  const body = tint
    .mul(waterLight)
    .mul(swell.b.mul(0.57).add(0.51))
    .mul(shallows.mul(0.95).add(0.77));
  const alignment = bounced.dot(lightDir).clamp(0, 1);
  const shine = sunGlint.mul(
    alignment.pow(32).mul(0.24).add(alignment.pow(560).mul(2.8)),
  );
  const mirror = reflector({
    resolutionScale: 0.5,
    bounces: false,
    samples: 0,
  });
  mirror.target.rotation.x = -Math.PI / 2;
  scene.add(mirror.target);
  mirror.uvNode = screenUV
    .flipX()
    .add(slope.mul(vec2(0.22, 0.49)))
    .clamp(0.002, 0.998);
  const cell = p.xz.mul(2.8);
  const scatter = texture(tex, cell.floor().add(0.5).div(256));

  const phase = cell
    .floor()
    .dot(vec2(0.754877, 0.56984))
    .add(scatter.b.mul(3))
    .add(clock.mul(1.92))
    .fract();
  const impacts = cell
    .fract()
    .sub(0.5)
    .add(scatter.rg.sub(0.5).mul(0.35))
    .length()
    .sub(phase.mul(0.32))
    .abs()
    .smoothstep(0.006, 0.054)
    .oneMinus()
    .mul(phase.oneMinus())
    .mul(weather)
    .mul(ray.y.abs())
    .mul(0.52);
  const matFull = new T.MeshBasicNodeMaterial(),
    matLite = new T.MeshBasicNodeMaterial(),
    matBelow = new T.MeshBasicNodeMaterial();
  matFull.colorNode = mix(body, mirror.rgb, fresnel)
    .add(shine)
    .add(skyLight.mul(impacts));
  matLite.colorNode = mix(
    body,
    mix(skyLight, tint.mul(waterLight), edge.smoothstep(6, 23)),
    fresnel,
  ).add(shine);
  matBelow.colorNode = mix(
    tint.mul(0.45),
    skyLight,
    ray.dot(normal).abs().smoothstep(0.56, 0.77),
  )
    .mul(chop.b.mul(0.46).add(0.71))
    .mul(waterLight);
  for (const m of [matFull, matLite, matBelow]) {
    m.positionNode = positionLocal.add(
      vec3(
        0,
        0,
        sin(
          positionLocal.x
            .mul(0.6)
            .sub(positionLocal.y.mul(0.45))
            .sub(216)
            .add(clock.mul(2)),
        ).mul(0.035),
      ),
    );
    m.transparent = true;
    m.side = T.DoubleSide;
    m.forceSinglePass = true;
  }
  let detailed = true;
  const surface = new T.Mesh(new T.PlaneGeometry(180, 1150, 90, 575), matFull);
  surface.rotation.x = -Math.PI / 2;
  surface.position.z = -480;
  scene.add(surface);
  const bed = new T.PlaneGeometry(160, 1090, 80, 360);
  const bedPos = bed.attributes.position;
  for (let i = 0; i < bedPos.count; i++) {
    const x = bedPos.getX(i),
      z = -bedPos.getY(i) - 488;
    bedPos.setZ(i, -water({ x, z }, 0).depth - 0.26);
  }
  bed.computeVertexNormals();
  const riverBed = new T.MeshStandardNodeMaterial();
  const refraction = texture(
    tex,
    p.xz.mul(0.084).add(swell.rg.mul(0.07)).add(clock.mul(0.009)),
  );
  const lace = refraction.b.sub(chop.b).abs().smoothstep(0.0, 0.09).oneMinus();
  const grain = texture(tex, p.xz.mul(0.54));
  riverBed.colorNode = mix(
    vec3(0.026, 0.067, 0.052),
    vec3(0.26, 0.215, 0.115),
    grain.b,
  )
    .mul(grain.g.add(0.5))
    .add(lace.mul(0.13).mul(waterLight));
  const floor = new T.Mesh(bed, riverBed);
  floor.position.z = -488;
  scene.add(floor);
  const subsurface = new T.MeshBasicNodeMaterial();
  subsurface.transparent = true;
  subsurface.depthWrite = false;
  subsurface.fog = false;
  subsurface.side = T.BackSide;
  subsurface.blending = T.AdditiveBlending;
  const beamUV = vec2(
    ray.x.add(ray.y.mul(0.32)).mul(0.84).add(clock.mul(0.013)),
    ray.z.mul(0.24).add(clock.mul(0.012)),
  );
  const streak = texture(tex, beamUV).b;
  subsurface.colorNode = mix(tint, skyLight, 0.45);
  subsurface.opacityNode = ray.y
    .add(0.62)
    .clamp(0, 1)
    .mul(streak.pow(3).mul(0.48).add(0.032))
    .mul(waterLight);
  const scatterDome = new T.Mesh(
    new T.SphereGeometry(0.11, 20, 12),
    subsurface,
  );
  scatterDome.renderOrder = 10;
  scene.add(scatterDome);
  floor.rotation.x = -Math.PI / 2;
  // The hoop and bag share a metre-based frame with the fish.
  const crew = new T.Group(),
    basket = new T.Group();
  scene.add(crew);
  crew.add(basket);
  const guide = kit(crew, "Angler");
  const bronze = new T.MeshStandardMaterial({
    color: 0xe6ae54,
    metalness: 0.38,
    roughness: 0.32,
  });
  const shaft = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 1, 12), bronze);
  crew.add(shaft);
  const hoop = new T.Mesh(new T.TorusGeometry(1, 0.024, 8, 72), bronze);
  hoop.rotation.x = Math.PI / 2;
  basket.add(hoop);
  const strands: number[] = [];
  for (let j = 0; j < 10; j++)
    for (let i = 0; i < 48; i++) {
      const point = (row: number, col: number) => {
        const a = ((col + (row % 2) * 0.5) * Math.PI) / 24,
          r = Math.sqrt(1 - (row / 10) ** 2);
        strands.push(r * Math.cos(a), -row * 0.092, r * Math.sin(a));
      };
      for (const k of [0, j % 2 ? 1 : -1]) {
        point(j, i);
        point(j + 1, i + k);
      }
    }
  const netGeo = new T.BufferGeometry();
  netGeo.setAttribute("position", new T.Float32BufferAttribute(strands, 3));
  basket.add(
    new T.LineSegments(
      netGeo,
      new T.LineBasicMaterial({
        color: 0xbad4bf,
        transparent: true,
        opacity: 0.63,
      }),
    ),
  );
  const boat = new T.Group();
  scene.add(boat);
  const fleet = ["Skiff", "Canoe", "Launch"].map((n) => kit(boat, n));
  const player = kit(boat, "Angler", 0, 0.194, 0);
  player.rotation.y = Math.PI;
  const village = settlement(scene),
    landscape = terrain(scene),
    room = lodge();
  const models = [
    ...g.fish,
    ...Array.from({ length: 36 }, (_, i) => ({ id: "stream" + i })),
  ].map((f) => {
    const m = new T.Group();
    m.name = "fish-" + f.id;
    scene.add(m);
    return {
      m,
      key: "",
      model: undefined as ReturnType<typeof specimen> | undefined,
    };
  });
  const tigers = new Map<string, ReturnType<typeof specimen>>();
  const rod = new T.Group();
  cam.add(rod);
  rod.position.x = 0.14;
  const base = new V(0.205, -0.224, -0.49),
    tip = new V();
  const grip = kit(rod, "Grip");
  const spool = kit(grip, "Spool", -0.035, 0.063, -0.18);
  const handle = kit(grip, "Crank", -0.106, 0.063, -0.18);
  kit(grip, "Glove");
  const leftHand = kit(grip, "Retrieve");
  let grab = 0;

  const shafts = Array.from({ length: 22 }, (_, i) =>
    mesh(
      rod,
      new T.CylinderGeometry(0.98, 1.02, 1, 12),
      i % 6 === 0 ? "#354548" : "#172327",
      0,
      0,
      0,
      1,
      1,
      1,
    ),
  );
  const guides = [4, 7, 10, 13, 16, 18, 20, 21].map((i) => ({
    i,
    o: kit(rod, "GuideRing"),
  }));
  const thread = new T.Line(
    new T.BufferGeometry().setFromPoints(
      Array.from({ length: guides.length + 1 }, () => new V()),
    ),
    new T.LineBasicMaterial({
      color: 0xb7cfb3,
      transparent: true,
      opacity: 0.57,
    }),
  );
  thread.frustumCulled = false;
  rod.add(thread);
  const bob = kit(scene, "Float");
  let lastReel = 0;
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
  const flickerGeo = new T.BufferGeometry(),
    fireCoords = new T.BufferAttribute(new Float32Array(144 * 3), 3);
  flickerGeo.setAttribute("position", fireCoords);
  const flies = new T.Points(
    flickerGeo,
    new T.PointsMaterial({
      size: 0.066,
      color: 0xffe890,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  flies.frustumCulled = false;
  scene.add(flies);
  const rain = new T.BufferGeometry(),
    drops = new Float32Array(900);
  for (let i = 0; i < 900; i++) drops[i] = rand() * 24 - 12;
  rain.setAttribute("position", new T.BufferAttribute(drops, 3));
  const streaks = new Float32Array(1800);
  for (let i = 0; i < 300; i++) {
    const x = drops[3 * i],
      y = drops[3 * i + 1],
      z = drops[3 * i + 2];
    streaks.set([x, y, z, x + 0.017, y - 0.13, z], 6 * i);
  }
  rain.setAttribute("position", new T.BufferAttribute(streaks, 3));
  const shower = new T.LineSegments(
    rain,
    new T.LineBasicMaterial({
      color: 0xffffed,
      transparent: true,
      opacity: 0.22,
    }),
  );
  scene.add(shower);
  function resize(scale = 1) {
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    const density = Math.min(devicePixelRatio, 1.6) * scale;
    renderer.setPixelRatio(software ? Math.min(density, 0.56) : density);
    detailed = scale > 0.6 && !software;
    mirror.reflector.resolutionScale = Math.min(
      scale * 0.5,
      1024 / (width * renderer.getPixelRatio()),
    );
    renderer.setSize(width, height, false);
    cam.aspect = width / height;
    cam.updateProjectionMatrix();
  }
  resize();
  let lastCatch: Game["target"];
  const targetRing = new T.Mesh(
    new T.RingGeometry(0.79, 1, 64),
    new T.MeshBasicMaterial({
      color: 0xffcc64,
      side: T.DoubleSide,
      fog: false,
    }),
  );
  targetRing.rotation.x = -Math.PI / 2;
  scene.add(targetRing);
  const leaves = new T.InstancedMesh(
    bush,
    new T.MeshStandardMaterial({ color: "#829044" }),
    70,
  );
  const leaf = new T.Object3D();
  scene.add(leaves);
  const ferry = new T.Group();
  scenery.add(ferry);
  kit(ferry, "Ferry");
  kit(ferry, "Wheelhouse");
  const wake = [-1, 1].map((side) => {
    const w = mesh(
      ferry,
      cube,
      "#cccc9c",
      side * 2.45,
      0.055,
      6,
      0.18,
      0.04,
      11,
    );
    w.material.transparent = true;
    w.material.opacity = 0.26;
    w.rotation.y = side * 0.29;
    return w;
  });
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
    const zoomLens = photo && !land && !underwater && !third;
    const fov = zoomLens
      ? 20
      : g.tour.facilities.includes(4) && view === "chase"
        ? 77
        : 64;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    targetRing.visible =
      !photo &&
      !underwater &&
      (g.practice ||
        g.phase === "load" ||
        (g.tracked >= 0 && g.phase === "ready" && g.style === 0));
    const aim = castingPoint(g);
    targetRing.scale.setScalar(g.practice ? 1 : 0.8 + 0.05 * Math.sin(g.t * 4));
    targetRing.material.color.set(
      g.practice ? 0xffcc64 : water(aim, g.t).depth < 0.1 ? 0xff6044 : 0x9be5df,
    );
    targetRing.position.set(
      g.practice ? posts[0].x : aim.x,
      0.07,
      g.practice ? -g.goal : aim.z,
    );
    ferry.visible = Math.abs(g.z) < 75 && !underwater && !land;
    const ferryZ = 10 - (g.t % 52) * 3;
    ferry.position.set(river(ferryZ) + 13, 0.02 * Math.sin(g.t * 3), ferryZ);
    ferry.rotation.y = -Math.atan(
      (river(ferryZ - 1) - river(ferryZ + 1)) * 0.5,
    );
    wake.forEach(
      (w, i) => (w.position.y = 0.05 + 0.018 * Math.sin(g.t * 7 + i)),
    );
    leaves.visible = !land && !underwater;
    const localZ = Math.round(g.z / 40) * 40;
    for (let i = 0; i < 70; i++) {
      const z = localZ + ((i * 37 + g.t * 0.32) % 84) - 42;
      const x =
        river(z) +
        (i % 2 ? 1 : -1) * (width(z) - 4 - ((i * 13) % 8)) +
        0.4 * Math.sin(g.t * 0.5 + i);
      leaf.position.set(x, 0.046 + 0.016 * Math.sin(i + g.t * 2), z);
      leaf.rotation.set(0, i + 0.14 * g.t, 0.04);
      leaf.scale.set(0.12, 0.014, 0.06 + (i % 4) * 0.026);
      leaf.updateMatrix();
      leaves.setMatrixAt(i, leaf.matrix);
    }
    leaves.instanceMatrix.needsUpdate = true;
    leaves.frustumCulled = false;
    lighting(raining);
    const cover = 0.5 + 0.5 * Math.sin(g.t * 0.067 + g.tour.region);
    const dawn = Math.exp(-((g.hour - 5.8) ** 2) / 3.3);
    haze.density = (raining ? 0.015 : 0.0105) + 0.004 * dawn;
    sun.intensity =
      (0.5 +
        T.MathUtils.smoothstep(g.hour, 4.25, 5.6) *
          (1 - T.MathUtils.smoothstep(g.hour, 18.05, 19.65)) *
          (raining ? 1.45 : 2.35)) *
      (1 - 0.23 * cover);
    sun.target.position.set(g.x, 0, g.z);
    sun.position
      .copy(lightDir.value)
      .multiplyScalar(76)
      .add(sun.target.position);
    renderer.shadowMap.enabled = detailed && g.expedition.village;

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
    const town = g.expedition.village;
    village(g, close);
    scenery.visible = !(town || close || underwater);
    bank.visible = !g.tour.region && !(land || underwater);
    landscape(g, town || close || underwater);
    if (g.pursuit && g.event === 1) {
      const flash = g.t % 7 < 0.13 || (g.t % 7 > 0.28 && g.t % 7 < 0.34);
      sun.intensity = flash ? 5 : 0.62;
      haze.density = 0.024;
      lastLight = "";
    }
    for (const b of batches.values())
      b.visible = Math.abs(b.userData.z - g.z) < (software ? 97 : 151);
    clock.value = g.t;
    scene.fog = underwater ? murk : haze;
    surface.visible = true;
    sky.visible = !underwater;
    boat.visible = !(town || close || underwater);
    scene.background = underwater ? murk.color : null;
    weather.value = raining ? 1 : 0;
    flow.value = g.tour.region === 1 ? 2 : 1;
    tint.value.set(regions[g.tour.region] ?? regions[0]);
    const mat = (surface.material = underwater
      ? matBelow
      : detailed
        ? matFull
        : matLite);
    mat.opacity = underwater
      ? 0.96
      : zoomLens
        ? 0.52
        : land
          ? 0.31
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
    fleet.forEach((ship, i) => (ship.visible = g.tour.vessel === i));
    const roll = Math.sin(g.t * 1.67) * 0.014;
    boat.rotation.set(
      0.008 * Math.cos(g.t * 1.3),
      aboard ? -g.yaw : 0.18,
      roll,
      "YXZ",
    );
    player.visible = third && !tracking;
    player.rotation.x = roll * 1.7 + 0.041 * Math.sin(g.t * 1.4);
    player.rotation.z = roll * 0.7;

    cam.position.set(g.x, aboard ? 1.69 + boat.position.y : 2.08, g.z);
    if (town)
      cam.position.y = swim(g.x, g.z)
        ? 0.39 + 0.07 * Math.sin(g.t * 3)
        : 2.04 + 0.023 * Math.sin(g.t * 9) * Math.min(1, Math.abs(g.velocity));
    cam.rotation.set(pitch, -g.yaw, 0, "YXZ");
    if (tracking && focus) {
      const blend =
        (1 - T.MathUtils.smoothstep(range, 3.6, 6)) *
        (g.phase === "fight" ? 0.84 : 1);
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
      cam.translateZ(Math.max(5.1, 4.3 / cam.aspect));
      cam.translateX(g.tour.vessel === 2 ? 5.3 : 2.46);
      cam.position.y = 3.08;
      cam.lookAt(g.x, 1, g.z);
    }
    if (underwater) {
      if (
        g.pursuit &&
        !g.line &&
        dist(g, posts[g.local.site]) < 23 &&
        (!g.hunting || g.runSite === 3)
      ) {
        const f = g.trophy;
        cam.position.set(f.x + 1.2, -Math.max(0.35, f.depth), f.z + 2.85);
        cam.lookAt(f.x, -f.depth, f.z);
      } else if (g.line) {
        cam.position.set(h.x + 1, -Math.max(0.52, h.depth - 1.25), h.z + 2.2);
        cam.lookAt(h.x, -h.depth, h.z);
      } else {
        cam.translateZ(-7);
        cam.position.y = -0.68;
        cam.rotation.x = -0.04;
      }
    }
    crew.visible = land && g.age < netDuration;
    const scoop = T.MathUtils.smoothstep(g.age, 0.32, 1.25);
    const clear = crew.visible ? 0 : 1;
    if (land) {
      const fish = g.target!,
        len = fish.length;
      const y = water(fish, g.t).height;
      const rx = Math.max(0.42, len * 0.56),
        rz = Math.max(
          0.32,
          len * (g.tour.region === 3 && fish.kind === 5 ? 0.54 : 0.23),
        );
      crew.position.set(fish.x, y, fish.z);
      basket.scale.set(rx, Math.max(0.38, len * 0.25), rz);
      basket.position.set(
        0,
        -0.26 + 0.44 * scoop,
        -0.67 * (1 - T.MathUtils.smoothstep(g.age, 0, 0.81)),
      );
      guide.position.set(
        -0.42,
        -0.68 - 0.16 * (1 - scoop),
        -rz - 0.98 + 0.13 * scoop,
      );
      guide.rotation.set(0.34 - 0.22 * scoop, 0.29, 0);
      const grip = new V(0, 1.21, 0.441)
        .applyEuler(guide.rotation)
        .add(guide.position);
      const end = basket.position.clone().add(new V(0, 0, -rz));
      const axis = end.clone().sub(grip);
      shaft.position.lerpVectors(grip, end, 0.5);
      shaft.scale.y = axis.length() + 0.22;
      shaft.quaternion.setFromUnitVectors(new V(0, 1, 0), axis.normalize());
      // Fixed field of view across species and sizes, including on phones.
      const distance =
        Math.max(4.14 / cam.aspect, 2.28) /
        (2 * Math.tan((cam.fov * Math.PI) / 360));
      const angle = 0.42 + 0.25 * clear;
      const lift = 0.045 + 0.27 * (1 - clear);
      cam.position.set(
        fish.x,
        y + lift + distance * Math.sin(angle),
        fish.z + distance * Math.cos(angle),
      );
      cam.lookAt(fish.x, y + lift, fish.z);
    }
    habitat(g, cam, raining, land || underwater || !!departing, town);
    sky.position.copy(cam.position);
    disc.lookAt(cam.position);
    cam.updateMatrixWorld();
    const stream =
      g.expedition.active && !town
        ? g.expedition.near
            .slice()
            .sort(
              (a, b) =>
                Number(b === g.target) - Number(a === g.target) ||
                dist(a, g) - dist(b, g),
            )
            .slice(0, underwater ? 24 : 12)
        : [];
    models.forEach((slot, i) => {
      const f = g.fish[i] ?? stream[i - g.fish.length],
        region = g.tour.region,
        m = slot.m;
      if (!f || town) {
        m.visible = false;
        return;
      }
      m.visible = land ? g.target === f : dist(f, g) < 50;
      if (!m.visible) return;
      const ray = region === 3 && f.kind === 5;
      const key = region + "/" + f.kind + "/" + f.form;
      if (!slot.model || slot.key !== key) {
        slot.key = key;
        m.clear();
        if (region === 1 && f.kind === 5) {
          if (!tigers.has(f.id)) tigers.set(f.id, specimen(region, 5));
          slot.model = tigers.get(f.id)!;
        } else slot.model = specimen(region, f.kind, f.form);
        m.add(slot.model.group);
      }
      m.scale.setScalar(f.length);
      m.position.set(
        f.x,
        land && g.target === f
          ? water(f, g.t).height +
              0.045 +
              (0.12 * scoop - 0.16 * (1 - scoop)) * (1 - clear)
          : -f.depth,
        f.z,
      );
      if (land) {
        if (region === 1 && f.kind === 5) m.position.x += 0.07 * f.length;
        m.position.z += 0.44 * (1 - scoop);
      }
      m.rotation.y = land && g.target === f ? Math.PI / 2 : f.heading;
      m.rotation.z =
        land && g.target === f
          ? (ray ? 0.9 : -0.67) + 0.13 * Math.sin(17 * g.age) * (1 - scoop)
          : 0;
      m.rotation.x =
        g.phase === "fight" && g.target === f && f.depth < 0
          ? 0.6 * Math.cos(((g.age % 6) / 0.92) * Math.PI)
          : 0;
      const kick = Math.sin(g.t * (g.target === f && g.running ? 13 : 7) + i);
      slot.model.pose(g.t, kick, land);
      if (!land) m.rotation.y += kick * 0.075;
    });
    flies.visible =
      g.local.biome !== "alpine" &&
      !raining &&
      !land &&
      !underwater &&
      (g.hour < 6.5 || g.hour > 17.5);
    if (flies.visible) {
      const t = g.t;
      flies.material.opacity = Math.min(
        1,
        Math.max(0, Math.abs(g.hour - 12) - 5.5),
      );
      for (let i = 0; i < 144; i++) {
        const seed = i + 144 * Math.round((-g.z - i * 0.48) / (144 * 0.48));
        const z = -seed * 0.48 + Math.sin(i + t * 0.4);
        const x =
          river(z) +
          (i % 2 ? 1 : -1) * (width(z) - 5 + Math.sin(i * 44) * 4) +
          Math.sin(t * 0.64 + i);
        const y = 0.54 + 1.9 * Math.sin(i * 64) ** 2 + 0.33 * Math.cos(t + i);
        fireCoords.setXYZ(i, x, Math.sin(t * 2 + i * 33) > 0.18 ? y : -8, z);
      }
      fireCoords.needsUpdate = true;
    }
    motes.visible = underwater;
    motes.position.copy(cam.position);
    motes.position.y += Math.sin(g.t * 0.25);
    shower.visible = raining && !underwater;
    shower.position.copy(cam.position);
    shower.position.y = 10 - ((g.t * 6) % 12);
    rod.visible =
      !town && !photo && !underwater && !third && !land && !departing;
    rod.rotation.set(g.swayY, -g.swayX, -0.42 * g.swayX);
    rod.position.x =
      Math.min(0.098, cam.aspect * 0.19 - 0.125) +
      0.22 * (1 - T.MathUtils.smoothstep(range, 3.6, 6));
    line.visible = rod.visible;
    bob.rotation.z = 0.07 * Math.sin(g.t * 3.5);
    bob.visible = !!g.line && !land && g.phase !== "fight";
    const thickness = [0.75, 1, 1.22][g.rig] ?? 1;
    let prev = base;
    const up = new V(0, 1, 0);
    let idx = 0;
    const attr = thread.geometry.attributes.position;
    shafts.forEach((m, i) => {
      const u = (i + 1) / shafts.length;
      tip.set(
        base.x - 0.29 * u,
        base.y +
          (0.49 + (g.lift ? 0.34 : 0) + (g.phase === "load" ? 0.36 : 0)) * u -
          ((0.46 * g.force) / g.limit) * u * u,
        base.z - 2.04 * u,
      );
      const along = tip.clone().sub(prev);
      m.position.copy(prev).lerp(tip, 0.5);
      const radius = (0.0095 - 0.0069 * u) * thickness;
      m.scale.set(radius, along.length() + 0.001, radius);
      m.quaternion.setFromUnitVectors(up, along.normalize());
      if (i === 0) {
        grip.position.copy(base);
        grip.quaternion.setFromUnitVectors(new V(0, 0, -1), along);
        const eye = new V(-0.037, 0.065, -0.266)
          .applyQuaternion(grip.quaternion)
          .add(base);
        attr.setXYZ(0, eye.x, eye.y, eye.z);
      }
      if (guides[idx]?.i === i) {
        const eye = guides[idx++].o;
        eye.position.copy(tip);
        eye.quaternion.setFromUnitVectors(new V(0, 0, -1), along);
        eye.scale.setScalar((1.09 - 0.8 * u) * thickness);
        const pt = new V(0, 0.022 * eye.scale.y, 0)
          .applyQuaternion(eye.quaternion)
          .add(tip);
        attr.setXYZ(idx, pt.x, pt.y, pt.z);
        if (i === shafts.length - 1) tip.copy(pt);
      }
      prev = tip.clone();
    });
    attr.needsUpdate = true;
    if (g.reel) {
      handle.rotation.x += Math.max(0, Math.min(0.1, g.t - lastReel)) * 10;
      spool.rotation.x = handle.rotation.x * 4.7;
    }
    const dt = Math.min(0.1, Math.max(0, g.t - lastReel));
    grab = T.MathUtils.damp(grab, g.reel ? 1 : 0, 20, dt);
    leftHand.visible = grab > 0.015;
    leftHand.position
      .set(-0.044, 0.031, 0.057)
      .applyQuaternion(handle.quaternion)
      .add(handle.position);
    leftHand.position.y -= (1 - grab) * 0.37;
    leftHand.position.x -= (1 - grab) * 0.19;
    leftHand.rotation.set(
      0.16 * Math.sin(handle.rotation.x) * grab,
      0.11 * Math.cos(handle.rotation.x),
      0.27 * (1 - grab),
    );
    grip.rotateZ(0.055 * Math.sin(handle.rotation.x) * grab + 0.1 * g.swayX);
    lastReel = g.t;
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
      bob.scale.setScalar(0.31);
    } else bob.scale.setScalar(1);
    for (let i = 0; i <= 24; i++) {
      let u = i / 24,
        v = tip.clone().lerp(end, u);
      if (g.snag && g.phase === "fight") {
        const pivot = new V(g.snag.x, 0.11, g.snag.z);
        const split =
          tip.distanceTo(pivot) /
          (tip.distanceTo(pivot) + pivot.distanceTo(end));
        v =
          u < split
            ? tip.clone().lerp(pivot, u / split)
            : pivot.lerp(end, (u - split) / (1 - split));
      }
      const slack = Math.max(0, g.line - dist(g, h));
      v.y -=
        Math.sin(u * Math.PI) *
        (g.force ? 0.025 : g.line ? Math.min(1.2, 0.16 + slack * 0.28) : 0);
      line.geometry.attributes.position.setXYZ(i, v.x, v.y, v.z);
    }
    line.geometry.attributes.position.needsUpdate = true;
    const live = town
      ? []
      : g.fish.concat(stream).filter((f) => dist(f, g) < 28 && f.depth < 0.32);
    rings.forEach((r, i) => {
      let f = i === 0 && g.line ? h : live[Math.floor(i / 3)];
      if (
        i >= 8 &&
        i < 12 &&
        g.hunting &&
        g.tour.current.solved &&
        !g.line &&
        dist(g, g.wake) < 39
      ) {
        const w = g.wake;
        f = {
          x: w.x + 1.35 * Math.sin(i * 32 + g.t * 1.4),
          z: w.z + Math.cos(i * 31 + g.t),
          depth: 0,
        };
      } else if (i >= 16 && aboard && g.noise) {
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
      if (crew.visible && i < 3) {
        u = (g.age - 0.44 - i * 0.23) / 1.13;
        r.visible = u >= 0 && u < 1;
        if (!r.visible) return;
        r.position.copy(crew.position);
        r.position.y += 0.038;
        r.scale.set(0.28 + basket.scale.x * u * 1.55, 0.19 + u * 0.85, 1);
        r.material.color.set("#e5f8ed");
        r.material.opacity = (1 - u) * 0.8;
        return;
      }
      r.visible = !!f && !underwater && !land;
      if (!f) return;
      r.position.set(f.x, 0.048, f.z);
      r.material.opacity = (1 - u) * 0.68;
      r.material.color.set(
        g.pursuit && g.event === 7 && f && "rank" in f && Number(f.rank) >= 2
          ? "#ffbd41"
          : "#c1d6bc",
      );
      r.scale.setScalar((0.13 + u * 1.35) * (i >= 12 && i < 16 ? 0.22 : 1));
    });
    scatterDome.visible = underwater;
    scatterDome.position.copy(cam.position);
    murk.color.copy(tint.value).multiplyScalar(0.34 + waterLight.value * 0.48);
    murk.density =
      (g.local.biome === "alpine" ? 0.093 : 0.139) +
      (raining ? 0.037 : 0) +
      (g.noise ? 0.045 : 0);
    motes.material.opacity = raining ? 0.75 : 0.43;
    motes.rotation.y = g.t * 0.017;

    if (town) {
      leaves.visible = flies.visible = false;
      rings.forEach((r) => (r.visible = false));
      targetRing.visible = false;
    }
    renderer.render(scene, cam);
  }
  function framed(f: Game["fish"][number]) {
    const ndc = new V(f.x, -f.depth, f.z).project(cam);
    return (
      ndc.z > 0 && ndc.z < 1 && Math.abs(ndc.x) < 0.78 && Math.abs(ndc.y) < 0.72
    );
  }
  function reference() {
    const f = g.target!;
    const at = (k: number) =>
      (1 + new V(f.x + k, water(f, g.t).height + 0.045, f.z).project(cam).x) *
      50;
    return [at(-f.length / 2), at(f.length / 2)];
  }
  return {
    draw,
    resize,
    backend,
    renderer,
    interior: (x: number, z: number, yaw: number) =>
      room(g, renderer, cam.aspect, x, z, yaw),
    cam,
    framed,
    reference,
    rebind: (next: Game) => {
      g = next;
      lastCatch = undefined;
    },
  };
}
