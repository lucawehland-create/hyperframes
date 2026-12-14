// "Was wäre, wenn der Weihnachtsmann wirklich alle Geschenke in einer Nacht verteilen müsste?"
// Rough numbers: ~2 bn children, ~1/3 celebrate -> ~700 M children, ~250 M households.
// 31 h of night across time zones -> ~2,200 houses per second. ~0.45 km between stops
// -> ~110 M km in 31 h ≈ 1,000 km/s ≈ 2,900 × speed of sound.
// ~1 kg per present -> ~700,000 t; ~150 kg per reindeer -> ~4.7 M reindeer.
import {
  THREE,
  W,
  H,
  mulberry32,
  lerp,
  smooth,
  V,
  C,
  std,
  box,
  ellipsoid,
  cone,
  cyl,
  fmt,
  makeRenderer,
  starField,
  textSprite,
  makePerson,
  setHud,
  register,
} from "./lib.js";

const renderer = makeRenderer();
const scene = new THREE.Scene();
scene.background = C(0x0a1028);
const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 20000);
const moon = new THREE.DirectionalLight(0xb8c8ff, 1.5);
moon.position.set(-40, 60, 30);
scene.add(moon);
const hemi = new THREE.HemisphereLight(0x8aa0e0, 0x2a2a3a, 0.9);
scene.add(hemi);
const stars = starField(scene, 2000, 9000, 12);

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

// ================= models =================
function makeReindeer(rnd) {
  const g = new THREE.Group();
  const c = [0x8a5a3a, 0x7a4a2a, 0x9a6a4a][Math.floor(rnd() * 3)];
  const body = ellipsoid(0.75, 0.42, 0.38, c, 8);
  body.position.y = 1.15;
  const neck = cyl(0.14, 0.18, 0.7, c, 6);
  neck.position.set(0.7, 1.5, 0);
  neck.rotation.z = -0.6;
  const head = ellipsoid(0.28, 0.2, 0.18, c, 8);
  head.position.set(1.0, 1.85, 0);
  const nose = ellipsoid(0.07, 0.07, 0.07, 0x2a1a12, 6);
  nose.position.set(1.27, 1.8, 0);
  g.add(body, neck, head, nose);
  for (const side of [-1, 1]) {
    const a = cyl(0.03, 0.03, 0.6, 0xd8c8a8, 4);
    a.position.set(0.95, 2.2, side * 0.14);
    a.rotation.set(side * 0.5, 0, 0.3);
    const b = cyl(0.025, 0.025, 0.3, 0xd8c8a8, 4);
    b.position.set(1.05, 2.35, side * 0.28);
    b.rotation.set(side * 1.1, 0, -0.4);
    g.add(a, b);
  }
  const legs = [];
  for (const [x, z] of [
    [0.45, 0.2],
    [0.45, -0.2],
    [-0.45, 0.2],
    [-0.45, -0.2],
  ]) {
    const l = cyl(0.07, 0.06, 0.85, c, 5);
    l.geometry.translate(0, -0.42, 0);
    l.position.set(x, 0.95, z);
    g.add(l);
    legs.push(l);
  }
  g.userData.legs = legs;
  return g;
}
function makeSanta() {
  const g = new THREE.Group();
  const p = makePerson(mulberry32(1), 1);
  p.children[1].material = std(0xd02a2a);
  p.children[0].material = std(0xd02a2a);
  const beard = ellipsoid(0.22, 0.22, 0.12, 0xf4f4f4, 8);
  beard.position.set(0, 1.42, 0.16);
  const hat = cone(0.25, 0.45, 0xd02a2a, 10);
  hat.position.set(0, 1.92, 0);
  const pom = ellipsoid(0.08, 0.08, 0.08, 0xffffff, 6);
  pom.position.set(0, 2.15, 0);
  g.add(p, beard, hat, pom);
  return g;
}
function makeSleigh() {
  const g = new THREE.Group();
  const body = box(2.6, 1.0, 1.5, 0xb81e1e);
  body.position.y = 0.95;
  const back = box(0.3, 1.0, 1.5, 0xb81e1e);
  back.position.set(-1.2, 1.7, 0);
  const trim = box(2.65, 0.1, 1.55, 0xe8c84a);
  trim.position.y = 1.47;
  g.add(body, back, trim);
  for (const side of [-1, 1]) {
    const r = box(3.2, 0.08, 0.08, 0xe8c84a);
    r.position.set(0.1, 0.25, side * 0.6);
    const curl = cyl(0.04, 0.04, 0.6, 0xe8c84a, 5);
    curl.position.set(1.7, 0.5, side * 0.6);
    curl.rotation.z = 0.6;
    g.add(r, curl);
  }
  const sack = ellipsoid(0.6, 0.65, 0.55, 0x8a6a3a, 8);
  sack.position.set(-0.4, 1.9, 0);
  g.add(sack);
  const santa = makeSanta();
  santa.position.set(0.5, 0.6, 0);
  santa.rotation.y = Math.PI / 2;
  santa.scale.setScalar(0.8);
  g.add(santa);
  return g;
}
// a sleigh with a team of 4 reindeer in front (+x)
function makeTeam() {
  const g = new THREE.Group();
  g.add(makeSleigh());
  const rnd = mulberry32(4);
  const deer = [];
  for (let i = 0; i < 4; i++) {
    const r = makeReindeer(rnd);
    r.position.set(3.5 + Math.floor(i / 2) * 2.2, 0, i % 2 ? 0.55 : -0.55);
    r.scale.setScalar(0.8);
    g.add(r);
    deer.push(r);
  }
  const rudolph = glow("rgba(255,120,120,1)", "rgba(255,40,40,0.6)", 0.8);
  rudolph.position.set(6.7, 1.45, -0.55);
  g.add(rudolph);
  g.userData.deer = deer;
  return g;
}
function gallop(team, t) {
  team.userData.deer.forEach((d, i) =>
    d.userData.legs.forEach(
      (l, j) => (l.rotation.z = Math.sin(t * 10 + i + (j < 2 ? 0 : Math.PI)) * 0.6),
    ),
  );
}
// snowy house
function makeHouse(rnd, w = 6, h = 4) {
  const g = new THREE.Group();
  const body = box(w, h, 5, [0xd8c8b0, 0xc8a888, 0xb8c0c8, 0xe0d0c0][Math.floor(rnd() * 4)]);
  body.position.y = h / 2;
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 3.8, 2.4, 4), std(0xf2f6fa));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(w / 5.2, 1, 1);
  roof.position.y = h + 1.2;
  const chim = box(0.7, 1.6, 0.7, 0x8a4a3a);
  chim.position.set(w * 0.25, h + 1.8, 0.8);
  g.add(body, roof, chim);
  for (let k = 0; k < 2; k++) {
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0xffd27a }),
    );
    win.position.set(-w / 4 + k * (w / 2), h * 0.55, 2.51);
    g.add(win);
  }
  return g;
}

