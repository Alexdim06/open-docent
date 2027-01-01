// "Walk it in 3D": the visitor's own wall as a hall they can walk through. Loaded on demand (three.js is
// only fetched on the first click). Flat works whose record has usable dimensions hang at real size;
// everything else is a photograph in a fixed frame and says so. The hall itself is invented.
import * as T from "three";
import { realSize } from "./size.js";
import { along, plan } from "./walk.js";
import { CLOSEST, createHold } from "./hold.js";
import { createHunt } from "./hunt.js";
import { loadPeople, person } from "./people.js";
import { loadModel } from "./models.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const HALL = { half: 3.6, height: 5.2, eye: 1.6, step: 3.3, lead: 5.5, tail: 5 };
const TRIM = 0xe6d8c2, TINT = { aic: 0xf08a97, cma: 0x7fbbe0, met: 0xc3a5e6 };
const MUSEUM = { aic: "Art Institute of Chicago", cma: "Cleveland Museum of Art", met: "The Metropolitan Museum of Art" };
/** The lesson hall and the three museums' own galleries are different places. Invented, not copies of the real buildings. */
const PLACE = {
  hall: { wall: 0x84473f, air: 0x1c110e, floor: "wood", roof: "coved" },
  aic: { wall: 0x8c3a48, air: 0x1d0f12, floor: "wood", roof: "iron" },
  cma: { wall: 0x2f6478, air: 0x0b161c, floor: "stone", tiles: ["#d3dedf", "#5f8391"], roof: "vault" },
  met: { wall: 0x675290, air: 0x130e1c, floor: "stone", tiles: ["#ddd3e0", "#84749a"], roof: "coved", columns: true },
};
const LENS = 2.6; // how much the magnifying glass enlarges
const PAPER = new Set(["print", "drawing", "photograph"]);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Herringbone oak, one repeating tile. */
const parquet = () => canvasTexture(1024, 1024, (g, S) => {
  g.fillStyle = "#3a2317"; g.fillRect(0, 0, S, S);
  const w = 64, l = 256, tones = ["#5a3a27", "#61402b", "#553624", "#664530", "#5d3c29"];
  let k = 0;
  const plank = (x, y, pw, ph) => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      g.fillStyle = tones[k % 5]; g.fillRect(x + ox + 1, y + oy + 1, pw - 2, ph - 2);
      g.strokeStyle = "rgba(20,10,5,.16)"; g.lineWidth = 1;
      for (let i = 1; i < 5; i++) { g.beginPath(); if (pw > ph) { g.moveTo(x + ox, y + oy + i * 13); g.lineTo(x + ox + pw, y + oy + i * 13); } else { g.moveTo(x + ox + i * 13, y + oy); g.lineTo(x + ox + i * 13, y + oy + ph); } g.stroke(); }
    }
    k += 3;
  };
  for (let r = 0; r < S / w; r++) for (let c = 0; c < S / (2 * l) ; c++) {
    const x = (r * w + c * 2 * l) % S, y = r * w;
    plank(x, y, l, w); plank((x + 2 * l - w) % S, y, w, l); k++;
  }
});

const tiles = ([a, b]) => canvasTexture(512, 512, (g, S) => {
  g.fillStyle = a; g.fillRect(0, 0, S, S); g.fillStyle = b; g.fillRect(0, 0, S / 2, S / 2); g.fillRect(S / 2, S / 2, S / 2, S / 2);
  g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 1.5;
  for (let i = 0; i < 26; i++) { const x = (i * 197) % S, y = (i * 311) % S; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 40, y + 25, x + 20, y + 70, x + 85, y + 95); g.stroke(); }
});

/** A soft pool of light: elliptical, warm, additive. */
const pool = () => canvasTexture(256, 256, (g, S) => {
  const r = g.createRadialGradient(S / 2, S * 0.34, 0, S / 2, S * 0.5, S * 0.49);
  r.addColorStop(0, "rgba(255,214,170,.95)"); r.addColorStop(0.45, "rgba(255,196,150,.34)"); r.addColorStop(1, "rgba(255,170,110,0)");
  g.fillStyle = r; g.fillRect(0, 0, S, S);
});

const blobTexture = () => canvasTexture(128, 128, (g, S) => {
  const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  r.addColorStop(0, "rgba(0,0,0,.6)"); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.fillRect(0, 0, S, S);
});

const shade = () => canvasTexture(8, 64, (g, w, h) => {
  const r = g.createLinearGradient(0, 0, 0, h);
  r.addColorStop(0, "rgba(0,0,0,.55)"); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.fillRect(0, 0, w, h);
});

function wrap(g, text, max, lines) {
  const out = []; let cur = "";
  for (const word of String(text).split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && g.measureText(next).width > max) { out.push(cur); cur = word; } else cur = next;
  }
  out.push(cur);
  if (out.length > lines) { out.length = lines; out[lines - 1] += "…"; }
  return out;
}

const label = (r) => canvasTexture(512, 256, (g, w, h) => {
  g.fillStyle = "#f6f0e4"; g.fillRect(0, 0, w, h);
  g.fillStyle = `#${TINT[r.node].toString(16)}`; g.fillRect(0, 0, 12, h);
  g.fillStyle = "#1d1916"; g.font = "600 42px Georgia, serif";
  let y = 62;
  for (const l of wrap(g, r.title, w - 80, 2)) { g.fillText(l, 40, y); y += 46; }
  g.font = "32px Georgia, serif"; g.fillStyle = "#57493c";
  for (const l of wrap(g, [r.artist !== "Unknown" ? r.artist : "", r.date].filter(Boolean).join(", "), w - 80, 2)) { g.fillText(l, 40, y + 8); y += 36; }
});

