// "Was wäre, wenn ein Schneeball den Mont Blanc hinunterrollt?"
// Toy growth model (ideally sticky snow): the ball picks up a 2.6 cm layer across its width,
// so r² = r0² + (h/π)·s  ->  100 m: Ø 1.8 m, 1 km: Ø 5.8 m, 5 km: Ø 12.8 m.
// Packed snow ≈ 400 kg/m³ -> Ø 12.8 m ≈ 440 t ≈ 290 cars at 1.5 t.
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
  cone,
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
scene.fog = new THREE.Fog(0xdce8f4, 1500, 9000);
const cam = new THREE.PerspectiveCamera(50, W / H, 0.03, 30000);
const sun = new THREE.DirectionalLight(0xfff4e0, 2.6);
sun.position.set(-60, 80, -40);
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x8a8a9a, 1.2));
const sky = skyDome(scene, "#3f7fd0", "#e6f0f8", { radius: 15000 });

// ---------- the mountain ----------
const SUMMIT = 4806;
const A = THREE.MathUtils.degToRad(28); // slope angle of the run
const CA = Math.cos(A),
  SA = Math.sin(A);
const rndT = mulberry32(5);
const noise = Array.from({ length: 1024 }, () => rndT() - 0.5);
const nz = (x, z) =>
  noise[(Math.abs(Math.floor(x * 0.013) * 73 + Math.floor(z * 0.011) * 31) | 0) % 1024];
// ground height at (x, z): a straight run down along +z with ridges rising to both sides
function groundY(x, z) {
  const v = z / CA;
  let y = SUMMIT - v * SA;
  if (v < 0) y = SUMMIT + v * 2.2; // the back side of the summit falls away steeply
  const side = Math.abs(x);
  y += Math.pow(side / 500, 2) * 260;
  y += nz(x, z) * Math.min(1, side / 120) * 60;
  return Math.max(y, 900);
}
{
  const geo = new THREE.PlaneGeometry(3600, 9600, 120, 320);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 4200);
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    const y = groundY(x, z);
    p.setY(i, y);
    const rock = Math.abs(x) > 260 && nz(x * 1.7, z * 1.3) > 0.18;
    const low = y < 1900;
    c.set(rock ? 0x6a6470 : low && Math.abs(x) > 140 ? 0xc8d8c8 : 0xf4f8fc);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, std(0xffffff, { vertexColors: true, roughness: 0.95 })));
}
// neighbouring peaks
{
  const rnd = mulberry32(8);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const h = 2600 + rnd() * 1500;
    const g = new THREE.Group();
    const rock = cone(900 + rnd() * 500, h, 0x6a6470, 7);
    rock.position.y = h / 2;
    const cap = cone(380, h * 0.35, 0xf4f8fc, 7);
    cap.position.y = h - h * 0.175 + 5;
    g.add(rock, cap);
    g.position.set(side * (1900 + rnd() * 1400), 700, -1500 + i * 900);
    g.rotation.y = rnd() * 3;
    scene.add(g);
  }
}
// trees lower down and the village in the valley
const PZ = (s) => s * CA; // z for a run distance s
{
  const rnd = mulberry32(13);
  for (let i = 0; i < 260; i++) {
    const s = 5200 + rnd() * 2600,
      x = (rnd() > 0.5 ? 1 : -1) * (60 + rnd() * 600);
    const z = PZ(s);
    const t = cone(5 + rnd() * 3, 14 + rnd() * 8, 0x2a5a3a, 6);
    t.position.set(x, groundY(x, z) + 8, z);
    scene.add(t);
  }
}
const VILLAGE_S = 7200;
{
  const rnd = mulberry32(17);
  for (let i = 0; i < 26; i++) {
    const x = -140 + (i % 7) * 46 + rnd() * 10,
      z = PZ(VILLAGE_S + Math.floor(i / 7) * 60 + rnd() * 10);
    const g = new THREE.Group();
    const body = box(12, 9, 10, [0xe8dcc8, 0xd8c8b0, 0xc8a888][i % 3]);
    body.position.y = 4.5;
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 8.5, 5, 4), std(0xf4f8fc));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 11.5;
    g.add(body, roof);
    g.position.set(x, groundY(x, z), z);
    scene.add(g);
  }
  const church = box(9, 26, 9, 0xe8dcc8);
  const cx = 30,
    cz = PZ(VILLAGE_S + 90);
  church.position.set(cx, groundY(cx, cz) + 13, cz);
  const spire = cone(6.5, 14, 0x4a4a52, 4);
  spire.position.set(cx, groundY(cx, cz) + 33, cz);
  scene.add(church, spire);
}
// comparison objects along the run
const person = makePerson(mulberry32(4), 1);
{
  const z = PZ(100);
  person.position.set(3.2, groundY(3.2, z), z);
  person.rotation.x = 0;
  scene.add(person);
}
{
  const s = 5000,
    x = 24,
    z = PZ(s);
  const house = new THREE.Group();
  const b = box(10, 9, 9, 0xd8c8b0);
  b.position.y = 4.5;
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 7.5, 4, 4), std(0xf4f8fc));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 11;
  house.add(b, roof);
  house.position.set(x, groundY(x, z), z);
  scene.add(house);
}
// 300 cars beside the run
const carN = 300;
const cars = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 1.5, 4.4), std(0xffffff), carN);
cars.frustumCulled = false;
scene.add(cars);
{
  const d = new THREE.Object3D();
  const rnd = mulberry32(21);
  const cols = [0xd83a3a, 0x3a6ad8, 0xf0f0f0, 0x2a2a2a, 0xe8c84a, 0x3aa86a];
  for (let i = 0; i < carN; i++) {
    const x = 34 + (i % 15) * 4,
      z = PZ(5700) - 30 + Math.floor(i / 15) * 6.5;
    d.position.set(x, groundY(x, z) + 0.75, z);
    d.rotation.set(A, 0, 0);
    d.updateMatrix();
    cars.setMatrixAt(i, d.matrix);
    cars.setColorAt(i, C(cols[Math.floor(rnd() * cols.length)]));
  }
}
const labels = [];
const lab = (t, c, w, x, s, h) => {
  const sp = textSprite(t, c, w, w / 4);
  const z = PZ(s);
  sp.position.set(x, groundY(x, z) + h, z);
  scene.add(sp);
  labels.push(sp);
  return sp;
};
const peakLabel = lab("MONT BLANC", "#ffffff", 1100, 0, 0, 450);
const villageLabel = lab("TAL", "#ffffff", 120, 0, VILLAGE_S + 60, 70);

