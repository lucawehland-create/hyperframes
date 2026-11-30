// "Was wäre, wenn du so schnell rennen könntest wie der Schall?"
// 343 m/s = 1,235 km/h. Drag 0.5·1.2·343²·(Cd·A≈0.7) ≈ 49 kN (~5 t), power ≈ 17 MW.
// Stagnation heating v²/(2·cp) ≈ 58 K. Curve r = 100 m: a = v²/r ≈ 120 g.
// Hamburg–München ≈ 610 km ≈ 30 min. Energy ≈ 17 MW · 30 min / 25 % ≈ 29 Mio. kcal ≈ 14.000 pizzas.
import {
  THREE,
  W,
  H,
  mulberry32,
  clamp,
  lerp,
  smooth,
  V,
  C,
  std,
  box,
  cyl,
  fmt,
  makeRenderer,
  skyDome,
  textSprite,
  makePerson,
  setHud,
  register,
} from "./lib.js";

const renderer = makeRenderer();
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 20000);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
sun.position.set(-40, 70, 60);
scene.add(sun);
const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x4a5a30, 1.1);
scene.add(hemi);
const sky = skyDome(scene, "#4f8fd6", "#e2eef4", { radius: 6000 });

function glowTex(inner, outer) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner);
  gr.addColorStop(0.35, outer);
  gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const glow = (inner, outer, size) => {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex(inner, outer),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  s.scale.set(size, size, 1);
  return s;
};

// ================= the runner =================
function makeRunner() {
  const g = new THREE.Group();
  const p = makePerson(mulberry32(5), 1);
  // a red cape-like suit colour
  p.children[1].material = std(0xd83a3a);
  g.add(p);
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = cyl(0.11, 0.09, 0.85, 0x2a2e3a, 6);
    leg.geometry.translate(0, -0.42, 0);
    leg.position.set(0, 0.8, side * 0.14);
    g.add(leg);
    legs.push(leg);
  }
  p.children[0].visible = false; // hide the static legs capsule
  g.userData.legs = legs;
  g.userData.body = p;
  return g;
}
function animateRunner(r, t, speed = 1) {
  const ph = t * 14 * speed;
  r.userData.legs[0].rotation.z = Math.sin(ph) * 0.9;
  r.userData.legs[1].rotation.z = -Math.sin(ph) * 0.9;
  r.userData.body.rotation.z = -0.35;
  r.userData.body.position.y = Math.abs(Math.sin(ph)) * 0.08;
}