// ================= A/C/G: snowy village (origin) =================
const village = new THREE.Group();
scene.add(village);
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), std(0xe8eef6));
  g.rotation.x = -Math.PI / 2;
  village.add(g);
  const rnd = mulberry32(9);
  for (let i = 0; i < 90; i++) {
    const h = makeHouse(rnd, 5 + rnd() * 3, 3.5 + rnd() * 2);
    h.position.set(-40 + (i % 10) * 12 + rnd() * 3, 0, 20 - Math.floor(i / 10) * 14 - rnd() * 3);
    h.rotation.y = (rnd() - 0.5) * 0.3;
    village.add(h);
  }
  for (let i = 0; i < 60; i++) {
    const tr = cone(1.6, 5, 0x2a5a3a, 7);
    tr.position.set(-60 + rnd() * 160, 2.5, -120 - rnd() * 60);
    village.add(tr);
  }
  // a Christmas tree with lights in the square
  const xt = cone(2.4, 7, 0x2a6a3a, 9);
  xt.position.set(16, 3.5, 30);
  const star = glow("rgba(255,240,180,1)", "rgba(255,200,80,0.7)", 3);
  star.position.set(16, 7.4, 30);
  village.add(xt, star);
}
const team = makeTeam();
scene.add(team);
// presents on the roof / gifts sparkle where the sleigh has been
const sparkN = 300;
const sparks = new THREE.Points(
  new THREE.BufferGeometry(),
  new THREE.PointsMaterial({
    size: 10,
    sizeAttenuation: false,
    map: glowTex("rgba(255,250,220,1)", "rgba(255,210,120,0.7)"),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
);
{
  const rnd = mulberry32(31);
  const pos = new Float32Array(sparkN * 3);
  for (let i = 0; i < sparkN; i++)
    pos.set([-40 + (i % 10) * 12 + rnd() * 3, 7, 20 - Math.floor((i % 90) / 10) * 14], i * 3);
  sparks.geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  sparks.frustumCulled = false;
  village.add(sparks);
}
const streakN = 120;
const streaks = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1, 0.04, 0.04),
  new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }),
  streakN,
);
streaks.frustumCulled = false;
scene.add(streaks);
const sdata = [];
{
  const rnd = mulberry32(5);
  for (let i = 0; i < streakN; i++)
    sdata.push([rnd(), (rnd() - 0.5) * 6, (rnd() - 0.5) * 8, 2 + rnd() * 6]);
}
// Christkind: a small glowing figure with wings
const angel = new THREE.Group();
{
  const p = makePerson(mulberry32(3), 0.6);
  p.children.forEach(
    (c) => (c.material = std(0xfff4d8, { emissive: 0xffd88a, emissiveIntensity: 0.6 })),
  );
  angel.add(p);
  for (const side of [-1, 1]) {
    const w = ellipsoid(0.5, 0.25, 0.04, 0xffffff, 8);
    w.material.emissive = new THREE.Color(0xd8e0ff);
    w.material.emissiveIntensity = 0.7;
    w.material.transparent = true;
    w.material.opacity = 0.8;
    w.position.set(0, 0.8, side * 0.3);
    w.rotation.x = side * 0.8;
    w.name = side < 0 ? "wl" : "wr";
    angel.add(w);
  }
  const halo = glow("rgba(255,245,200,1)", "rgba(255,200,90,0.6)", 3.2);
  halo.position.y = 0.6;
  angel.add(halo);
  scene.add(angel);
}