/** The back of a framed work: stretcher and canvas, or a board for works on paper, with the museum's record on a label. The back is drawn, the record is real. */
const backing = (r, w, h, isPaper) => {
  const big = 1500 / Math.max(w, h), W = Math.round(w * big), H = Math.round(h * big);
  return canvasTexture(W, H, (g) => {
    const m = Math.min(W, H), bar = m * 0.11, wood = "#b98d5c";
    g.fillStyle = isPaper ? "#c3a27a" : "#cbb692"; g.fillRect(0, 0, W, H);
    if (isPaper) { g.fillStyle = "rgba(240,225,190,.5)"; g.fillRect(0, 0, W, bar * 0.6); g.fillRect(0, H - bar * 0.6, W, bar * 0.6); g.fillRect(0, 0, bar * 0.6, H); g.fillRect(W - bar * 0.6, 0, bar * 0.6, H); } else {
      g.strokeStyle = "rgba(90,66,36,.16)"; g.lineWidth = 1;
      for (let i = 0; i < Math.max(W, H); i += 5) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, H); g.moveTo(0, i); g.lineTo(W, i); g.stroke(); }
      const plank = (x, y, pw, ph) => { g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = m * 0.03; g.fillStyle = wood; g.fillRect(x, y, pw, ph); g.shadowBlur = 0; g.strokeStyle = "rgba(80,48,20,.2)"; for (let i = 1; i < 9; i++) { g.beginPath(); if (pw > ph) { g.moveTo(x, y + ph * i / 9); g.bezierCurveTo(x + pw / 3, y + ph * (i + 0.6) / 9, x + pw * 2 / 3, y + ph * (i - 0.6) / 9, x + pw, y + ph * i / 9); } else { g.moveTo(x + pw * i / 9, y); g.bezierCurveTo(x + pw * (i + 0.6) / 9, y + ph / 3, x + pw * (i - 0.6) / 9, y + ph * 2 / 3, x + pw * i / 9, y + ph); } g.stroke(); } };
      if (W > H * 1.3) plank(W / 2 - bar / 2, 0, bar, H); else plank(0, H / 2 - bar / 2, W, bar);
      plank(0, 0, W, bar); plank(0, H - bar, W, bar); plank(0, 0, bar, H); plank(W - bar, 0, bar, H);
    }
    g.strokeStyle = "#6f6a62"; g.lineWidth = Math.max(3, m * 0.008); g.beginPath(); g.moveTo(bar / 2, H * 0.22); g.quadraticCurveTo(W / 2, H * 0.12, W - bar / 2, H * 0.22); g.stroke();
    g.fillStyle = "#d8b25c"; for (const x of [bar / 2, W - bar / 2]) { g.beginPath(); g.arc(x, H * 0.22, m * 0.022, 0, 7); g.fill(); }
    const lw = Math.min(W * 0.8, H * 1.1), lh = lw * 0.6, x = (W - lw) / 2, y = Math.min(H * 0.27, H - lh - bar * 0.4), f = lw / 100;
    g.save(); g.translate(x + lw / 2, y + lh / 2); g.rotate(-0.012); g.translate(-lw / 2, -lh / 2);
    g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = f * 2; g.fillStyle = "#f8f1e1"; g.fillRect(0, 0, lw, lh); g.shadowBlur = 0;
    g.fillStyle = `#${TINT[r.node].toString(16)}`; g.fillRect(0, 0, lw, f * 2.4);
    let ty = f * 10;
    const put = (text, size, color, lines, weight = "") => { if (!text) return; g.font = `${weight} ${f * size}px Georgia, serif`; g.fillStyle = color; for (const l of wrap(g, text, lw - f * 12, lines)) { g.fillText(l, f * 6, ty); ty += f * size * 1.24; } };
    put(MUSEUM[r.node], 3.6, "#7a5c3f", 1); ty += f * 1.6;
    put(r.title, 5.8, "#1d1916", 2, "600"); put([r.artist !== "Unknown" ? r.artist : "", r.date].filter(Boolean).join(", "), 4.2, "#3c3129", 2); ty += f * 1.2;
    put(r.medium, 3.5, "#3c3129", 2); put(String(r.dimensions || "").split(/[;\r\n]/)[0], 3.5, "#3c3129", 1); put(r.credit, 3.2, "#6b5a4a", 2);
    g.font = `${f * 2.7}px Georgia, serif`; g.fillStyle = "#8a7761"; g.fillText(`${r.license}. The record is the museum's; this back is drawn.`, f * 6, lh - f * 3);
    g.restore();
  });
};

/** Four mitred bars around an opening of w x h. */
function frame(w, h, bar, depth, mat) {
  const outer = new T.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new T.Vector2(x * (w / 2 + bar), y * (h / 2 + bar))));
  outer.holes.push(new T.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, y]) => new T.Vector2(x * w / 2, y * h / 2))));
  const b = Math.min(bar * 0.3, 0.03);
  return new T.Mesh(new T.ExtrudeGeometry(outer, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3 }), mat);
}

/** Turned vessel, original profile. */
function vase(color, scale) {
  const p = [[0, 0], [.17, 0], [.18, .03], [.11, .08], [.13, .14], [.28, .36], [.34, .58], [.31, .76], [.17, .9], [.115, 1], [.12, 1.1], [.19, 1.18], [.17, 1.2], [.1, 1.12]];
  const curve = new T.SplineCurve(p.map(([x, y]) => new T.Vector2(x, y)));
  const m = new T.Mesh(new T.LatheGeometry(curve.getPoints(90).map((v) => new T.Vector2(Math.max(v.x, 0), v.y)), 72),
    new T.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2, side: T.DoubleSide }));
  m.scale.setScalar(scale);
  return m;
}