// ================= A/C: road through a town (along +x) =================
const town = new THREE.Group();
scene.add(town);
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(6000, 2000), std(0x7a9a4e));
  g.rotation.x = -Math.PI / 2;
  g.position.x = 2000;
  town.add(g);
  const road = box(5000, 0.05, 8, 0x4a4a50);
  road.position.set(2400, 0.03, 0);
  town.add(road);
  for (let i = 0; i < 250; i++) {
    const m = box(3, 0.06, 0.25, 0xf2f2f2);
    m.position.set(-100 + i * 20, 0.05, 0);
    town.add(m);
  }
}
const RUN = new THREE.Group();
const runner = makeRunner();
RUN.add(runner);
scene.add(RUN);
// houses with windows that shatter when the shock wave passes
const houses = [];
const shardN = 900;
const shards = new THREE.InstancedMesh(
  new THREE.TetrahedronGeometry(0.18, 0),
  std(0xbfe6ff, { transparent: true, opacity: 0.85, roughness: 0.1 }),
  shardN,
);
shards.frustumCulled = false;
town.add(shards);
const shardData = [];
{
  const rnd = mulberry32(7);
  for (let i = 0; i < 30; i++) {
    const side = i % 2 ? 1 : -1;
    const x = 285 + Math.floor(i / 2) * 22;
    const h = 7 + rnd() * 6;
    const b = box(10, h, 8, [0xe9e1d0, 0xc9a98a, 0xd7c6a5, 0xa8b6c4][i % 4]);
    b.position.set(x, h / 2, side * 11);
    town.add(b);
    const wins = [];
    for (let fl = 0; fl < 2; fl++)
      for (let k = 0; k < 3; k++) {
        const w = new THREE.Mesh(
          new THREE.PlaneGeometry(1.6, 1.4),
          new THREE.MeshBasicMaterial({ color: 0x9ad0f0 }),
        );
        w.position.set(x - 3 + k * 3, 2.2 + fl * 3, side * 6.98);
        if (side < 0) w.rotation.y = 0;
        else w.rotation.y = Math.PI;
        town.add(w);
        wins.push(w);
      }
    houses.push({ x, side, wins });
    for (let j = 0; j < shardN / 30; j++)
      shardData.push({
        h: i,
        x: x - 4 + rnd() * 8,
        y: 1.6 + rnd() * 4,
        z: side * 6.9,
        vx: (rnd() - 0.5) * 6,
        vy: rnd() * 4,
        vz: -side * (3 + rnd() * 5),
        r: rnd() * 6,
      });
  }
}
// bystanders who only hear you afterwards
const people = [];
{
  const rnd = mulberry32(19);
  for (let i = 0; i < 6; i++) {
    const p = makePerson(rnd, 1);
    p.position.set(612 + i * 7, 0, i % 2 ? 5.5 : -5.5);
    p.rotation.y = i % 2 ? Math.PI : 0;
    town.add(p);
    const ex = textSprite("!", "#ffd27a", 1.2, 0.3);
    ex.scale.set(1.2, 1.2, 1);
    ex.position.set(p.position.x, 2.6, p.position.z);
    town.add(ex);
    people.push({ p, ex });
  }
}
// Mach cone trailing the runner (opening backwards)
const machCone = new THREE.Mesh(
  new THREE.ConeGeometry(14, 30, 40, 1, true),
  new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
);
machCone.rotation.z = Math.PI / 2; // tip points to +x
scene.add(machCone);
const coneRings = [];
for (let i = 0; i < 6; i++) {
  const r = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.06, 6, 48),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }),
  );
  r.rotation.y = Math.PI / 2;
  scene.add(r);
  coneRings.push(r);
}
// speed streaks around the runner
const streakN = 160;
const streaks = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1, 0.03, 0.03),
  new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }),
  streakN,
);
streaks.frustumCulled = false;
scene.add(streaks);
const streakData = [];
{
  const rnd = mulberry32(23);
  for (let i = 0; i < streakN; i++)
    streakData.push([rnd(), 0.2 + rnd() * 2.6, (rnd() - 0.5) * 6, 1.5 + rnd() * 4]);
}
// air-pressure arrow and heat glow
const pushArrow = new THREE.Group();
{
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3, 10), mat);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 1.5;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.9, 12), mat);
  head.rotation.z = Math.PI / 2;
  head.position.x = -0.3;
  pushArrow.add(shaft, head);
  const lab = textSprite("5 t", "#ffd27a", 2.4, 0.6);
  lab.position.set(1.6, 0.9, 0);
  pushArrow.add(lab);
}
scene.add(pushArrow);
const heat = glow("rgba(255,230,160,0.9)", "rgba(255,100,30,0.55)", 4);
scene.add(heat);

// ================= B: map Hamburg -> München (x = -8000) =================
const mapSt = new THREE.Group();
mapSt.position.x = -8000;
scene.add(mapSt);
const P = (lon, lat) => new THREE.Vector2((lon - 10.4) * 6.3, -(lat - 51.1) * 10);
const DE = [
  [6.1, 50.8],
  [5.9, 51.8],
  [7.0, 52.2],
  [7.0, 53.3],
  [8.6, 53.9],
  [9.0, 54.8],
  [10.0, 54.9],
  [11.1, 54.0],
  [12.5, 54.5],
  [14.2, 53.9],
  [14.4, 53.3],
  [14.6, 52.5],
  [14.8, 51.0],
  [14.0, 50.9],
  [12.3, 50.2],
  [12.6, 49.6],
  [13.8, 48.8],
  [13.0, 47.6],
  [10.5, 47.5],
  [9.6, 47.6],
  [7.6, 47.6],
  [7.5, 48.1],
  [8.2, 49.0],
  [6.4, 49.4],
  [6.3, 50.1],
].map(([a, b]) => P(a, b));
{
  const shape = new THREE.Shape(DE.map((p) => new THREE.Vector2(p.x, -p.y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, std(0x7aa05a));
  m.position.y = -0.6;
  mapSt.add(m);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), std(0x5a8ab0));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.7;
  mapSt.add(sea);
}
const HH = P(10.0, 53.55),
  MU = P(11.58, 48.14);