// ================= B: globe with night side (x = -8000) =================
const globe = new THREE.Group();
globe.position.x = -8000;
scene.add(globe);
const earth = new THREE.Group();
globe.add(earth);
{
  const geo = new THREE.IcosahedronGeometry(10, 4).toNonIndexed();
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 30,
      y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 30,
      z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 30;
    const land = Math.sin(x * 3.1 + 1) + Math.sin(y * 4.3 + 2) + Math.sin(z * 3.7) > 0.9;
    c.set(Math.abs(y) > 0.86 ? 0xf2f6fa : land ? 0x4f8a3a : 0x2a5fb0);
    for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  earth.add(new THREE.Mesh(geo, std(0xffffff, { vertexColors: true })));
}
const globeSun = new THREE.DirectionalLight(0xfff4e0, 3);
globeSun.position.set(-8000 + 100, 0, 0);
globeSun.target.position.set(-8000, 0, 0);
scene.add(globeSun, globeSun.target);
const globeSleigh = glow("rgba(255,255,255,1)", "rgba(255,80,80,0.8)", 2.4);
globe.add(globeSleigh);
const trailN = 50;
const trail = new THREE.Points(
  new THREE.BufferGeometry(),
  new THREE.PointsMaterial({ color: 0xffd27a, size: 4, sizeAttenuation: false }),
);
trail.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(trailN * 3), 3));
trail.frustumCulled = false;
globe.add(trail);

// ================= E: presents mountain + reindeer herd (x = 3000) =================
const cargo = new THREE.Group();
cargo.position.x = 3000;
scene.add(cargo);
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), std(0xe8eef6));
  g.rotation.x = -Math.PI / 2;
  cargo.add(g);
}
const giftN = 2400;
const gifts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std(0xffffff), giftN);
gifts.frustumCulled = false;
cargo.add(gifts);
const giftData = [];
{
  const rnd = mulberry32(17);
  const cols = [0xd02a2a, 0x2a8a3a, 0x2a5ab8, 0xe8c84a, 0xf2f2f2, 0x8a3ab8];
  for (let i = 0; i < giftN; i++) {
    const a = rnd() * Math.PI * 2,
      r = Math.sqrt(rnd()) * 22;
    const h = (1 - r / 22) * 26 * rnd() + 0.5;
    giftData.push([Math.cos(a) * r, h, Math.sin(a) * r - 30, 0.8 + rnd() * 1.4, rnd() * 3, rnd()]);
    gifts.setColorAt(i, C(cols[i % cols.length]));
  }
}
const bigSleigh = makeSleigh();
bigSleigh.scale.setScalar(2);
bigSleigh.position.set(0, 0, 8);
bigSleigh.rotation.y = -0.4;
cargo.add(bigSleigh);
const herdN = 1600;
const herdBody = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), std(0x8a5a3a), herdN);
const herdHead = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), std(0x7a4a2a), herdN);
herdBody.frustumCulled = herdHead.frustumCulled = false;
cargo.add(herdBody, herdHead);