/** Soft studio light for the gilding and glazes, built here so nothing external is loaded. */
function studio(renderer) {
  const s = new T.Scene();
  s.background = new T.Color(0x1a120e);
  const panel = (c, i, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(0xffe6c8, 9, 0, 5, 0, 3, 8); panel(0xffb48a, 3, -5, 1, 2, 3, 3); panel(0xa9c8ff, 2.2, 5, 1, -3, 3, 4); panel(0xffd9b0, 3, 0, 1, 6, 6, 2);
  const g = new T.PMREMGenerator(renderer), t = g.fromScene(s, 0.03).texture;
  g.dispose();
  return t;
}

function buildHall(scene, records, title, textures, models, renderer, name) {
  const place = PLACE[name] || PLACE.hall;
  const n = records.length, len = HALL.lead + Math.max(n - 1, 1) * HALL.step + HALL.tail, { half, height } = HALL;
  const add = (geo, mat, x, y, z, parent = scene) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent) => add(new T.BoxGeometry(w, h, d), mat, x, y, z, parent);
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.42;
  scene.fog = new T.Fog(place.air, 12, len + 22);
  scene.background = new T.Color(place.air);
  scene.add(new T.HemisphereLight(0xfff0de, 0x6b4a38, 1.7));

  const wall = new T.MeshStandardMaterial({ color: place.wall, roughness: 0.92, side: T.DoubleSide });
  const trim = new T.MeshStandardMaterial({ color: TRIM, roughness: 0.7 });
  const mid = -len / 2 + 2;
  // Everything in `twin` is drawn again upside down below a translucent floor: cheap, sharp reflections.
  const twin = new T.Group();
  scene.add(twin);
  for (const s of [-1, 1]) {
    const side = add(new T.PlaneGeometry(len, height), wall, s * half, height / 2, mid, twin);
    side.rotation.y = -s * Math.PI / 2;
    box(0.06, 0.3, len, trim, s * (half - 0.03), 0.15, mid, twin);
    box(0.05, 0.05, len, trim, s * (half - 0.025), 3.95, mid, twin);
    box(0.3, 0.16, len, trim, s * (half - 0.15), height - 0.08, mid, twin);
    box(0.16, 0.14, len, trim, s * (half - 0.08), height - 0.23, mid, twin);
  }
  const back = 2 - len;
  add(new T.PlaneGeometry(half * 2, height), wall, 0, height / 2, back, twin);
  box(half * 2, 0.3, 0.06, trim, 0, 0.15, back + 0.03, twin);
  box(half * 2, 0.16, 0.3, trim, 0, height - 0.08, back + 0.15, twin);

  // The entrance behind the visitor: seen when they turn around.
  add(new T.PlaneGeometry(half * 2, height), wall, 0, height / 2, 2, twin).rotation.y = Math.PI;
  add(new T.PlaneGeometry(1.7, 2.9), new T.MeshBasicMaterial({ color: 0x120b08, fog: false }), 0, 1.45, 1.98, twin).rotation.y = Math.PI;
  for (const x of [-0.92, 0.92]) box(0.16, 2.98, 0.08, trim, x, 1.49, 1.96, twin);
  box(2, 0.18, 0.1, trim, 0, 3.02, 1.95, twin);

  const glass = new T.MeshBasicMaterial({ color: 0xfff0dc, fog: false, side: T.DoubleSide });
  if (place.roof === "coved") {
    // Ceiling with a coved glass skylight.
    const ceil = new T.MeshBasicMaterial({ color: 0x8c735e });
    for (const s of [-1, 1]) { const c = add(new T.PlaneGeometry(half - 1.3, len), ceil, s * (half + 1.3) / 2, height, mid); c.rotation.x = Math.PI / 2; }
    const sky = add(new T.PlaneGeometry(2.6, len), new T.MeshBasicMaterial({ color: 0xfff0dc, fog: false }), 0, height + 0.45, mid, twin);
    sky.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) box(0.08, 0.5, len, trim, s * 1.3, height + 0.2, mid, twin);
    box(2.6, 0.55, 0.06, trim, 0, height + 0.2, back, twin);
    for (let z = 1; z > back; z -= 1.1) box(2.6, 0.06, 0.06, trim, 0, height + 0.36, z, twin);
    for (const x of [-0.43, 0.43]) box(0.04, 0.05, len, trim, x, height + 0.36, mid, twin);
  } else if (place.roof === "iron") { // a glass roof on iron arches
    const iron = new T.MeshStandardMaterial({ color: 0x27303a, metalness: 0.5, roughness: 0.5 }), rise = 2.1, slope = Math.hypot(half, rise), a = Math.atan2(rise, half);
    for (const s of [-1, 1]) {
      const p = add(new T.PlaneGeometry(len, slope), glass, s * half / 2, height + rise / 2, mid, twin); p.rotation.set(0, Math.PI / 2, 0); p.rotateX(s > 0 ? -Math.PI / 2 + a : Math.PI / 2 - a);
      for (let i = 1; i < 5; i++) box(0.05, 0.07, len, iron, s * half * i / 5, height + rise * (1 - i / 5) - 0.05, mid, twin);
    }
    box(0.1, 0.14, len, iron, 0, height + rise - 0.06, mid, twin);
    for (let z = 2 - HALL.lead + HALL.step / 2; z > back; z -= HALL.step) {
      const arch = add(new T.TorusGeometry(half - 0.05, 0.06, 8, 48, Math.PI), iron, 0, height - 0.15, z, twin); arch.scale.y = 0.56;
      for (const s of [-1, 1]) { const r = box(slope, 0.08, 0.06, iron, s * half / 2, height + rise / 2 - 0.05, z, twin); r.rotation.z = -s * a; box(0.09, height, 0.16, iron, s * (half - 0.05), height / 2, z, twin); }
    }
    for (const z of [back, 2]) { const g = new T.Shape([new T.Vector2(-half, 0), new T.Vector2(half, 0), new T.Vector2(0, rise)]); add(new T.ShapeGeometry(g), wall, 0, height, z, twin); }
  } else { // a barrel vault with a light slot at the top
    const plaster = new T.MeshStandardMaterial({ color: 0xcfdcdb, roughness: 0.95, side: T.DoubleSide }), rise = 2.2 / half;
    for (const [from, size, mat] of [[-Math.PI / 2, 1.32, plaster], [-0.25, 0.5, glass], [0.25, 1.32, plaster]]) { const v = add(new T.CylinderGeometry(half, half, len, 40, 1, true, from, size), mat, 0, height, mid, twin); v.rotation.x = -Math.PI / 2; v.scale.z = rise; }
    for (let z = 2 - HALL.lead + HALL.step / 2; z > back; z -= HALL.step) { const rib = add(new T.TorusGeometry(half - 0.02, 0.1, 8, 56, Math.PI), trim, 0, height, z, twin); rib.scale.y = rise; }
    for (const z of [back, 2]) { const c = add(new T.CircleGeometry(half, 48, 0, Math.PI), wall, 0, height, z, twin); c.scale.y = rise; }
  }

  const wood = place.floor === "stone" ? tiles(place.tiles) : parquet();
  wood.wrapS = wood.wrapT = T.RepeatWrapping;
  wood.repeat.set(half * 2 / 2.4, len / 2.4);
  if (place.floor === "wood") wood.rotation = Math.PI / 4;
  const floor = add(new T.PlaneGeometry(half * 2, len), new T.MeshStandardMaterial({ map: wood, roughness: 0.55, transparent: true, opacity: 0.86 }), 0, 0, mid);
  floor.rotation.x = -Math.PI / 2;

  const gold = new T.MeshStandardMaterial({ color: 0xd9b877, metalness: 0.9, roughness: 0.4, envMapIntensity: 2.4 });
  const dark = new T.MeshStandardMaterial({ color: 0x2a1b14, roughness: 0.45 });
  const paper = new T.MeshBasicMaterial({ color: 0xe9e0d0, toneMapped: false });
  const glow = new T.MeshBasicMaterial({ map: pool(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false });

  const shadow = new T.MeshBasicMaterial({ map: shade(), transparent: true, depthWrite: false });
  const pale = new T.MeshStandardMaterial({ color: new T.Color(place.wall).lerp(new T.Color(0xffffff), 0.13), roughness: 0.95 });
  const unseen = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const pilaster = (i, s, z) => { // on this wall, between this work and the next one on the same side
    if (i + 1 >= n) return;
    if (place.columns) {
      add(new T.CylinderGeometry(0.16, 0.2, 3.7, 28), trim, s * (half - 0.24), 1.95, z - HALL.step, twin);
      for (const y of [0.09, 3.86]) box(0.5, 0.18, 0.5, trim, s * (half - 0.25), y, z - HALL.step, twin);
    } else if (place.roof !== "iron") {
      box(0.1, 3.9, 0.42, trim, s * (half - 0.05), 1.95, z - HALL.step, twin);
      box(0.15, 0.14, 0.52, trim, s * (half - 0.075), 3.85, z - HALL.step, twin);
    }
  };
  /** A sculpture on its plinth: the museum's own scan, in metres. The middle of a small one stands at eye height. */
  const statue = (r, i, s, z) => {
    const body = models[i].clone(), { x: w, y: h, z: d } = new T.Box3().setFromObject(body).getSize(new T.Vector3());
    const foot = T.MathUtils.clamp(1.42 - h / 2, 0.14, 1.12), pw = Math.max(0.3, w + 0.14), pd = Math.max(0.3, d + 0.14), out = pd / 2 + 0.42;
    const g = new T.Group(), art = new T.Group(), cy = foot + h / 2;
    g.position.set(s * (half - out), cy, z); g.rotation.y = -s * Math.PI / 2; twin.add(g);
    art.name = `art${i}`; g.add(art); body.position.y = -h / 2; art.add(body);
    box(pw, foot - 0.05, pd, trim, 0, -h / 2 - foot / 2 - 0.025, 0, g); box(pw + 0.05, 0.05, pd + 0.05, trim, 0, -h / 2 - 0.025, 0, g); box(pw + 0.05, 0.07, pd + 0.05, trim, 0, 0.035 - cy, 0, g);
    const under = add(new T.PlaneGeometry(w * 1.25, d * 1.4), blob, 0, 0.003 - h / 2, 0, g); under.rotation.x = -Math.PI / 2;
    const ground = add(new T.PlaneGeometry(pw * 1.7, pd * 1.9), blob, 0, 0.012 - cy, 0, g); ground.rotation.x = -Math.PI / 2;
    const light = glow.clone(), spot = add(new T.PlaneGeometry(2.4, 3), light, 0, 0.2, 0.02 - out, g); spot.renderOrder = 1;
    const card = new T.MeshBasicMaterial({ map: label(r), toneMapped: false });
    add(new T.PlaneGeometry(0.34, 0.17), card, pw / 2 + 0.36, 1.32 - cy, 0.03 - out, g);
    const target = add(new T.PlaneGeometry(Math.max(w, 0.3) + 0.1, Math.max(h, 0.3) + 0.1), unseen, 0, 0, d / 2 + 0.02, g); target.userData.stop = i;
    pilaster(i, s, z);
    const cm = /[\d.]+(?:\s*[x×]\s*[\d.]+)*\s*cm/.exec(r.dimensions || "")?.[0];
    return { r, real: cm && { text: cm }, stands: true, most: 2.4, s, z, cy, out, depth: d, target, light, lit: 1, w: Math.max(w, d), h, g, art, shadow: under };
  };
  const blob = new T.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false });
  const stops = records.map((r, i) => {
    const s = i % 2 ? 1 : -1, z = 2 - HALL.lead - i * HALL.step;
    if (models[i]) return statue(r, i, s, z);
    const tex = textures[i], aspect = tex ? tex.image.width / tex.image.height : 0.8;
    const real = tex && realSize(r, aspect);
    let h = real ? real.h : Math.min(1.25, 1.5 / aspect), w = h * aspect;
    const cy = Math.max(1.6, h / 2 + 0.62);
    const g = new T.Group();
    g.position.set(s * (half - 0.02), cy, z);
    g.rotation.y = -s * Math.PI / 2;
    twin.add(g);
    const isPaper = PAPER.has(r.classification), mat = isPaper ? Math.min(0.12, Math.max(w, h) * 0.22) : 0;
    const bar = isPaper ? 0.03 : Math.min(0.13, 0.04 + Math.max(w, h) * 0.06), depth = isPaper ? 0.03 : 0.06;
    const light = glow.clone(), face = tex ? new T.MeshBasicMaterial({ map: tex, fog: false, toneMapped: false }) : dark;
    const spot = add(new T.PlaneGeometry(Math.max(w + 2 * mat, 0.9) * 2.5, Math.max(h + 2 * mat, 1) * 2.3), light, 0, 0.1, 0.004, g);
    spot.renderOrder = 1;
    // `art` is what the visitor can take down; the paler patch and the nail stay on the wall.
    const art = new T.Group(), ow = w + 2 * (mat + bar), oh = h + 2 * (mat + bar);
    art.name = `art${i}`; g.add(art);
    add(new T.PlaneGeometry(ow - 0.03, oh - 0.03), pale, 0, 0, 0.003, g);
    add(new T.SphereGeometry(0.012, 12, 10), gold, 0, oh * 0.3, 0.005, g); // stays behind the paper at 0.02
    if (mat) add(new T.PlaneGeometry(w + 2 * mat, h + 2 * mat), paper, 0, 0, 0.02, art);
    add(new T.PlaneGeometry(w, h), face, 0, 0, 0.026, art);
    art.add(frame(w + 2 * mat, h + 2 * mat, bar, depth, isPaper ? dark : gold));
    // Varnish or glass: only its reflections are drawn, and only while the work is being turned.
    const sheen = add(new T.PlaneGeometry(w + 2 * mat, h + 2 * mat), new T.MeshStandardMaterial({ color: 0, roughness: isPaper ? 0.08 : 0.26, transparent: true, blending: T.AdditiveBlending, depthWrite: false, envMapIntensity: 1.6 }), 0, 0, 0.03, art);
    sheen.visible = false;
    const target = add(new T.PlaneGeometry(w + 2 * (mat + bar), h + 2 * (mat + bar)), unseen, 0, 0, 0.1, g);
    target.userData.stop = i;
    // Shadow under the frame, then the wall label beside it.
    const edge = w / 2 + mat + bar;
    const under = add(new T.PlaneGeometry(edge * 2 - 0.02, 0.16), shadow, 0, -(h / 2 + mat + bar + 0.08), 0.006, g); under.renderOrder = 2;
    add(new T.PlaneGeometry(0.34, 0.17), new T.MeshBasicMaterial({ map: label(r), toneMapped: false }), edge + 0.32, 1.32 - cy, 0.012, g);
    const lamp = add(new T.CylinderGeometry(0.035, 0.05, 0.16, 20), dark, 0, 3.95 - cy - 0.1, 0.42, g);
    lamp.rotation.x = 0.5;
    const arm = add(new T.CylinderGeometry(0.008, 0.008, 0.42, 8), dark, 0, 3.95 - cy, 0.21, g);
    arm.rotation.x = Math.PI / 2;
    pilaster(i, s, z);
    let marked = null, behind = null, glass = null, zoomed = null, R = 0, sharp = null, over = null;
    return {
      r, real, s, z, cy, target, light, face: tex && face, lit: 1, w: ow, h: oh, g, art, sheen, shadow: under,
      most: CLOSEST, fade: 1, picture: tex?.image,
      /** A bright frame around one detail of the picture ({x, y, w, h} as shares of it), or none. */
      mark(d) {
        marked?.removeFromParent(); marked?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); marked = null;
        if (!d) return;
        marked = frame(d.w * w, d.h * h, Math.max(0.008, Math.min(w, h) * 0.014), 0.008, new T.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false, fog: false }));
        marked.position.set((d.x + d.w / 2 - 0.5) * w, (0.5 - d.y - d.h / 2) * h, 0.036); art.add(marked);
      },
      /** Stop at a work and its larger photograph comes up over the small one. */
      async sharpen() {
        if (!tex || sharp) return;
        sharp = "asked";
        const t = await loadTexture(`large/${r.id.replace(":", "-")}.jpg`);
        if (sharp !== "asked") { t?.dispose(); return; }
        if (!t || Math.abs(t.image.width / t.image.height / aspect - 1) > 0.03) { t?.dispose(); return; } // stays with the small one
        sharp = t; this.most = T.MathUtils.clamp(CLOSEST * t.image.height / tex.image.height, CLOSEST, 9);
        over = add(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, color: face.color, transparent: true, opacity: 0, fog: false, toneMapped: false }), 0, 0, 0.028, art);
        over.layers.mask = art.children[0].layers.mask; this.fade = 0;
        if (zoomed) { zoomed.dispose(); zoomed = glass.children[0].material.map = t.clone(); this.lookAt(glass.position.x, glass.position.y); }
      },
      /** One frame of the fade. */
      clear(dt) { this.fade = Math.min(1, this.fade + dt / 0.55); if (over) { over.material.opacity = this.fade; over.material.color.copy(face.color); if (this.fade >= 1) { face.map = sharp; over.removeFromParent(); over.geometry.dispose(); over.material.dispose(); over = null; } } },
      /** Give the memory back when the visitor has gone on. */
      blur() { if (sharp?.isTexture) { over?.removeFromParent(); over = null; face.map = tex; sharp.dispose(); } sharp = null; this.fade = 1; this.most = CLOSEST; },
      addBack() { if (!behind) { behind = add(new T.PlaneGeometry(ow - bar * 0.5, oh - bar * 0.5), new T.MeshStandardMaterial({ map: backing(r, ow, oh, isPaper), roughness: 0.9 }), 0, 0, -0.012, art); behind.rotation.y = Math.PI; behind.layers.set(1); } },
      /** The magnifying glass: a disc that shows the same picture, larger, around the point it lies on. */
      lens(on, radius) {
        if (!tex) return;
        if (on && !glass) {
          glass = new T.Group(); art.add(glass); zoomed = (sharp?.isTexture ? sharp : tex).clone(); zoomed.needsUpdate = true;
          add(new T.CircleGeometry(1, 64), new T.MeshBasicMaterial({ map: zoomed, toneMapped: false, fog: false }), 0, 0, 0, glass);
          add(new T.TorusGeometry(1.02, 0.055, 14, 72), gold, 0, 0, 0, glass);
          const grip = add(new T.CylinderGeometry(0.075, 0.1, 1.1, 18), dark, 1.17, -1.17, 0, glass); grip.rotation.z = Math.PI / 4;
          glass.traverse((o) => o.layers.set(1));
        }
        if (glass) { glass.visible = on; R = radius; glass.scale.setScalar(R); }
      },
      lookAt(x, y) {
        if (!glass) return;
        x = T.MathUtils.clamp(x, -w / 2, w / 2); y = T.MathUtils.clamp(y, -h / 2, h / 2);
        glass.position.set(x, y, 0.12);
        const rx = 2 * R / LENS / w, ry = 2 * R / LENS / h, at = (c, size, span) => T.MathUtils.clamp(c / size + 0.5 - span / 2, 0, Math.max(0, 1 - span));
        zoomed.repeat.set(rx, ry); zoomed.offset.set(at(x, w, rx), at(y, h, ry));
      },
    };
  });

  // Bench along the wall, out of the walking line, and, at the end, three turned vessels in the museum tints under the title.
  const seat = new T.MeshStandardMaterial({ color: 0x7a3b34, roughness: 0.6 });
  if (n > 2) {
    const z = stops[2].z, x = half - 0.5;
    box(0.62, 0.14, 1.7, seat, x, 0.42, z, twin);
    for (const dz of [-0.72, 0.72]) for (const dx of [-0.24, 0.24]) box(0.05, 0.36, 0.05, dark, x + dx, 0.18, z + dz, twin);
  }
  ["aic", "cma", "met"].forEach((k, i) => {
    const x = (i - 1) * 1.45, tall = i === 1 ? 0.95 : 0.72;
    box(0.56, tall, 0.56, trim, x, tall / 2, back + 1.3, twin);
    const v = vase(TINT[TINT[name] ? name : k], i === 1 ? 0.95 : 0.78);
    v.position.set(x, tall, back + 1.3);
    twin.add(v);
  });
  const t = canvasTexture(1536, 512, (g, w, h) => {
    g.textAlign = "center"; g.fillStyle = "#f6ead8"; g.font = "600 210px Georgia, serif";
    const lines = wrap(g, title, w - 60, 2);
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 - (lines.length - 1) * 105 + i * 210 + 60));
  });
  add(new T.PlaneGeometry(4.8, 1.6), new T.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false, toneMapped: false }), 0, 3.15, back + 0.02, twin).renderOrder = 2;
  const soft = glow.clone();
  soft.opacity = 0.42;
  const wash = add(new T.PlaneGeometry(7.1, 7), soft, 0, 1.9, back + 0.01, twin);
  wash.renderOrder = 1;
  const key = new T.PointLight(0xffd3a6, 14, 9);
  key.position.set(0, 3.6, back + 3.4);
  scene.add(key);

  // The keeper of this museum, or the docent in the lesson hall, by the door.
  const host = person(TINT[name] ? name : "docent", { aic: 1.7, cma: 1.68, met: 1.82 }[name] || 1.7, blob, 0.1);
  host.position.set(half - 0.85, 0, -2.9); host.rotation.y = -0.55; twin.add(host);

  // The statue the visitor stands at gets a spotlight of its own: one lamp that moves, however many statues there are.
  const beam = new T.SpotLight(0xffe6cc, 0, 7, 0.5, 0.7, 1.2); scene.add(beam, beam.target);
  const mirror = clone(twin);
  mirror.scale.y = -1;
  scene.add(mirror);
  // Where a click on the floor will take the visitor.
  const ring = add(new T.RingGeometry(0.2, 0.26, 48), new T.MeshBasicMaterial({ color: 0xffe2b8, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }), 0, 0.012, 0);
  ring.rotation.x = -Math.PI / 2; ring.renderOrder = 3; ring.visible = false;
  stops.forEach((s, i) => { s.twin = mirror.getObjectByName(`art${i}`); });
  // The keeper's reflection copies every joint.
  const joints = (o) => { const l = []; o.traverse((x) => x.isBone && l.push(x)); return l; }, own = joints(host), theirs = joints(mirror.children[twin.children.indexOf(host)]);
  const reflect = () => own.forEach((b, i) => theirs[i].quaternion.copy(b.quaternion));
  return { stops, back, floor, ring, host, beam, reflect };
}