for (const [p, n] of [
  [HH, "HAMBURG"],
  [MU, "MÜNCHEN"],
]) {
  const d = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  d.position.set(p.x, 0.5, p.y);
  const l = textSprite(n, "#ffffff", 14, 3.5);
  l.position.set(p.x + 7, 3, p.y);
  mapSt.add(d, l);
}
const mapDot = glow("rgba(255,255,255,1)", "rgba(255,90,60,0.8)", 6);
mapSt.add(mapDot);
const mapLine = new THREE.Mesh(
  new THREE.BoxGeometry(1, 0.2, 0.6),
  new THREE.MeshBasicMaterial({ color: 0xff5a3a }),
);
mapSt.add(mapLine);

// ================= F: curve (x = 6000) =================
const curve = new THREE.Group();
curve.position.x = 6000;
scene.add(curve);
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), std(0x7a9a4e));
  g.rotation.x = -Math.PI / 2;
  curve.add(g);
  const ring = new THREE.Mesh(new THREE.RingGeometry(96, 104, 80, 1, 0, Math.PI), std(0x4a4a50));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  curve.add(ring);
  const straight = box(300, 0.05, 8, 0x4a4a50);
  straight.position.set(-100, 0.05, 150);
  straight.rotation.y = Math.PI / 2;
  const straight2 = box(300, 0.05, 8, 0x4a4a50);
  straight2.position.set(100, 0.05, 150);
  straight2.rotation.y = Math.PI / 2;
  curve.add(straight, straight2);
  for (let i = 0; i < 20; i++) {
    const tr = new THREE.Mesh(new THREE.ConeGeometry(3, 9, 7), std(0x2f6a34));
    tr.position.set(-180 + i * 9, 4.5, -60 - (i % 3) * 8);
    curve.add(tr);
  }
}
const curveRunner = makeRunner();
curveRunner.scale.setScalar(3);
curve.add(curveRunner);
const pathLine = new THREE.Mesh(
  new THREE.BoxGeometry(1, 0.3, 1.2),
  new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.8 }),
);
curve.add(pathLine);
const gLabel = textSprite("120 g", "#ff6a5a", 40, 10);
gLabel.position.set(-95, 22, -30);
curve.add(gLabel);

// ================= G: pizzas (x = 9000) =================
const pz = new THREE.Group();
pz.position.x = 9000;
scene.add(pz);
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), std(0xc8b898));
  g.rotation.x = -Math.PI / 2;
  pz.add(g);
}
const PN = 10000;
const pizzas = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(0.33, 0.33, 0.06, 12),
  std(0xe8a040),
  PN,
);
pizzas.frustumCulled = false;
pz.add(pizzas);
const pizzaBoxes = []; // 100 stacks x 100
{
  const rnd = mulberry32(3);
  for (let i = 0; i < PN; i++) {
    const s = Math.floor(i / 100),
      lvl = i % 100;
    pizzaBoxes.push([(s % 10) * 0.9 - 4, lvl * 0.07 + 0.03, Math.floor(s / 10) * 0.9 - 4, rnd()]);
    pizzas.setColorAt(i, C(rnd() > 0.5 ? 0xe8a040 : 0xd8803a));
  }
}
const eater = makePerson(mulberry32(5), 1);
eater.children[1].material = std(0xd83a3a);
eater.position.set(6, 0, 2);
eater.rotation.y = -0.8;
pz.add(eater);