// ================= F: burning sleigh in the sky (x = 6000) =================
const burn = new THREE.Group();
burn.position.x = 6000;
scene.add(burn);
const burnTeam = makeTeam();
burn.add(burnTeam);
const plasma = glow("rgba(255,250,220,1)", "rgba(255,120,40,0.8)", 6);
burn.add(plasma);
const plasmaTail = [];
for (let i = 0; i < 8; i++) {
  const s = glow("rgba(255,200,120,0.9)", "rgba(255,80,20,0.5)", 5 - i * 0.4);
  burn.add(s);
  plasmaTail.push(s);
}
const meteor = glow("rgba(255,255,230,1)", "rgba(140,200,255,0.7)", 3);
burn.add(meteor);
const meteorLabel = textSprite("METEOR", "#a8d8ff", 8, 2);
burn.add(meteorLabel);
const debrisN = 200;
const debris = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(0.15, 0),
  new THREE.MeshBasicMaterial({ color: 0xffb060 }),
  debrisN,
);
debris.frustumCulled = false;
burn.add(debris);

// ================= story =================
const dummy = new THREE.Object3D();
function renderAt(t) {
  const st =
    t < 14.3
      ? "village"
      : t < 19
        ? "globe"
        : t < 29.8
          ? "village"
          : t < 36.3
            ? "burn"
            : t < 48.3
              ? "cargo"
              : t < 65
                ? "burn"
                : "village";
  village.visible = st === "village";
  globe.visible = st === "globe";
  cargo.visible = st === "cargo";
  burn.visible = st === "burn";
  team.visible = st === "village" && t < 65;
  angel.visible = st === "village" && t >= 66;
  globeSun.intensity = st === "globe" ? 3 : 0;
  moon.intensity = st === "globe" ? 0.15 : 1.5;
  hemi.intensity = st === "globe" ? 0.15 : st === "cargo" ? 1.3 : 0.9;
  scene.background = C(st === "burn" ? 0x06081a : 0x0a1028);

  // ----- village / sleigh -----
  let tp;
  if (t < 5.4)
    tp = V(-6, 9.6, 6); // parked on a roof
  else if (t < 14.3)
    tp = V(-6 + Math.pow(t - 5.4, 2) * 1.2, 9.6 + (t - 5.4) * 1.2, 6 - (t - 5.4) * 1.4);
  else {
    // zigzag from house to house, faster and faster
    const u = (t - 19) * lerp(1.2, 6, smooth(19, 29, t));
    tp = V(
      -40 + ((u * 12) % 120),
      10 + Math.sin(u * 3) * 1.2,
      20 - (Math.floor((u * 12) / 120) % 9) * 14,
    );
  }
  team.position.copy(tp);
  team.rotation.y = 0;
  gallop(team, t);
  // sparkles mark visited houses
  const visited =
    t < 19 ? 0 : Math.min(sparkN, Math.floor((t - 19) * lerp(3, 40, smooth(19, 28, t))));
  sparks.geometry.setDrawRange(0, visited);
  streaks.visible = (st === "village" && t >= 24.3 && t < 29.8) || st === "burn";
  const sp = st === "burn" ? burnTeam.position : tp;
  const sx = st === "burn" ? 6000 + sp.x : sp.x;
  sdata.forEach(([ph, y, z, len], i) => {
    const u = (ph + t * 3) % 1;
    dummy.position.set(sx + 10 - u * 30, sp.y + 1 + y, sp.z + z);
    dummy.scale.set(len, 1, 1);
    dummy.updateMatrix();
    streaks.setMatrixAt(i, dummy.matrix);
  });
  streaks.instanceMatrix.needsUpdate = true;

  // ----- Christkind -----
  const ak = smooth(66, 80, t);
  angel.position.set(lerp(-14, 14, ak), 13 + Math.sin(t * 1.5) * 0.6, lerp(36, 26, ak));
  angel.scale.setScalar(1.8);
  angel.rotation.y = -0.6;
  angel.getObjectByName("wl").rotation.x = -0.8 + Math.sin(t * 6) * 0.3;
  angel.getObjectByName("wr").rotation.x = 0.8 - Math.sin(t * 6) * 0.3;

  // ----- globe -----
  earth.rotation.y = t * 0.5;
  const gk = (t - 14.3) * 1.6;
  const gp = (a) => V(Math.cos(a) * 10.6, Math.sin(a * 2.3) * 3, Math.sin(a) * 10.6);
  globeSleigh.position.copy(gp(-gk));
  const tpos = trail.geometry.attributes.position;
  for (let i = 0; i < trailN; i++) {
    const q = gp(-gk + i * 0.05);
    tpos.setXYZ(i, q.x, q.y, q.z);
  }
  tpos.needsUpdate = true;

  // ----- cargo: presents pile, then the reindeer herd -----
  const pk = smooth(36.5, 40.5, t);
  giftData.forEach(([x, y, z, s, r, d], i) => {
    dummy.position.set(x, y * pk, z);
    dummy.rotation.set(0, r, 0);
    dummy.scale.setScalar(d < pk ? s : 0.0001);
    dummy.updateMatrix();
    gifts.setMatrixAt(i, dummy.matrix);
  });
  gifts.instanceMatrix.needsUpdate = true;
  const hk = smooth(42, 47, t);
  for (let i = 0; i < herdN; i++) {
    const row = Math.floor(i / 40),
      colI = i % 40;
    const on = t >= 41.8 && i / herdN < hk;
    const x = 28 + row * 3.2,
      z = -60 + colI * 3.2;
    dummy.position.set(x, 1.2, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(on ? 1.1 : 0.0001, 0.6, 0.6);
    dummy.updateMatrix();
    herdBody.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x - 1.2, 1.9, z);
    dummy.scale.setScalar(on ? 0.35 : 0.0001);
    dummy.updateMatrix();
    herdHead.setMatrixAt(i, dummy.matrix);
  }
  herdBody.instanceMatrix.needsUpdate = herdHead.instanceMatrix.needsUpdate = true;

  // ----- burning sleigh -----
  const bk = smooth(48.3, 53.5, t);
  const vapor = smooth(60.4, 61.6, t);
  burnTeam.position.set(lerp(-20, 20, (t - 29.8) / 35), 40, 0);
  burnTeam.rotation.y = Math.PI;
  burnTeam.visible = vapor < 0.95;
  burnTeam.scale.setScalar(1 - vapor * 0.9);
  gallop(burnTeam, t);
  plasma.visible = t >= 48.3;
  plasma.position.copy(burnTeam.position).add(V(-4, 1, 0));
  plasma.scale.setScalar(4 + bk * 14 + vapor * 30);
  plasma.material.opacity = t < 62 ? 1 : 1 - smooth(62, 64.5, t);
  plasmaTail.forEach((s, i) => {
    s.visible = t >= 49 && t < 63;
    s.position.copy(burnTeam.position).add(V(3 + i * 2.2, 1, 0));
    s.material.opacity = (1 - i / 8) * smooth(49, 52, t) * (1 - vapor);
  });
  const mk = (t - 53.8) / 6.5;
  meteor.visible = meteorLabel.visible = t >= 53.8 && t < 60.3;
  meteor.position.set(burnTeam.position.x + lerp(-12, 8, mk), lerp(52, 47, mk), -20);
  meteorLabel.position.set(meteor.position.x, meteor.position.y - 3, -20);
  for (let i = 0; i < debrisN; i++) {
    const r = mulberry32(i + 2);
    const u = t - 60.5;
    if (u < 0 || u > 4) dummy.scale.setScalar(0.0001);
    else {
      dummy.position.set(
        burnTeam.position.x + (r() - 0.5) * u * 20,
        40 + (r() - 0.5) * u * 16 - u * u,
        (r() - 0.5) * u * 20,
      );
      dummy.scale.setScalar(1 - u / 4);
    }
    dummy.updateMatrix();
    debris.setMatrixAt(i, dummy.matrix);
  }
  debris.instanceMatrix.needsUpdate = true;

  // ----- camera -----
  let pos, look;
  if (st === "village" && t < 14.3) {
    const k = smooth(0, 14.3, t);
    pos = V(tp.x + lerp(-4, -10, k), tp.y + lerp(2, 5, k), tp.z + lerp(10, 16, k));
    look = V(tp.x + 3, tp.y + 1, tp.z);
  } else if (st === "globe") {
    pos = V(-8000, 6, 36);
    look = V(-8000, 0, 0);
  } else if (st === "village" && t < 29.8) {
    const k = smooth(19, 29.8, t);
    pos = V(lerp(-60, -70, k), lerp(40, 70, k), lerp(60, 80, k));
    look = V(10, 6, -40);
  } else if (st === "cargo") {
    if (t < 41.8) {
      const k = smooth(36.3, 41.8, t);
      pos = V(3000 + lerp(-14, -20, k), lerp(8, 22, k), lerp(34, 50, k));
      look = V(3000, lerp(6, 14, k), -20);
    } else {
      const k = smooth(41.8, 48.3, t);
      pos = V(3000 + lerp(-20, -30, k), lerp(22, 70, k), lerp(50, 80, k));
      look = V(3000 + lerp(10, 60, k), 0, -20);
    }
  } else if (st === "burn") {
    pos = V(6000 + burnTeam.position.x * 0.5 - 4, 44, 26);
    look = V(6000 + burnTeam.position.x * 0.7, 42, 0);
  } else {
    const k = smooth(65, 80, t);
    pos = V(lerp(-30, 30, k), lerp(14, 18, k), lerp(55, 50, k));
    look = V(angel.position.x * 0.8, 10, 30);
  }
  cam.position.copy(pos);
  cam.lookAt(look);
  stars.position.copy(cam.position);
  renderer.render(scene, cam);

  // ----- HUD -----
  if (t < 9.6) setHud(t, "AUFGABE", "1 Nacht", "ALLE GESCHENKE DER WELT");
  else if (t < 14.3) setHud(t, "HAUSHALTE", "≈ 250 Mio.", "GROB GESCHÄTZT");
  else if (t < 19)
    setHud(
      t,
      "ZEIT",
      Math.round(lerp(0, 31, smooth(14.5, 18.5, t))) + " Std.",
      "DANK DER ZEITZONEN",
    );
  else if (t < 24.3)
    setHud(
      t,
      "HÄUSER PRO SEKUNDE",
      fmt(lerp(0, 2240, smooth(19.1, 22.5, t))),
      "250 MIO. ÷ 31 STUNDEN",
    );
  else if (t < 29.8) setHud(t, "TEMPO", "≈ 1.000 km/s", "3,6 MIO. KM/H");
  else if (t < 36.3) setHud(t, "TEMPO", "≈ 2.900×", "SCHALLGESCHWINDIGKEIT");
  else if (t < 41.8) setHud(t, "LADUNG", fmt(lerp(0, 700000, pk)) + " t", "1 KG PRO GESCHENK");
  else if (t < 48.3) setHud(t, "RENTIERE NÖTIG", fmt(lerp(0, 4700000, hk)), "JE ≈ 150 KG ZUGLAST");
  else if (t < 53.8) setHud(t, "LUFT VOR DEM SCHLITTEN", "glühend", "REIBUNG BEI 1.000 KM/S");
  else if (t < 60.3) setHud(t, "METEOR", "11–72 km/s", "WEIHNACHTSMANN: 1.000 KM/S");
  else if (t < 65) setHud(t, "SCHLITTEN", "verdampft", "IN SEKUNDENBRUCHTEILEN");
  else if (t < 70.3) setHud(t, "ALLEIN", "unmöglich", "GROBE RECHNUNG");
  else setHud(t, "BEI UNS", "Christkind", "FROHE WEIHNACHTEN");
}
register(renderAt);