const loadTexture = (url) => new Promise((ok) => new T.TextureLoader().load(url, (t) => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; ok(t); }, undefined, () => ok(null)));

/** Open the walk-through. `records` are the works on the wall, in route order. `room` names the place, `rooms` the doors to the others. */
export async function openGallery({ records, title, start, room = "hall", rooms = [], onRoom, play = false }) {
  const dialog = document.createElement("dialog");
  dialog.className = "walk3d";
  dialog.setAttribute("aria-label", `${title}, 3D walk-through`);
  dialog.innerHTML = `<canvas aria-hidden="true"></canvas>
    <p class="w3-load" role="status">Hanging the works…</p>
    ${rooms.length ? `<nav class="w3-rooms" aria-label="Rooms">${rooms.map(([k, n]) => `<button type="button" data-k="${k}"${k === room ? ' aria-current="true"' : ""}>${n}</button>`).join("")}</nav>` : ""}
    <button type="button" class="w3-close">Leave the gallery</button>
    <details class="w3-about" hidden></details>
    <section class="w3-hunt" aria-label="Find the detail" hidden></section>
    <div class="w3-foot"><div class="w3-tools" role="group" aria-label="This work">
      <button type="button" class="w3-guess" hidden>It is this one</button>
      <button type="button" class="w3-take">Take it off the wall</button>
      <button type="button" class="w3-play" hidden>Play: find the detail</button>
      <span class="w3-held" hidden><button type="button" class="w3-over">Turn over</button><button type="button" class="w3-lens" aria-pressed="false">Magnifier</button><button type="button" class="w3-out" aria-label="Zoom out">−</button><button type="button" class="w3-in" aria-label="Zoom in">+</button><button type="button" class="w3-hang">Hang back</button></span></div>
      <div class="w3-bar"><button type="button" class="w3-prev" aria-label="Previous work">←</button>
      <div class="w3-cap" aria-live="polite"></div>
      <button type="button" class="w3-next" aria-label="Next work">→</button></div></div>`;
  document.body.append(dialog);
  dialog.showModal();
  const $ = (s) => dialog.querySelector(s), canvas = $("canvas");
  let renderer, raf = 0, observer;
  const gone = new AbortController();
  const scene = new T.Scene();
  dialog.addEventListener("close", () => {
    cancelAnimationFrame(raf);
    observer?.disconnect();
    gone.abort();
    scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap"]) m[k]?.dispose(); m.dispose(); } });
    scene.environment?.dispose();
    renderer?.dispose();
    dialog.remove();
  });
  $(".w3-close").addEventListener("click", () => dialog.close());
  $(".w3-rooms")?.addEventListener("click", (e) => { const k = e.target.closest("button")?.dataset.k; if (k && k !== room) { dialog.close(); onRoom(k); } });
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true }); } catch {
    $(".w3-load").textContent = "This browser cannot show 3D. The wall and the handout have the same works.";
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const [textures, models] = await Promise.all([Promise.all(records.map((r) => loadTexture(r.image))), Promise.all(records.map((r) => (r.model ? loadModel(r.model) : null))), loadPeople([PLACE[room] && room !== "hall" ? room : "docent"])]);
  if (!dialog.isConnected) return;
  const { stops, back, floor, ring, host, beam, reflect } = buildHall(scene, records, title, textures, models, renderer, room);
  $(".w3-load").remove();

  const camera = new T.PerspectiveCamera(50, 1, 0.05, 80);
  const still = reduced(), space = { x: HALL.half - 1, near: 1.4, far: back + 2.5 };
  // cam: where the visitor stands and looks. h turns (0 = down the hall, + = right), v tilts.
  let cam, at = -1, free = false, leg = null, drag = null, dirty = true, last = 0, steps = 0;
  const hold = createHold({ scene, camera, renderer, still }), fingers = new Map(); // fingers on a held work
  let tap = 0, spin = 0;
  const keys = new Set(), speed = { x: 0, z: 0 };
  const keep = (x, z) => ({ x: T.MathUtils.clamp(x, -space.x, space.x), z: T.MathUtils.clamp(z, space.far, space.near) });
  /** The visitor keeps the height of a person: bends a little to a small statue, looks up at a tall picture. `room` tilts the view for the caption. */
  const eyes = (want, cy, d, room) => { const y = T.MathUtils.clamp(want, 1.3, HALL.eye); return { y, v: Math.atan((cy - y) / d) - room }; };
  const view = (i) => {
    if (i < 0) return { x: 0, y: HALL.eye, z: camera.aspect < 0.8 ? 1.9 : 1.4, h: 0, v: 0.03 };
    const s = stops[i], tan = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
    if (s.stands) { const d = Math.max(s.h * 0.5 / tan * 1.7, s.w * 0.5 / (tan * camera.aspect) * 1.5, 0.6) + s.depth / 2; return { x: s.s * (HALL.half - s.out - d), ...eyes(s.cy + 0.1, s.cy, d, 0.04 + Math.atan(tan * 0.16)), z: s.z, h: s.s * Math.PI / 2 }; }
    const d = Math.min(Math.max(s.h * 0.5 / tan * 1.6, s.w * 0.5 / (tan * camera.aspect) * 1.25, 0.9), HALL.half * 2 - 0.5);
    return { x: s.s * (HALL.half - d), ...eyes(HALL.eye, s.cy, d, Math.atan(tan * 0.16)), z: s.z, h: s.s * Math.PI / 2 };
  };
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const caption = () => {
    $(".w3-prev").disabled = at < 0;
    $(".w3-next").disabled = at === stops.length - 1 && !free;
    if (document.activeElement?.disabled || document.activeElement === document.body) $(at < 0 ? ".w3-next" : ".w3-prev").focus(); // keys keep working at both ends
    const s = stops[at], held = hold.on, touch = matchMedia("(pointer: coarse)").matches;
    $(".w3-take").hidden = !s || held; $(".w3-take").textContent = s?.stands ? "Pick it up" : "Take it off the wall"; $(".w3-hang").textContent = s?.stands ? "Put it back" : "Hang back"; $(".w3-over").textContent = s?.stands ? "Turn around" : "Turn over"; $(".w3-lens").hidden = !!s?.stands; about(s); $(".w3-held").hidden = !held;
    $(".w3-guess").hidden = !s || held || !hunt?.asking; $(".w3-play").hidden = held || !hunt?.possible || !$(".w3-hunt").hidden;
    if (held) { $(".w3-lens").setAttribute("aria-pressed", hold.lens); $(".w3-lens").disabled = !s.face; $(".w3-out").disabled = hold.zoom <= 1; }
    $(".w3-cap").innerHTML = held
      ? `<strong>${esc(s.r.title)}</strong>${s.stands ? `<span>${s.real ? `Real size: ${esc(s.real.text)}` : ""}</span>` : ""}<span>${hold.lens ? "Move the glass over the picture." : hold.zoom > 1.15 ? (s.stands ? "Drag to look around it." : "Drag to move the picture.") : `Drag to turn it all the way round. ${touch ? "Pinch or double-tap" : "Scroll or double-click"} to come closer.`}</span><span><a href="${esc(s.r.source_url)}" target="_blank" rel="noopener">Full-size picture at ${esc(MUSEUM[s.r.node])}</a></span>`
      : s
      ? `<strong>${esc(s.r.title)}</strong><span>${esc([s.r.artist !== "Unknown" ? s.r.artist : "", s.r.date].filter(Boolean).join(", "))}</span><span>${s.real ? `${s.stands ? "The museum's 3D scan at" : "Shown at"} real size, ${esc(s.real.text)}` : s.stands ? "The museum's 3D scan" : "Photograph, not to scale"} · <a href="${esc(s.r.source_url)}" target="_blank" rel="noopener">${esc(MUSEUM[s.r.node])}</a></span>`
      : `<strong>${esc(title)}</strong><span>${stops.length} works. ${matchMedia("(pointer: coarse)").matches ? "Tap a work or the floor to walk there." : "Click a work or the floor to walk there, or use W A S D."} Drag to look around.</span>`;
  };
  /** What the museum itself says about the work, beside it while it is in the hands. */
  const about = (s) => {
    const box = $(".w3-about"), on = !!s && hold.on;
    if (on && box.hidden) {
      const { r } = s, facts = [[r.artist !== "Unknown" && "Made by", r.artist], ["When", r.date], [r.culture && "Where", r.culture], [r.medium && "Made of", r.medium], [r.dimensions && "Size", (r.dimensions || "").split(/\s*\(/)[0]]].filter(([k]) => k);
      box.innerHTML = `<summary>What is it?</summary><div>${r.description ? `<p>${esc(r.description)}</p>` : ""}<dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl><small>${esc(r.description ? `Text: ${MUSEUM[r.node]}. ` : "")}${esc(r.credit || "")}</small></div>`;
      box.open = dialog.clientWidth > 900;
    }
    box.hidden = !on || !$(".w3-hunt").hidden; // the game keeps its place on the screen
  };
  const walk = (to) => { leg = plan(cam, to, still); last = 0; ring.visible = false; };
  const take = () => { if (at < 0 || hold.on) return; if (free) go(at); keys.clear(); leg = null; cam = { ...view(at) }; hold.take(stops[at]); caption(); $(".w3-over").focus(); dirty = true; };
  const hang = () => { if (!hold.on) return; hold.hang(); fingers.clear(); caption(); $(".w3-take").focus(); dirty = true; };
  const go = (i) => { hold.hang(); at = Math.max(-1, Math.min(stops.length - 1, i)); free = false; walk(view(at)); caption(); };
  /** Strolling: the caption and the arrows follow the nearest work. */
  const near = () => {
    let best = -1, far = cam.z > stops[0].z + 2.2 ? 0 : Infinity;
    stops.forEach((s, i) => { const d = Math.hypot(s.z - cam.z, s.s * HALL.half - cam.x); if (d < far) { far = d; best = i; } });
    if (best !== at || !free) { at = best; free = true; caption(); }
  };
  const size = () => {
    const w = dialog.clientWidth, h = dialog.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 62 : 50;
    camera.updateProjectionMatrix();
    if (!free) { leg = null; cam = view(at); }
    hold.fit();
    dirty = true;
  };
  const photo = async (id) => { const t = await loadTexture(`large/${id.replace(":", "-")}.jpg`), img = t?.image; t?.dispose(); return img; };
  const hunt = createHunt({ box: $(".w3-hunt"), stops, large: photo, restart: () => { go(-1); $(".w3-next").focus(); }, end: () => { caption(); dirty = true; } });
  observer = new ResizeObserver(size);
  observer.observe(dialog);
  size();
  caption();
  $(".w3-prev").addEventListener("click", () => go(at - 1));
  $(".w3-next").addEventListener("click", () => go(at + 1));
  const act = (f) => () => { if (hold.on) { f(); caption(); dirty = true; } };
  const HELD = { over: () => hold.over(), lens: () => hold.setLens(!hold.lens), in: () => hold.zoomTo(hold.zoom * 1.5), out: () => hold.zoomTo(hold.zoom / 1.5) };
  for (const k in HELD) $(`.w3-${k}`).addEventListener("click", act(HELD[k]));
  $(".w3-take").addEventListener("click", take);
  $(".w3-play").addEventListener("click", () => hunt.start());
  $(".w3-guess").addEventListener("click", () => { if (hunt.guess(at) && free) go(at); caption(); dirty = true; });
  $(".w3-hang").addEventListener("click", hang);
  dialog.addEventListener("cancel", (e) => { if (hold.on) { e.preventDefault(); hang(); } }); // Escape hangs the work back first

  const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] };
  dialog.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (hold.on) {
      const turn = { ArrowRight: [0.26, 0], ArrowLeft: [-0.26, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] }[e.key], f = { "+": HELD.in, "=": HELD.in, "-": HELD.out, f: HELD.over, m: HELD.lens }[e.key];
      if (turn) { e.preventDefault(); hold.turn(...turn); dirty = true; } else if (f) { e.preventDefault(); act(f)(); }
      return;
    }
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); go(at + d); } else if (MOVE[e.code]) { e.preventDefault(); keys.add(e.code); dirty = true; }
  });
  dialog.addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear(), { signal: gone.signal });

  const ray = new T.Raycaster(), spot = new T.Vector2();
  const under = (e) => {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(spot.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera);
    return ray.intersectObjects([floor, ...stops.map((s) => s.target)], false)[0];
  };
  /** Where a finger is, in half screen heights from the middle. */
  const spotOf = (e) => { const b = canvas.getBoundingClientRect(); return [((e.clientX - b.left) / b.width * 2 - 1) * camera.aspect, 1 - (e.clientY - b.top) / b.height * 2]; };
  const middle = () => { const [a, b] = [...fingers.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, gap: Math.hypot(a[0] - b[0], a[1] - b[1]) }; };
  /** Fingers on the held work: one turns it, or moves it when it is close; two pinch. Returns true when the event is used up. */
  function handle(e, what) {
    if (!hold.on) return false;
    const p = spotOf(e), was = fingers.get(e.pointerId);
    if (what === "down") {
      canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, p); spin = 0;
      if (fingers.size === 1) drag = { x: e.clientX, y: e.clientY, moved: false, t: e.timeStamp }; else if (drag) drag.moved = true;
      if (hold.lens) hold.look(...p);
    } else if (what === "move") {
      canvas.style.cursor = hold.lens ? "none" : "";
      if (hold.lens) { hold.look(...p); dirty = true; return true; }
      if (!was) return true;
      const before = fingers.size === 2 && middle(); fingers.set(e.pointerId, p);
      if (before) { const m = middle(); hold.slide(m.x - before.x, m.y - before.y); hold.zoomTo(hold.zoom * m.gap / (before.gap || 1), m.x, m.y); caption(); } else {
        if (!drag || (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6)) { fingers.set(e.pointerId, was); return true; }
        drag.moved = true;
        const dx = p[0] - was[0], dy = p[1] - was[1], ms = Math.max(1, e.timeStamp - drag.t); drag.t = e.timeStamp;
        if (hold.zoom > 1.15 && !stops[at].stands) hold.slide(dx, dy); else { hold.turn(dx * 2.6, -dy * 1.7); spin = spin * 0.6 + dx * 2.6 / ms * 1000 * 0.4; }
      }
    } else {
      fingers.delete(e.pointerId);
      if (!fingers.size && drag) {
        if (drag.moved) { if ((hold.zoom <= 1.15 || stops[at]?.stands) && !hold.lens) hold.release(e.timeStamp - drag.t < 60 ? spin : 0); } else if (what === "up" && !hold.lens) {
          if (!hold.covers(...p)) { drag = null; hang(); return true; }
          if (e.timeStamp - tap < 350) { hold.zoomTo(hold.zoom > 1.15 ? 1 : 2.6, ...p); tap = 0; caption(); } else tap = e.timeStamp;
        }
        drag = null;
      }
    }
    dirty = true;
    return true;
  }
  canvas.addEventListener("wheel", (e) => { if (!hold.on) return; e.preventDefault(); if (hold.lens) return; hold.zoomTo(hold.zoom * Math.exp(-T.MathUtils.clamp(e.deltaY, -120, 120) * (e.ctrlKey ? 0.012 : 0.0032)), ...spotOf(e)); caption(); dirty = true; }, { passive: false });
  canvas.addEventListener("pointerdown", (e) => { if (handle(e, "down")) return; drag = { x: e.clientX, y: e.clientY, h: cam.h, v: cam.v, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (handle(e, "move")) return;
    if (!drag) {
      const hit = e.pointerType === "mouse" && !leg && under(e), onFloor = hit && hit.object === floor;
      canvas.style.cursor = hit ? "pointer" : "";
      if (onFloor) Object.assign(ring.position, keep(hit.point.x, hit.point.z));
      if (onFloor || ring.visible) dirty = true;
      ring.visible = !!onFloor;
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    if (!drag.moved) { drag.moved = true; if (leg) { leg = null; near(); } drag.h = cam.h; drag.v = cam.v; ring.visible = false; }
    cam.h = drag.h - dx * 0.003;
    cam.v = T.MathUtils.clamp(drag.v + dy * 0.003, -0.7, 0.7);
    dirty = true;
  });
  canvas.addEventListener("pointerup", (e) => {
    if (handle(e, "up")) return;
    const click = drag && !drag.moved;
    drag = null;
    const hit = click && under(e);
    if (!hit) return;
    if (hit.object !== floor) { const i = hit.object.userData.stop; return i === at && !free && !leg ? take() : go(i); }
    const to = keep(hit.point.x, hit.point.z);
    free = true;
    walk({ ...to, y: HALL.eye, v: 0, h: Math.hypot(to.x - cam.x, to.z - cam.z) > 1 ? Math.atan2(to.x - cam.x, cam.z - to.z) : cam.h });
  });
  canvas.addEventListener("pointercancel", (e) => { if (!handle(e, "cancel")) drag = null; });
  $(".w3-next").focus();

  const dir = new T.Vector3(), WHITE = new T.Color(1, 1, 1), sharp = []; // the last works seen up close keep their large photographs
  let clock = 0, gaze = 0;
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    // Held keys: walk where the visitor looks, with a soft start and stop.
    const push = { x: 0, z: 0 };
    for (const k of keys) { const [r, f] = MOVE[k]; push.x += Math.sin(cam.h) * f + Math.cos(cam.h) * r; push.z += -Math.cos(cam.h) * f + Math.sin(cam.h) * r; }
    const n = Math.hypot(push.x, push.z) || 1, soft = 1 - Math.exp(-dt * 9);
    speed.x += (push.x / n * 2.6 - speed.x) * soft; speed.z += (push.z / n * 2.6 - speed.z) * soft;
    const v = Math.hypot(speed.x, speed.z);
    let bob = 0;
    if (keys.size || v > 0.02) {
      leg = null;
      Object.assign(cam, keep(cam.x + speed.x * dt, cam.z + speed.z * dt));
      cam.y += (HALL.eye - cam.y) * soft;
      steps += v * dt; bob = Math.min(1, v / 2);
      near(); dirty = true;
    } else if (leg) {
      leg.t += dt / leg.time;
      const was = cam;
      cam = along(leg, Math.min(1, leg.t));
      steps += Math.hypot(cam.x - was.x, cam.z - was.z); bob = Math.sin(Math.PI * Math.min(1, leg.t));
      dirty = true;
      if (leg.t >= 1) { leg = null; if (free) near(); }
    }
    // The light comes up on the work the visitor has walked to and rests on the others.
    stops.forEach((s, i) => {
      const want = free || at < 0 || i === at ? 1 : 0.5;
      if (Math.abs(want - s.lit) < 0.004) return;
      s.lit += (want - s.lit) * (still ? 1 : 1 - Math.exp(-dt * 2.6));
      s.light.opacity = s.lit * (s.stands ? 0.4 : 1); s.face?.color.copy(WHITE).multiplyScalar(0.4 + 0.6 * s.lit);
      dirty = true;
    });
    const here = stops[at];
    if (here?.sharpen && !leg && !v && sharp[0] !== here) {
      if (sharp.includes(here)) sharp.splice(sharp.indexOf(here), 1);
      sharp.unshift(here); here.sharpen(); if (sharp.length > 3) sharp.pop().blur();
    }
    for (const s of sharp) if (s.fade < 1) { s.clear(dt); dirty = true; }
    const lamp = here?.stands ? 26 : 0;
    if (Math.abs(lamp - beam.intensity) > 0.05) { beam.intensity += (lamp - beam.intensity) * (still ? 1 : 1 - Math.exp(-dt * 4)); dirty = true; }
    if (here?.stands) { beam.position.set(cam.x - here.s * 0.5, 3.4, here.z + 1.3); beam.target.position.set(...(hold.on ? [cam.x + here.s, cam.y, here.z] : [here.g.position.x, here.cy, here.z])); }
    if (hold.step(dt)) dirty = true;
    // The keeper breathes and follows a visitor who is near and can see them.
    const dx = cam.x - host.position.x, dz = cam.z - host.position.z, close = Math.hypot(dx, dz) < 8 && (-dx * Math.sin(cam.h) + dz * Math.cos(cam.h)) > -0.5 && !hold.on;
    if (close && (!still || dirty)) {
      clock += dt; const want = T.MathUtils.clamp(Math.atan2(dx, dz) - host.rotation.y, -0.75, 0.75);
      gaze += (want - gaze) * (still ? 1 : 1 - Math.exp(-dt * 3)); host.userData.look(gaze, still ? 0 : Math.sin(clock * 1.6)); reflect(); dirty = true;
    }
    if (!dirty) return; // nothing moved: no GPU work
    dirty = false;
    camera.position.set(cam.x, cam.y + (still ? 0 : Math.sin(steps * Math.PI * 2 / 0.75) * 0.013 * bob), cam.z);
    camera.lookAt(dir.set(Math.sin(cam.h) * Math.cos(cam.v), Math.sin(cam.v), -Math.cos(cam.h) * Math.cos(cam.v)).add(camera.position));
    hold.render();
  };
  if (play && hunt.possible) hunt.start();
  if (start) go(stops.findIndex((s) => s.r.id === start));
  raf = requestAnimationFrame(tick);
}