// ================= story =================
const dummy = new THREE.Object3D();
// runner x along the road (visual slow motion)
function runX(t) {
  if (t < 5.4) return 0;
  if (t < 9.6) return 30 * Math.pow((t - 5.4) / 4.2, 2) * 4.2;
  return 126 + (t - 9.6) * 30;
}
function renderAt(t) {
  const st =
    t < 9.6
      ? "road"
      : t < 14.3
        ? "map"
        : t < 29.8
          ? "road"
          : t < 53.8
            ? "close"
            : t < 60.3
              ? "curve"
              : "pizza";
  town.visible = st === "road" || st === "close";
  mapSt.visible = st === "map";
  curve.visible = st === "curve";
  pz.visible = st === "pizza";
  RUN.visible = st === "road" || st === "close";

  // ----- runner on the road -----
  const x = st === "close" ? 600 + (t - 29.8) * 30 : runX(t);
  RUN.position.set(x, 0, 0);
  animateRunner(runner, t, t < 5.4 ? 0 : 1);
  if (t < 5.4) {
    runner.userData.body.rotation.z = -0.15;
    runner.userData.legs.forEach((l) => (l.rotation.z = 0));
  }
  const fast = t >= 9.0 && RUN.visible;
  machCone.visible = fast && st === "road";
  machCone.position.set(x - 15, 1.2, 0);
  coneRings.forEach((r, i) => {
    const u = ((t * 1.5 + i / coneRings.length) % 1) * 30;
    r.visible = machCone.visible;
    r.position.set(x - u, 1.2, 0);
    r.scale.setScalar(0.5 + (u / 30) * 14);
    r.material.opacity = 0.5 * (1 - u / 30);
  });
  streaks.visible = fast;
  streakData.forEach(([ph, y, z, len], i) => {
    const u = (ph + t * 2.2) % 1;
    dummy.position.set(x + 8 - u * 26, y, z);
    dummy.scale.set(len, 1, 1);
    dummy.updateMatrix();
    streaks.setMatrixAt(i, dummy.matrix);
  });
  streaks.instanceMatrix.needsUpdate = true;
  // windows shatter when the cone reaches them (just after the runner passes)
  for (const hs of houses) {
    const broken = RUN.visible && st === "road" && t >= 14.3 && x - hs.x > 4;
    hs.wins.forEach((w) => w.material.color.set(broken ? 0x2a2e3a : 0x9ad0f0));
  }
  shardData.forEach((d, i) => {
    const hs = houses[d.h];
    const tb = 9.6 + (hs.x + 4 - 126) / 30;
    const u = t - tb;
    if (st !== "road" || t < 14.3 || u < 0 || u > 2.5) dummy.scale.setScalar(0.0001);
    else {
      dummy.position.set(
        d.x + d.vx * u,
        Math.max(0.1, d.y + d.vy * u - 4.9 * u * u),
        d.z + d.vz * u,
      );
      dummy.rotation.set(d.r + u * 6, d.r * 2 + u * 4, 0);
      dummy.scale.setScalar(1);
    }
    dummy.updateMatrix();
    shards.setMatrixAt(i, dummy.matrix);
  });
  shards.instanceMatrix.needsUpdate = true;
  // bystanders: '!' only once the Mach cone has swept past them
  people.forEach(({ p, ex }) => {
    const heard = x - p.position.x > 12;
    ex.visible = heard && st === "road";
    p.rotation.y = (p.position.z > 0 ? Math.PI : 0) + (heard ? (p.position.z > 0 ? 0.6 : -0.6) : 0);
  });
  // close-up effects
  pushArrow.visible = st === "close" && t < 41.8;
  pushArrow.position.set(x + 1.6, 1.3, 0);
  pushArrow.scale.setScalar(1 + Math.sin(t * 8) * 0.05);
  const hk = smooth(42, 47, t);
  heat.visible = st === "close" && t >= 41.8;
  heat.position.set(x + 0.4, 1.2, 0);
  heat.scale.setScalar(2.5 + hk * 2.5 + Math.sin(t * 20) * 0.15);
  heat.material.opacity = 0.4 + hk * 0.6;
  runner.userData.body.children[1].material.emissive = C(0xff5a1a);
  runner.userData.body.children[1].material.emissiveIntensity = st === "close" ? hk * 0.6 : 0;

  // ----- map -----
  const mk = smooth(9.9, 13.8, t);
  const mp = V(lerp(HH.x, MU.x, mk), 1.2, lerp(HH.y, MU.y, mk));
  mapDot.position.copy(mp);
  const len = Math.hypot(mp.x - HH.x, mp.z - HH.y);
  mapLine.scale.set(Math.max(len, 0.01), 1, 1);
  mapLine.position.set((HH.x + mp.x) / 2, 0.5, (HH.y + mp.z) / 2);
  mapLine.rotation.y = -Math.atan2(mp.z - HH.y, mp.x - HH.x);

  // ----- curve: you can't turn, you fly straight on -----
  const ck = clamp((t - 54.2) / 3.2);
  // come up the left straight towards the curve, then continue straight past it
  const cz = lerp(220, -60, ck);
  curveRunner.position.set(-100, 0, cz);
  curveRunner.rotation.set(cz < 0 ? (t - 56) * 6 : 0, Math.PI / 2, 0);
  curveRunner.position.y = cz < 0 ? Math.min(-cz * 0.15, 8) : 0;
  animateRunner(curveRunner, t, 1);
  pathLine.scale.set(1, 1, Math.max(0.01, 220 - cz));
  pathLine.position.set(-100, 0.2, (220 + cz) / 2);
  pathLine.rotation.y = 0;
  gLabel.visible = t >= 55.5;

  // ----- pizzas -----
  const pk = smooth(60.6, 69.5, t);
  pizzaBoxes.forEach(([px, py, pzz], i) => {
    dummy.position.set(px, py, pzz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(i < PN * pk ? 1 : 0.0001);
    dummy.updateMatrix();
    pizzas.setMatrixAt(i, dummy.matrix);
  });
  pizzas.instanceMatrix.needsUpdate = true;

  // ----- camera -----
  let pos, look;
  if (st === "road" && t < 9.6) {
    const k = smooth(0, 9.6, t);
    pos = V(x - lerp(6, 14, k), lerp(2.2, 4, k), lerp(5, 9, k));
    look = V(x + 2, 1.2, 0);
  } else if (st === "map") {
    pos = V(-8000 + 2, 105, 62);
    look = V(-8000 + 2, 0, 2);
  } else if (st === "road") {
    if (t < 24.3) {
      const k = smooth(14.3, 24.3, t);
      pos = V(x - lerp(24, 30, k), lerp(18, 22, k), lerp(6, 8, k));
      look = V(x - 2, 1, 0);
    } else {
      // a fixed camera among the bystanders, the runner flashes past
      pos = V(640, 2.4, 15);
      look = V(626, 1.6, 0);
    }
  } else if (st === "close") {
    pos = V(x + 1.2, 1.6, 6.2);
    look = V(x + 0.6, 1.1, 0);
  } else if (st === "curve") {
    pos = V(6000 - 100 + 40, 70, 110);
    look = V(6000 - 95, 0, 0);
  } else {
    const k = smooth(60.3, 80, t);
    pos = V(9000 + lerp(9, 12, k), lerp(3.5, 9, k), lerp(9, 14, k));
    look = V(9000, lerp(1, 3, k), 0);
  }
  cam.position.copy(pos);
  cam.lookAt(look);
  sky.position.copy(cam.position);
  renderer.render(scene, cam);

  // ----- HUD -----
  const kmh = t < 5.4 ? 0 : Math.round(1235 * smooth(5.4, 9.2, t));
  if (t < 9.6) setHud(t, "DEINE GESCHWINDIGKEIT", fmt(kmh) + " km/h", "SCHALL: 1.235 KM/H");
  else if (t < 14.3)
    setHud(t, "HAMBURG → MÜNCHEN", Math.round(30 * mk) + " min", "610 KM LUFTLINIE");
  else if (t < 24.3) setHud(t, "ÜBERSCHALLKNALL", "Fenster", "ZERSPRINGEN HINTER DIR");
  else if (t < 29.8) setHud(t, "DIE LEUTE HÖREN DICH", "danach", "DER KNALL KOMMT HINTERHER");
  else if (t < 36.3) setHud(t, "LUFTWIDERSTAND", "≈ 5 Tonnen", "WIE EIN LKW, DER DICH DRÜCKT");
  else if (t < 41.8) setHud(t, "DEINE LEISTUNG", "≈ 17 MW", "USAIN BOLT: ≈ 2,5 KW");
  else if (t < 53.8)
    setHud(
      t,
      "LUFT VOR DIR",
      "≈ " + Math.round(20 + 58 * smooth(42, 47, t)) + " °C",
      "SAUNA: 80–100 °C",
    );
  else if (t < 60.3) setHud(t, "KURVE · 100 M RADIUS", "120 g", "KAMPFJET-PILOT: MAX. ≈ 9 G");
  else if (t < 65)
    setHud(t, "ENERGIE FÜR 30 MIN", "≈ 29 Mio. kcal", "MUSKELN: NUR 25 % WIRKUNGSGRAD");
  else setHud(t, "PIZZAS", pk < 1 ? fmt(PN * pk) : "über 10.000", "FÜR EINMAL HAMBURG – MÜNCHEN");
}
register(renderAt);