// ---------- the snowball ----------
const ball = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1, 2),
  std(0xf8fbff, { roughness: 0.9, flatShading: true }),
);
scene.add(ball);
const track = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 1), std(0xc8d4e4));
scene.add(track);
const chunkN = 90;
const chunks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std(0xf4f8fc), chunkN);
chunks.frustumCulled = false;
scene.add(chunks);
const puffN = 500;
const puffs = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(1, 1),
  std(0xffffff, { transparent: true, opacity: 0.85, emissive: 0x8a96a8 }),
  puffN,
);
puffs.frustumCulled = false;
scene.add(puffs);

// ---------- story ----------
const R0 = 0.05,
  LAYER = 0.026,
  RHO = 400;
const radiusAt = (s) => Math.sqrt(R0 * R0 + (LAYER / Math.PI) * s);
const KNOTS = [
  [14.3, 0],
  [19, 100],
  [24.3, 1000],
  [29.8, 2500],
  [36.3, 5000],
  [41.8, 5400],
  [48.3, 5650],
  [53.8, 5800],
];
function runAt(t) {
  if (t <= KNOTS[0][0]) return 0;
  for (let i = 1; i < KNOTS.length; i++)
    if (t < KNOTS[i][0]) {
      const [t0, s0] = KNOTS[i - 1],
        [t1, s1] = KNOTS[i];
      return lerp(s0, s1, (t - t0) / (t1 - t0));
    }
  return 5800;
}
const ballPos = (s, r) => {
  const z = PZ(s);
  return V(0, groundY(0, z) + r, z);
};
const dummy = new THREE.Object3D();
const BREAK = 53.8,
  AV_END_S = 6950;

function renderAt(t) {
  const s = runAt(t);
  const r = radiusAt(s);
  const p = ballPos(s, r);
  const brk = smooth(BREAK, BREAK + 1.6, t);
  ball.visible = brk < 0.98;
  ball.position.copy(p);
  ball.scale.setScalar(r * (1 - brk * 0.7));
  ball.rotation.set(s / r, 0, 0);
  // the groove the ball leaves behind
  const s0 = Math.max(0, s - 400);
  track.visible = s > 1;
  track.scale.set(Math.max(0.1, r * 1.2), 1, Math.max(0.1, (s - s0) / 1));
  const mid = (s + s0) / 2;
  track.position.set(0, groundY(0, PZ(mid)) + 0.05, PZ(mid));
  track.rotation.set(A, 0, 0);
  track.scale.z = s - s0 || 0.1;

  // break-up chunks
  for (let i = 0; i < chunkN; i++) {
    const q = mulberry32(i + 1);
    const u = t - BREAK;
    if (u < 0 || u > 6) dummy.scale.setScalar(0.0001);
    else {
      const dir = V(q() - 0.5, q() * 0.8, q() * 1.2);
      const zz = p.z + dir.z * u * 30;
      dummy.position.set(
        dir.x * u * 26,
        Math.max(groundY(dir.x * u * 26, zz) + 1, p.y + dir.y * u * 18 - u * u * 4),
        zz,
      );
      dummy.scale.setScalar(r * 0.25 * (0.5 + q()) * (1 - u / 7));
    }
    dummy.rotation.set(i, i * 2, 0);
    dummy.updateMatrix();
    chunks.setMatrixAt(i, dummy.matrix);
  }
  chunks.instanceMatrix.needsUpdate = true;

  // avalanche: a widening cloud running down to just above the village
  const ak = smooth(BREAK + 0.8, 69, t);
  const front = lerp(5800, AV_END_S, ak);
  const width = lerp(20, 320, smooth(BREAK + 0.8, 64, t));
  const settle = smooth(68, 74, t);
  for (let i = 0; i < puffN; i++) {
    const q = mulberry32(i + 101);
    const back = q() * lerp(60, 700, ak);
    const ss = front - back;
    if (t < BREAK + 0.6 || ss < 5750) dummy.scale.setScalar(0.0001);
    else {
      const x = (q() - 0.5) * width * (1 - (back / 900) * 0.4);
      const z = PZ(ss);
      const size = lerp(6, 26, q()) * (0.5 + ak) * (1 - settle * 0.6);
      dummy.position.set(x, groundY(x, z) + size * 0.6 + Math.sin(t * 2 + i) * 2, z);
      dummy.scale.setScalar(size);
    }
    dummy.rotation.set(i * 0.3, i, 0);
    dummy.updateMatrix();
    puffs.setMatrixAt(i, dummy.matrix);
  }
  puffs.instanceMatrix.needsUpdate = true;
  peakLabel.visible = t >= 9.6 && t < 14.3;
  villageLabel.visible = t >= 64 && t < 74.2;

  // ----- camera -----
  let pos, look;
  if (t < 9.6) {
    const k = smooth(0, 9.6, t);
    pos = p.clone().add(V(lerp(0.5, 0.9, k), lerp(0.35, 0.6, k), lerp(-0.9, -1.6, k)));
    look = p.clone().add(V(0.05, lerp(0.05, -0.1, k), lerp(0.25, 1.2, k)));
  } else if (t < 14.3) {
    const k = smooth(9.6, 14.3, t);
    pos = V(lerp(500, 800, k), lerp(3300, 3700, k), lerp(4600, 5200, k));
    look = V(0, lerp(4300, 4500, k), 0);
  } else if (t < 48.3) {
    const d = 1.4 + r * 3.2;
    pos = p.clone().add(V(d * 0.55, d * 0.45, -d));
    look = p.clone().add(V(0, -r * 0.2, r * 2.5));
  } else if (t < BREAK) {
    const k = smooth(48.3, BREAK, t);
    pos = p.clone().add(V(lerp(-30, -40, k), lerp(40, 55, k), lerp(-55, -70, k)));
    look = V(40, groundY(40, PZ(5700)), PZ(5700) + 10);
  } else if (t < 60.3) {
    const k = smooth(BREAK, 60.3, t);
    pos = ballPos(5800, 6).add(V(lerp(-40, -90, k), lerp(25, 60, k), lerp(-70, -130, k)));
    look = ballPos(5800 + lerp(0, 120, k), 0);
  } else if (t < 70.3) {
    const k = smooth(60.3, 70.3, t);
    pos = ballPos(lerp(5600, 5800, k), 0).add(V(lerp(-260, -420, k), lerp(260, 420, k), 0));
    look = ballPos(lerp(6100, AV_END_S + 100, k), 0);
  } else {
    const k = smooth(70.3, 80, t);
    pos = ballPos(VILLAGE_S + 330, 0).add(V(lerp(60, 90, k), lerp(40, 60, k), 0));
    look = ballPos(lerp(VILLAGE_S - 100, VILLAGE_S - 300, k), 40);
  }
  cam.position.copy(pos);
  cam.lookAt(look);
  sky.position.copy(cam.position);
  renderer.render(scene, cam);

  // ----- HUD -----
  const dia = 2 * r;
  const diaS = dia < 1 ? Math.round(dia * 100) + " cm" : dia.toFixed(1).replace(".", ",") + " m";
  const mass = (4 / 3) * Math.PI * r * r * r * RHO;
  const massS = mass < 1000 ? Math.round(mass) + " kg" : fmt(mass / 1000) + " t";
  const distS = s < 1000 ? Math.round(s) + " m" : (s / 1000).toFixed(1).replace(".", ",") + " km";
  const kmh = Math.round(lerp(0, 110, smooth(14.3, 40, t)));
  if (t < 14.3)
    setHud(t, "DURCHMESSER", "10 cm", t < 9.6 ? "SO GROSS WIE EINE FAUST" : "MONT BLANC: 4.806 M");
  else if (t < 48.3)
    setHud(
      t,
      "DURCHMESSER",
      diaS,
      "STRECKE: " + distS + " · GEWICHT: " + massS,
      "TEMPO (THEORIE): " + kmh + " KM/H",
    );
  else if (t < BREAK)
    setHud(t, "GEWICHT", "≈ " + fmt(mass / 1000) + " t", "SO VIEL WIE ≈ 350 AUTOS");
  else if (t < 60.3) setHud(t, "SCHNEEBALL", "zerbricht", "ZU SCHWER FÜR SICH SELBST");
  else if (t < 65) setHud(t, "LAWINE", "rollt", "AUS EINEM SCHNEEBALL");
  else if (t < 70.3) setHud(t, "LAWINEN", "bis 300 km/h", "STAUBLAWINEN SIND AM SCHNELLSTEN");
  else setHud(t, "IN WIRKLICHKEIT", "zerfällt er", "MEIST NACH WENIGEN METERN");
}
register(renderAt);
