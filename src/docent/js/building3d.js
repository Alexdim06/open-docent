// The first screen: a museum cut open like an architect's model. Every collection site is its own gallery
// upstairs; the lesson hall is below. Questions travel in the pneumatic post, chosen works come down and
// leave an "on loan" card behind. It only draws: flow.js tells it what really happened. All of it is invented.
import * as T from "three";

export const ROOMS = ["aic", "cma", "met"];
const TINT = { aic: 0xf08a97, cma: 0x7fbbe0, met: 0xc3a5e6 };
const WALL = { aic: "#8e3a45", cma: "#2f6378", met: "#66508a", hall: "#a8553f" };
const SKIN = 0.02; // paint, floor and ceiling lie this far off the structure, or the two surfaces flicker
const D = 4.6, H = 4.3, H0 = 4.5, SLAB = 0.62, SIDE = 0.24, MAX_GALLERY = 8;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

function canvas(w, h, draw, repeat) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

/** A painted wall: panelling below, a picture rail above, corners a little darker. Each gallery has its own pattern. */
const wallTexture = (key, w, h) => canvas(1024, Math.round(1024 * h / w), (g, W, HH) => {
  const s = W / w;
  g.fillStyle = WALL[key]; g.fillRect(0, 0, W, HH);
  if (key === "aic") { // stripes, like silk wallpaper
    g.fillStyle = "rgba(255,220,210,.055)";
    for (let x = 0; x < W; x += s * 0.36) g.fillRect(x, 0, s * 0.18, HH);
  } else if (key === "met") { // stone courses
    g.strokeStyle = "rgba(20,8,40,.22)"; g.lineWidth = 2;
    for (let y = 0, r = 0; y < HH; y += s * 0.52, r++) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); for (let x = (r % 2) * s * 0.6; x < W; x += s * 1.2) { g.moveTo(x, y); g.lineTo(x, y + s * 0.52); } g.stroke(); }
  } else if (key === "cma") { // tall panels
    g.strokeStyle = "rgba(215,240,250,.16)"; g.lineWidth = 3;
    const n = Math.max(2, Math.round(w / 1.5)), pw = W / n;
    for (let i = 0; i < n; i++) g.strokeRect(i * pw + s * 0.14, s * 0.5, pw - s * 0.28, HH - s * 1.55);
  }
  g.fillStyle = "rgba(0,0,0,.2)"; g.fillRect(0, HH - s * 0.72, W, s * 0.72);
  g.fillStyle = "rgba(255,240,220,.4)"; g.fillRect(0, HH - s * 0.75, W, s * 0.05); g.fillRect(0, s * 0.3, W, s * 0.04);
  const side = g.createLinearGradient(0, 0, W, 0);
  side.addColorStop(0, "rgba(0,0,0,.34)"); side.addColorStop(0.09, "rgba(0,0,0,0)"); side.addColorStop(0.91, "rgba(0,0,0,0)"); side.addColorStop(1, "rgba(0,0,0,.34)");
  g.fillStyle = side; g.fillRect(0, 0, W, HH);
  const top = g.createLinearGradient(0, 0, 0, HH);
  top.addColorStop(0, "rgba(0,0,0,.34)"); top.addColorStop(0.3, "rgba(0,0,0,0)"); top.addColorStop(0.86, "rgba(0,0,0,0)"); top.addColorStop(1, "rgba(0,0,0,.4)");
  g.fillStyle = top; g.fillRect(0, 0, W, HH);
});

const floorTexture = (key, w) => canvas(512, 512, (g, S) => {
  if (key === "met" || key === "cma") {
    const [a, b] = key === "met" ? ["#d9d0de", "#8d7ea0"] : ["#d5e0e2", "#6d8f9b"];
    g.fillStyle = a; g.fillRect(0, 0, S, S);
    g.fillStyle = b; g.fillRect(0, 0, S / 2, S / 2); g.fillRect(S / 2, S / 2, S / 2, S / 2);
  } else {
    const tones = ["#a9744c", "#b67f55", "#9f6c46", "#bd8659"];
    for (let r = 0, k = 0; r < 8; r++) for (let c = -1; c < 3; c++, k++) { g.fillStyle = tones[(k * 3 + r) % 4]; g.fillRect(c * S / 2 + (r % 2) * S / 4, r * S / 8, S / 2 - 2, S / 8 - 2); }
  }
}, [w / 1.6, D / 1.6]);

const glowTexture = () => canvas(128, 128, (g, S) => {
  const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  r.addColorStop(0, "rgba(255,226,180,1)"); r.addColorStop(0.35, "rgba(255,200,140,.35)"); r.addColorStop(1, "rgba(255,180,120,0)");
  g.fillStyle = r; g.fillRect(0, 0, S, S);
});
const blobTexture = () => canvas(64, 64, (g, S) => {
  const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  r.addColorStop(0, "rgba(0,0,0,.6)"); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.fillRect(0, 0, S, S);
});

/** Pictures side by side in one or two centred rows: [{x, y, w, h}] around (0, 0). */
export function hangRows(aspects, width, height, rows) {
  const per = Math.ceil(aspects.length / rows), gap = 0.26, out = [];
  const rowH = Math.min(rows === 1 ? height * 0.74 : (height - gap) / rows, 2.3);
  for (let r = 0; r < rows; r++) {
    const list = aspects.slice(r * per, (r + 1) * per).map((a) => Math.min(Math.max(a, 0.42), 1.9));
    if (!list.length) continue;
    const k = Math.min(rowH, (width - gap * (list.length - 1)) / list.reduce((s, a) => s + a, 0));
    let x = -(list.reduce((s, a) => s + a * k, 0) + gap * (list.length - 1)) / 2;
    const y = rows === 1 ? 0 : (0.5 - r) * (rowH + gap);
    for (const a of list) { out.push({ x: x + a * k / 2, y, w: a * k, h: k }); x += a * k + gap; }
  }
  return out;
}

/** A scale figure of the kind architects put in models, with legs that walk. */
function figure(color, tall, blob) {
  const g = new T.Group(), m = new T.MeshStandardMaterial({ color, roughness: 0.75 }), skin = new T.MeshStandardMaterial({ color: 0xf0d2b6, roughness: 0.8, emissive: 0xa0755a, emissiveIntensity: 0.6 });
  const body = new T.Mesh(new T.LatheGeometry([[0, -0.36], [0.2, -0.36], [0.185, -0.1], [0.165, 0.1], [0.185, 0.24], [0.15, 0.33], [0.06, 0.38], [0, 0.39]].map(([x, y]) => new T.Vector2(x, y)), 24), m); body.position.y = 0.98; body.scale.z = 0.7;
  const head = new T.Mesh(new T.SphereGeometry(0.155, 20, 16), skin); head.position.y = 1.5;
  const hair = new T.Mesh(new T.SphereGeometry(0.168, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), new T.MeshStandardMaterial({ color: 0x3a2620, roughness: 0.9 })); hair.position.y = 1.515; hair.rotation.x = -0.25;
  const eye = new T.MeshBasicMaterial({ color: 0x2a1a16 });
  for (const s of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(0.02, 8, 8), eye); e.position.set(s * 0.055, 0.0, 0.147); head.add(e); }
  g.add(body, head, hair);
  const limb = (x, y, len, r, mat) => { const p = new T.Group(); p.position.set(x, y, 0); const l = new T.Mesh(new T.CapsuleGeometry(r, len, 4, 10), mat); l.position.y = -len / 2; p.add(l); g.add(p); return p; };
  const dark = new T.MeshStandardMaterial({ color: 0x2e2733, roughness: 0.8 });
  const legs = [limb(-0.08, 0.72, 0.58, 0.068, dark), limb(0.08, 0.72, 0.58, 0.068, dark)], arms = [limb(-0.21, 1.2, 0.42, 0.05, m), limb(0.21, 1.2, 0.42, 0.05, m)];
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const b = new T.Mesh(new T.PlaneGeometry(0.9, 0.6), blob); b.rotation.x = -Math.PI / 2; b.position.y = 0.012; g.add(b);
  g.scale.setScalar(tall / 1.66);
  g.userData.pose = (phase, amount) => {
    const s = Math.sin(phase) * 0.55 * amount;
    arms[0].rotation.z = -0.12; arms[1].rotation.z = 0.12;
    legs[0].rotation.x = s; legs[1].rotation.x = -s; arms[0].rotation.x = -s * 0.8; arms[1].rotation.x = s * 0.8;
    body.position.y = 0.98 + Math.abs(Math.cos(phase)) * 0.025 * amount; head.position.y = 1.5 + Math.abs(Math.cos(phase)) * 0.025 * amount;
  };
  return g;
}

/**
 * :param host: The element that receives the canvas and the room labels.
 * :param enter: Called with "aic" | "cma" | "met" | "hall" when the visitor steps into a room.
 * :return: The building's controls, or null when the browser cannot draw it.
 */
export function openBuilding(host, { enter }) {
  let renderer;
  try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" }); } catch { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.prepend(renderer.domElement);

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(22, 1, 3, 120);
  const loader = new T.TextureLoader(), cache = new Map(), still = reduced();
  const texture = (url) => { if (!cache.has(url)) cache.set(url, new Promise((ok) => loader.load(url, (t) => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; ok(t); }, undefined, () => ok(null)))); return cache.get(url); };
  const sky = new T.HemisphereLight(0xd6d2f2, 0x5a3c32, 1.15); scene.add(sky);
  const moon = new T.DirectionalLight(0xffe3c4, 1.5);
  moon.position.set(-5, 32, 9); /* steep, so it lights the thresholds and never cuts shapes into the back walls */ moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.03;
  scene.add(moon, moon.target);

  const plaster = new T.MeshStandardMaterial({ color: 0xf1e4cf, roughness: 0.86 });
  const cut = new T.MeshStandardMaterial({ color: 0xfff3df, roughness: 0.9, emissive: 0x7d5c48, emissiveIntensity: 0.55 });
  const brass = new T.MeshStandardMaterial({ color: 0xe0ab58, metalness: 0.55, roughness: 0.32, emissive: 0x5a3508, emissiveIntensity: 0.5 });
  const iron = new T.MeshStandardMaterial({ color: 0x2c3340, metalness: 0.4, roughness: 0.55 });
  const wood = new T.MeshStandardMaterial({ color: 0x5b3524, roughness: 0.6 });
  const blob = new T.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false });
  const glowMap = glowTexture();
  const halo = (color, size, opacity = 1) => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowMap, color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending })); s.scale.setScalar(size); return s; };

  let world = null, W = 0, dirty = true, alive = true, seen = true, last = 0, raf = 0;
  const rooms = {}, tubes = {}, jobs = new Set();
  let people = [], teller = null, dolly = null, keepers = {};
  const desk = new T.Vector3();
  const aim = { x: 0, y: 0, tx: 0, ty: 0 };

  const mesh = (geo, mat, x, y, z, parent, shadow = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = shadow; parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent, shadow) => mesh(new T.BoxGeometry(w, h, d), mat, x, y, z, parent, shadow);

  function room(key, x, y, w, h) {
    const g = new T.Group(); g.position.set(x, y, 0); world.add(g);
    const lit = (o) => new T.MeshStandardMaterial({ roughness: 0.9, ...o });
    const back = lit({ map: wallTexture(key, w, h) }), side = lit({ color: new T.Color(WALL[key]).multiplyScalar(0.92) }), ground = lit({ map: floorTexture(key, w), roughness: 0.6 });
    mesh(new T.PlaneGeometry(w, h), back, 0, h / 2, -D, g, false);
    for (const s of [-1, 1]) mesh(new T.PlaneGeometry(D, h), side, s * (w / 2 - SKIN), h / 2, -D / 2, g, false).rotation.y = -s * Math.PI / 2;
    mesh(new T.PlaneGeometry(w, D), ground, 0, SKIN, -D / 2, g, false).rotation.x = -Math.PI / 2;
    mesh(new T.PlaneGeometry(w, D), lit({ color: 0xe9d8c0 }), 0, h - SKIN, -D / 2, g, false).rotation.x = Math.PI / 2;
    box(w, 0.1, 0.07, plaster, 0, h - 0.28, -D + 0.04, g, false); box(w, 0.16, 0.05, plaster, 0, 0.08, -D + 0.03, g, false);
    const lamps = (key === "hall" ? [-0.3, 0, 0.3] : [0]).map((k) => { const l = new T.PointLight(0xffcf9a, 0, 13, 1.55); l.position.set(k * w, h - 0.75, -D * 0.38); g.add(l);
      box(0.025, 0.2, 0.025, brass, k * w, h - 0.1, -D * 0.38, g, false);
      mesh(new T.ConeGeometry(0.2, 0.16, 24, 1, true), brass, k * w, h - 0.24, -D * 0.38, g, false);
      mesh(new T.SphereGeometry(0.085, 16, 12), new T.MeshBasicMaterial({ color: 0xffe9c4 }), k * w, h - 0.33, -D * 0.38, g, false);
      l.userData.halo = halo(0xffb870, 1.5, 0.5); l.userData.halo.position.set(k * w, h - 0.33, -D * 0.36); g.add(l.userData.halo);
      return l;
    });
    const pic = new T.Group(); pic.position.set(w * ({ aic: -0.06, cma: -0.05, met: 0.05 }[key] || 0), key === "hall" ? 2.3 : 2.34, -D + 0.06); g.add(pic);
    const hit = mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ visible: false }), 0, h / 2, 0.05, g, false); hit.userData.room = key;
    return { key, g, x, y, w, h, lamps, pic, hit, level: 0.34, want: 0.34, works: [], token: 0, hover: 0 };
  }

  /** What makes each gallery a different place: iron and glass, a vault, a colonnade. */
  function architecture(key, x, y, w) {
    const g = new T.Group(); g.position.set(x, y, 0); world.add(g);
    const top = H + SIDE, gw = w + SIDE;
    if (key === "aic") {
      const rise = 1.5, slope = Math.hypot(gw / 2, rise), a = Math.atan2(rise, gw / 2);
      const glass = new T.MeshStandardMaterial({ color: 0xffd9b8, transparent: true, opacity: 0.3, roughness: 0.15, emissive: 0xffb27a, emissiveIntensity: 0.32, side: T.DoubleSide, depthWrite: false });
      rooms.aic.glass = glass;
      for (const s of [-1, 1]) {
        const p = mesh(new T.PlaneGeometry(slope, D), glass, s * gw / 4, top + rise / 2, -D / 2, g, false); p.rotation.set(-Math.PI / 2, 0, 0); p.rotation.order = "ZXY"; p.rotation.z = -s * a;
        for (let i = 0; i <= 5; i++) { const b = box(slope, 0.07, 0.07, iron, s * gw / 4, top + rise / 2, -D * i / 5, g); b.rotation.z = -s * a; }
      }
      for (let i = 0; i <= 8; i++) { const k = i / 8 * 2 - 1; box(0.055, 0.055, D, iron, k * gw / 2, top + rise * (1 - Math.abs(k)), -D / 2, g); }
      for (let i = 1; i < 6; i++) { const k = i / 6 * 2 - 1; box(0.05, rise * (1 - Math.abs(k)), 0.05, iron, k * gw / 2, top + rise * (1 - Math.abs(k)) / 2, 0, g); }
      box(gw, 0.1, 0.1, iron, 0, top + 0.02, 0, g);
      // Iron arch across the front of the room.
      for (const s of [-1, 1]) { const c = mesh(new T.TorusGeometry(1.15, 0.05, 8, 24, Math.PI / 2), iron, s * (w / 2 - 1.15), H - 1.15, -0.12, g); c.rotation.z = s > 0 ? 0 : Math.PI / 2; box(0.1, H, 0.1, iron, s * (w / 2 - 0.05), H / 2, -0.12, g); }
    } else if (key === "cma") {
      const copper = new T.MeshStandardMaterial({ color: 0x5f9d94, roughness: 0.6, metalness: 0.25, side: T.DoubleSide }), r = gw / 2, flat = 1.55 / r;
      const v = mesh(new T.CylinderGeometry(r, r, D, 56, 1, true, -Math.PI / 2, Math.PI), copper, 0, top, -D / 2, g); v.rotation.x = -Math.PI / 2; v.scale.z = flat;
      const face = mesh(new T.CircleGeometry(r, 56, 0, Math.PI), cut, 0, top, 0.001, g); face.scale.y = flat;
      const eye = mesh(new T.CircleGeometry(r * 0.72, 48, 0, Math.PI), new T.MeshStandardMaterial({ color: 0x16232e, emissive: 0xffc48a, emissiveIntensity: 0.5 }), 0, top + 0.13, 0.02, g, false); eye.scale.y = flat; rooms.cma.glass = eye.material;
      for (let i = 1; i < 8; i++) { const a = Math.PI * i / 8; const b = box(r * 0.72, 0.045, 0.045, cut, Math.cos(a) * r * 0.36, top + 0.13 + Math.sin(a) * r * 0.36 * flat, 0.04, g, false); b.rotation.z = Math.atan2(Math.sin(a) * flat, Math.cos(a)); b.scale.x = Math.hypot(Math.cos(a), Math.sin(a) * flat); }
      for (let i = 1; i < 6; i++) { const rib = mesh(new T.TorusGeometry(r + 0.02, 0.05, 6, 48, Math.PI), copper, 0, top, -D * i / 5, g); rib.scale.y = flat; }
      // Spandrels: the opening itself is an arch.
      const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, 1.3); s.lineTo(w / 2, 1.3); s.lineTo(w / 2, 0); s.absellipse(0, 0, w / 2, 1.12, 0, Math.PI, false);
      mesh(new T.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false, curveSegments: 40 }), cut, 0, H - 1.3, -0.18, g);
    } else {
      box(gw + 0.3, 0.3, D + 0.1, cut, 0, top + 0.15, -D / 2 - 0.05, g); box(gw + 0.36, 0.07, 0.12, plaster, 0, top + 0.29, 0.02, g, false);
      const drum = mesh(new T.CylinderGeometry(1.5, 1.6, 0.5, 40), plaster, 0, top + 0.55, -D / 2, g); drum.castShadow = true;
      for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; box(0.11, 0.34, 0.05, new T.MeshBasicMaterial({ color: 0xffc98c }), Math.cos(a) * 1.55, top + 0.56, -D / 2 + Math.sin(a) * 1.55, g, false).rotation.y = Math.PI / 2 - a; }
      mesh(new T.SphereGeometry(1.45, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: 0x8b78b0, roughness: 0.55, metalness: 0.2 }), 0, top + 0.78, -D / 2, g).scale.y = 0.72;
      mesh(new T.SphereGeometry(0.14, 16, 12), brass, 0, top + 1.98, -D / 2, g);
      const n = w > 6 ? 4 : 2;
      for (let i = 0; i < n; i++) { // a colonnade at both sides, never in front of the pictures
        const s = i % 2 ? 1 : -1, cx = s * (w / 2 - 0.32 - Math.floor(i / 2) * 0.62);
        mesh(new T.CylinderGeometry(0.15, 0.19, H - 0.55, 20), plaster, cx, H / 2, -0.3, g); box(0.5, 0.2, 0.5, plaster, cx, 0.1, -0.3, g); box(0.5, 0.2, 0.5, plaster, cx, H - 0.12, -0.3, g);
      }
    }
  }

  function build(wide) {
    if (world) { scene.remove(world); world.traverse((o) => { o.geometry?.dispose(); }); }
    world = new T.Group(); scene.add(world);
    W = wide ? 7.9 : 4.5;
    const total = W * 3 + SIDE * 4, y1 = H0 + SLAB, xs = [-1, 0, 1].map((i) => i * (W + SIDE));
    rooms.hall = room("hall", 0, 0, total - SIDE * 2, H0);
    ROOMS.forEach((k, i) => { rooms[k] = room(k, xs[i], y1, W, H); });
    // The structure that was cut: slabs and walls.
    box(total, SLAB, D + 0.1, cut, 0, H0 + SLAB / 2, -D / 2 - 0.05, world);
    box(total + 0.2, SIDE, D + 0.1, cut, 0, y1 + H + SIDE / 2, -D / 2 - 0.05, world);
    for (const s of [-1, 1]) box(SIDE, H0, D, cut, s * (total / 2 - SIDE / 2), H0 / 2, -D / 2, world);
    for (let i = 0; i < 4; i++) box(SIDE, H, D, cut, -total / 2 + SIDE / 2 + i * (W + SIDE), y1 + H / 2, -D / 2, world);
    ROOMS.forEach((k, i) => architecture(k, xs[i], y1, W));

    // Street: a stone terrace, steps, trees and lamps.
    const stone = new T.MeshStandardMaterial({ color: 0x8d8798, roughness: 0.95 });
    box(total + 13, 0.3, D + 7, stone, 0, -0.45, -D / 2 + 1, world); box(total + 1.6, 0.3, D + 2.2, plaster, 0, -0.15, -D / 2 + 0.4, world);
    const PER = 520, leaves = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), PER * 6), o = new T.Object3D(), tone = new T.Color();
    leaves.castShadow = leaves.receiveShadow = true; world.add(leaves);
    let seed = 7, leaf = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [x, z, s] of [[-1.9, -1, 1.25], [-3.6, -3, 1.7], [-5, -0.4, 1], [1.9, -1.4, 1.35], [3.5, -3.2, 1.8], [5.1, -0.6, 1.05]]) {
      const tx = Math.sign(x) * total / 2 + x;
      mesh(new T.CylinderGeometry(0.07 * s, 0.13 * s, 1.7 * s, 12), wood, tx, 0.55 * s - 0.3, z, world);
      for (let i = 0; i < PER; i++) { // many small clumps on an egg-shaped crown, lighter towards the top
        const up = 1 - 2 * (i + 0.5) / PER, turn = i * 2.39996, ring = Math.sqrt(1 - up * up), out = 0.6 + rnd() * 0.46;
        o.position.set(tx + Math.cos(turn) * ring * out * 0.92 * s, (1.95 + up * out * 1.08) * s, z + Math.sin(turn) * ring * out * 0.86 * s);
        o.rotation.set(rnd() * 3, rnd() * 3, 0); const c = (0.13 + rnd() * 0.1) * s; o.scale.set(c, c * 0.55, c * 1.25); o.updateMatrix(); leaves.setMatrixAt(leaf, o.matrix);
        leaves.setColorAt(leaf++, tone.setHSL(0.4 - (up + 1) * 0.045 + rnd() * 0.03, 0.34, 0.1 + (up + 1) * 0.05 + rnd() * 0.05));
      }
    }
    for (const s of [-1, 1]) {
      const x = s * (total / 2 + 0.95); mesh(new T.CylinderGeometry(0.04, 0.07, 2.7, 10), iron, x, 1.2, 1.6, world);
      mesh(new T.SphereGeometry(0.17, 18, 14), new T.MeshBasicMaterial({ color: 0xffe3b6 }), x, 2.66, 1.6, world, false); const h = halo(0xffb36b, 2.6, 0.75); h.position.set(x, 2.66, 1.7); world.add(h);
    }

    // The pneumatic post: one brass pipe per museum along the slab, from the docent's desk up into the gallery.
    const x0 = -total / 2 + SIDE + 1.15;
    ROOMS.forEach((k, i) => {
      const y = H0 + 0.14 + i * 0.17, xe = xs[i] - W / 2 + 0.42 + i * 0.05, z = 0.13, r = 0.12, px = x0 - 0.78 + i * 0.2, back = -2.5;
      const pts = [[px, 1.0, back], [px, H0 - 0.35, back], [px, H0 - 0.16, back + 0.15], [px, H0 - 0.12, z - 0.15], [px, H0 - 0.05, z], [px, y - r, z], [px + r, y, z]];
      if (xe > px + 1) pts.push([xe - r, y, z]); else pts.length = 5;
      pts.push([xe, y + r, z], [xe, y1 + 0.35, z], [xe, y1 + 0.72, z - 0.12]);
      const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), false, "catmullrom", 0.12);
      mesh(new T.TubeGeometry(curve, 240, 0.058, 10), brass, 0, 0, 0, world, false);
      const bell = mesh(new T.CylinderGeometry(0.17, 0.07, 0.24, 20, 1, true), new T.MeshStandardMaterial({ color: TINT[k], metalness: 0.4, roughness: 0.4, side: T.DoubleSide, emissive: TINT[k], emissiveIntensity: 0.25 }), xe, y1 + 0.86, z - 0.16, world); bell.rotation.x = 0.35;
      tubes[k] = { curve, bell, len: curve.getLength() };
    });
    box(0.78, 1.0, 0.4, wood, x0 - 0.58, 0.5, -2.5, world); // the post cabinet the pipes start from
    box(1.9, 0.84, 0.6, wood, x0 + 0.2, 0.42, -1.2, world); box(2.06, 0.06, 0.74, brass, x0 + 0.2, 0.87, -1.2, world);
    mesh(new T.PlaneGeometry(1.7, 0.53), new T.MeshBasicMaterial({ map: deskSign, transparent: true, toneMapped: false }), x0 + 0.2, 0.44, -0.89, world, false);
    box(0.34, 0.05, 0.26, new T.MeshStandardMaterial({ color: 0xfbf4e6 }), x0 + 0.72, 0.925, -1.18, world, false);
    teller = figure(0xe8a08a, 1.86, blob); teller.position.set(x0 + 0.3, 0, -1.85); world.add(teller); teller.userData.pose(0, 0);
    desk.set(x0 + 0.3, 2.25, -1.85);

    // Benches in the hall, a rope at each gallery's edge.
    for (const k of [-0.16, 0.2]) { box(1.9, 0.12, 0.5, new T.MeshStandardMaterial({ color: 0x7b3a31, roughness: 0.7 }), k * total, 0.46, -1.7, world); for (const s of [-0.75, 0.75]) box(0.08, 0.42, 0.4, wood, k * total + s, 0.21, -1.7, world); }
    people = [];
    const coats = [0x4f7f8c, 0xd99a3c, 0xb5524a, 0x6f8f5a, 0x8b6bb0, 0xe0c06a, 0x4b6ea8];
    for (let i = 0; i < (wide ? 7 : 4); i++) {
      const p = figure(coats[i], i ? 1.12 + (i * 37 % 20) / 100 : 1.7, blob);
      p.visible = false; world.add(p);
      people.push({ g: p, home: -total / 2 - 1.5 - i * 0.75, x: 0, z: 0.55, deep: -0.75 - (i * 53 % 10) / 14, door: x0 + 1.5, edge: -total / 2 - 0.95, goal: 0, phase: i, speed: 1.9 + (i % 3) * 0.12, walking: 0, face: Math.PI });
    }
    // One keeper per museum: walks to the post when a question arrives, back when it is answered.
    keepers = {};
    ROOMS.forEach((k, i) => {
      const g = figure(TINT[k], 1.74, blob), rest = xs[i] + W / 2 - (k === "met" ? (wide ? 1.55 : 0.95) : 0.75);
      world.add(g);
      const p = { g, y: y1, x: rest, rest, post: xs[i] - W / 2 + (k === "met" && wide ? 1.35 : 1.0), z: -1.15, deep: -1.15, door: Infinity, edge: -Infinity, goal: rest, phase: i * 2, speed: 2.6, walking: 0, face: 0, look: 0 };
      keepers[k] = p; people.push(p); stand(p); g.userData.pose(0, 0);
    });
    // Empty frames say what the hall is for.
    const ghost = new T.Group(), free = hangLeft(); rooms.hall.pic.parent.add(ghost); ghost.position.copy(rooms.hall.pic.position); rooms.hall.ghost = ghost;
    for (const s of hangRows([0.8, 1.35, 0.75, 1.25, 0.8, 1.45], rooms.hall.w - free - 0.8, 2.5, 1)) {
      const x = free / 2 + s.x, y = -0.3, t = 0.05;
      mesh(new T.PlaneGeometry(s.w, s.h), new T.MeshBasicMaterial({ color: 0x1a0805, transparent: true, opacity: 0.32 }), x, y, 0, ghost, false);
      for (const e of [-1, 1]) { box(s.w + t, t, 0.05, frameMat, x, y + e * s.h / 2, 0.02, ghost, false); box(t, s.h + t, 0.05, frameMat, x + e * s.w / 2, y, 0.02, ghost, false); }
    }
    const say = Math.min(8.6, rooms.hall.w - free - 1); mesh(new T.PlaneGeometry(say, say / 12), new T.MeshBasicMaterial({ map: wallText, transparent: true, toneMapped: false }), free / 2, 1.08, 0.02, ghost, false);
    ghost.visible = !rooms.hall.works.length;
    const mid = (y1 + H + 1.9 - 0.6) / 2;
    world.userData = { total, mid, tall: y1 + H + 2.5 };
    moon.target.position.set(0, 4, -2);
    const c = moon.shadow.camera; c.left = -total / 2 - 7; c.right = total / 2 + 7; c.top = 13; c.bottom = -11; c.near = 1; c.far = 60; c.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
    dirty = true;
  }

  const hangLeft = () => W > 6 ? 5.2 : 1.3; // room for the docent and what they say
  const frameMat = new T.MeshStandardMaterial({ color: 0xcfa054, metalness: 0.6, roughness: 0.4, emissive: 0x3c2408, emissiveIntensity: 0.5 });
  const letters = (w, h, text, font, color) => canvas(w, h, (g) => { g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font; g.fillText(text, w / 2, h / 2); });
  const deskSign = letters(512, 160, "Docent", "600 104px Georgia, serif", "#f3cf8c"), wallText = letters(1536, 128, "Your lesson will hang here", "600 92px Georgia, serif", "#f6dfc2");
  const loanCard = canvas(320, 128, (g, w, h) => { g.fillStyle = "#fbf4e6"; g.fillRect(0, 0, w, h); g.fillStyle = "#1d1916"; g.textAlign = "center"; g.font = "600 46px Georgia, serif"; g.fillText("On loan", w / 2, 58); g.font = "27px Georgia, serif"; g.fillStyle = "#6a5a4b"; g.fillText("to your lesson", w / 2, 98); });

  function picture(tex, w, h) {
    const g = new T.Group(), face = new T.MeshBasicMaterial({ map: tex, toneMapped: false });
    if (!tex) face.color.set(0xb9a88f);
    const b = 0.055; mesh(new T.BoxGeometry(w + b * 2, h + b * 2, 0.07), frameMat, 0, 0, 0, g, false);
    mesh(new T.PlaneGeometry(w, h), face, 0, 0, 0.041, g, false);
    g.userData = { face, w, h };
    return g;
  }

  /** Hang works in a room, one after another. Old ones leave first. */
  async function hang(key, records, { now = false } = {}) {
    const r = rooms[key], token = ++r.token, list = records.slice(0, MAX_GALLERY);
    if (list.map((x) => x.id).join() === r.works.map((w) => w.id).join()) return;
    const tex = await Promise.all(list.map((x) => texture(x.image)));
    if (token !== rooms[key].token || !alive) return;
    r.pic.clear();
    const wide = W > 6, spots = hangRows(tex.map((t) => t ? t.image.width / t.image.height : 0.8), r.w - (key === "met" ? (wide ? 3.5 : 2) : wide ? 2.1 : 1.4), 2.5, list.length > (wide ? 4 : 3) ? 2 : 1);
    r.works = list.map((rec, i) => {
      const s = spots[i], g = picture(tex[i], s.w, s.h); g.position.set(s.x, s.y, 0); r.pic.add(g);
      if (!now && !still) { g.scale.setScalar(0.001); run(0.38, i * 0.05, (k) => g.scale.setScalar(Math.max(0.001, ease(k)))); }
      return { id: rec.id, g, s, tex: tex[i], aspect: s.w / s.h };
    });
    loans();
  }

  /** A timed change. Resolves when it is over; with reduced motion it happens at once. */
  function run(time, delay, step) {
    return new Promise((done) => {
      if (still) { step(1); dirty = true; done(); return; }
      jobs.add({ t: -delay, time, step, done });
    });
  }

  const loanMat = new T.MeshBasicMaterial({ map: loanCard, toneMapped: false });
  /** A work that hangs in the lesson hall is not in its gallery: a card keeps its place. */
  function loans() {
    const out = new Set(rooms.hall.works.map((w) => w.id));
    for (const k of ROOMS) for (const w of rooms[k].works) {
      const gone = out.has(w.id);
      w.g.visible = !gone;
      if (gone && !w.card) { const cw = Math.min(0.95, w.s.w); w.card = mesh(new T.PlaneGeometry(cw, cw * 0.4), loanMat, w.s.x, w.s.y, 0.01, rooms[k].pic, false); }
      if (!gone && w.card) { w.card.removeFromParent(); w.card = null; }
    }
    dirty = true;
  }

  /** The chosen works leave their galleries and hang in the lesson hall. What already hangs there only makes room. */
  async function lend(records, { now = false } = {}) {
    const hall = rooms.hall, token = ++hall.token;
    const tex = await Promise.all(records.map((x) => texture(x.image)));
    if (token !== hall.token || !alive) return;
    hall.ghost.visible = !records.length;
    const left = hangLeft(), spots = hangRows(tex.map((t) => t ? t.image.width / t.image.height : 0.8), hall.w - left - 0.8, 3, 1);
    const origin = new T.Vector3(hall.x, hall.y + hall.pic.position.y, hall.pic.position.z), old = new Map(hall.works.map((w) => [w.id, w]));
    const place0 = (rec) => { const r = rooms[rec.node], own = r.works.find((w) => w.id === rec.id); return { p: new T.Vector3(r.x + r.pic.position.x + (own?.s.x ?? 0), r.y + 2.34 + (own?.s.y ?? 0), -D + 0.1).sub(origin), h: own?.s.h ?? 0.9 }; };
    for (const w of hall.works) if (!records.some((r) => r.id === w.id)) { // back to its own museum
      const to = place0(w.rec), p = w.g.position.clone(), k0 = w.g.scale.x;
      run(now ? 0 : 0.7, 0, (k) => { const e = ease(k); w.g.position.lerpVectors(p, to.p, e); w.g.position.z += Math.sin(e * Math.PI) * 5; w.g.scale.setScalar(k0 + (to.h / w.s.h - k0) * e); if (k >= 1) w.g.removeFromParent(); });
    }
    let fresh = 0;
    const flights = [];
    hall.works = records.map((rec, i) => {
      const s = spots[i], end = new T.Vector3(left / 2 + s.x, 0.05 + s.y, 0.01), had = old.get(rec.id);
      const w = had || { id: rec.id, rec, s, g: picture(tex[i], s.w, s.h) };
      const size = s.h / w.s.h;
      if (had) {
        const p = w.g.position.clone(), k0 = w.g.scale.x;
        run(now ? 0 : 0.7, 0, (k) => { const e = ease(k); w.g.position.lerpVectors(p, end, e); w.g.scale.setScalar(k0 + (size - k0) * e); });
        return w;
      }
      const from = place0(rec), k0 = from.h / s.h;
      hall.pic.add(w.g); w.g.position.copy(from.p); w.g.scale.setScalar(k0);
      const path = new T.CatmullRomCurve3([from.p, from.p.clone().setZ(D + 0.7), new T.Vector3((from.p.x + end.x) / 2, (from.p.y + end.y) / 2, D + 1.7), end.clone().setZ(D * 0.7), end], false, "catmullrom", 0.5);
      if (now) { w.g.position.copy(end); w.g.scale.setScalar(1); } else flights.push(run(1.25, fresh++ * 0.16, (k) => { const e = ease(k); path.getPoint(e, w.g.position); w.g.scale.setScalar(k0 + (1 - k0) * e); w.g.rotation.z = Math.sin(e * Math.PI) * (i % 2 ? 0.07 : -0.07); }));
      return w;
    });
    loans();
    await Promise.all(flights);
    if (token === hall.token && records.length) gather(records.length, spots, left, now);
  }

  const stand = (p) => p.g.position.set(p.x, (p.y || 0) - 0.3 * (1 - ease((p.x - p.edge) / 0.3)), p.z); // the street is one step lower
  /** The class comes in and stands in front of the works. */
  function gather(n, spots, left, now) {
    const kids = people.filter((p) => p.look === undefined);
    kids.forEach((p, i) => {
      const s = spots[Math.min(n - 1, Math.floor(i / kids.length * n))];
      p.goal = Math.min(rooms.hall.w / 2 - 0.5, left / 2 + s.x + ((i * 29) % 10 - 5) / 12);
      if (!p.g.visible) { p.x = still || now ? p.goal : p.home; p.z = still || now ? p.deep : 0.55; p.g.visible = true; stand(p); p.face = p.g.rotation.y = still || now ? Math.PI : Math.PI / 2; }
    });
    renderer.shadowMap.needsUpdate = true; dirty = true;
  }

  /** One question in the post. The capsule carries the search word up; the answer comes back the same way. */
  function post(key, back = false) {
    const t = tubes[key];
    if (still || !t) return Promise.resolve();
    const c = new T.Mesh(new T.SphereGeometry(0.115, 16, 12), new T.MeshBasicMaterial({ color: back ? 0xfff1d6 : TINT[key], toneMapped: false })), h = halo(TINT[key], 1.15);
    c.add(h); world.add(c);
    return run(0.36 + t.len / 34, 0, (k) => { t.curve.getPointAt(back ? 1 - ease(k) : ease(k), c.position); c.position.z += 0.07; if (k >= 1) c.removeFromParent(); });
  }

  const setLight = (key, level) => { rooms[key].want = level; dirty = true; };
  /** The keeper stands at the post while a question is out. */
  function keeper(key, busy) {
    const p = keepers[key]; p.goal = busy ? p.post : p.rest; p.look = busy ? -0.5 : 0;
    if (still) { p.x = p.goal; p.g.rotation.y = p.face = p.look; stand(p); renderer.shadowMap.needsUpdate = true; }
    dirty = true;
  }

  // ---- the visitor: labels, hover, click ----
  const labels = {}, bubble = host.querySelector(".say");
  for (const k of ["aic", "cma", "met", "hall"]) {
    const el = host.querySelector(`[data-room="${k}"]`);
    if (!el) continue;
    labels[k] = el;
    el.addEventListener("click", () => step(k));
    for (const [type, v] of [["pointerenter", 1], ["pointerleave", 0], ["focus", 1], ["blur", 0]]) el.addEventListener(type, () => { rooms[k].hover = v; dirty = true; });
  }
  /** Walk up to a room, then open it. */
  async function step(key) {
    if (dolly) return;
    dolly = { key, k: 0 };
    await run(0.75, 0, (k) => { dolly.k = ease(k); });
    try { await enter(key); } finally { await run(0.6, 0, (k) => { dolly.k = 1 - ease(k); }); dolly = null; dirty = true; }
  }
  const ray = new T.Raycaster(), spot = new T.Vector2();
  const under = (e) => { const b = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(spot.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera); return ray.intersectObjects(Object.values(rooms).map((r) => r.hit), false)[0]?.object.userData.room; };
  const over = (k) => { for (const [n, r] of Object.entries(rooms)) r.hover = n === k ? 1 : 0; renderer.domElement.style.cursor = k ? "pointer" : ""; dirty = true; };
  renderer.domElement.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const b = host.getBoundingClientRect(); aim.tx = (e.clientX - b.left) / b.width * 2 - 1; aim.ty = (e.clientY - b.top) / b.height * 2 - 1; over(under(e)); });
  renderer.domElement.addEventListener("pointerleave", () => { aim.tx = aim.ty = 0; over(null); });
  renderer.domElement.addEventListener("click", (e) => { const k = under(e); if (k) step(k); });

  let dist = 40;
  function size() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const wide = w > 760;
    if (!world || wide !== W > 6) {
      const old = Object.fromEntries(Object.entries(rooms).map(([k, r]) => [k, r.records]));
      build(wide);
      for (const k of ROOMS) if (old[k]) { rooms[k].records = old[k]; hang(k, old[k], { now: true }); }
    }
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const { total, tall } = world.userData, tan = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
    dist = Math.max((tall + 0.5) / 2 / tan, (total + (wide ? 2.4 : 0.5)) / 2 / (tan * camera.aspect)) + 1;
    camera.updateProjectionMatrix(); dirty = true;
  }
  const watch = new ResizeObserver(size); watch.observe(host);
  const sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting; dirty = true; }); sight.observe(host);

  const at = new T.Vector3(), look = new T.Vector3(), p3 = new T.Vector3();
  function place() {
    const { mid } = world.userData;
    at.set(aim.x * 2.6, mid + 2.1 - aim.y * 0.9, dist); look.set(0, mid, -1.4);
    if (dolly) {
      const r = rooms[dolly.key], tan = Math.tan(T.MathUtils.degToRad(camera.fov / 2)), near = Math.max(r.h / 2 / tan, r.w / 2 / (tan * camera.aspect)) * 0.62;
      at.lerp(p3.set(r.x, r.y + r.h / 2, near), dolly.k); look.lerp(p3.set(r.x, r.y + r.h / 2, -D), dolly.k);
    }
    camera.position.copy(at); camera.lookAt(look); camera.updateMatrixWorld();
    const w = host.clientWidth, h = host.clientHeight;
    p3.copy(desk).project(camera); bubble.style.transform = `translate(-34px, -100%) translate(${((p3.x + 1) / 2 * w).toFixed(1)}px, ${((1 - p3.y) / 2 * h).toFixed(1)}px)`; bubble.style.opacity = dolly ? String(1 - dolly.k) : "";
    for (const [k, el] of Object.entries(labels)) {
      const r = rooms[k]; p3.set(r.x, r.y + (k === "hall" ? 0 : r.h - 0.02), 0.1).project(camera);
      el.style.transform = `translate(-50%, ${k === "hall" ? "0" : "-50%"}) translate(${((p3.x + 1) / 2 * w).toFixed(1)}px, ${((1 - p3.y) / 2 * h).toFixed(1)}px)`;
      el.style.opacity = dolly ? String(1 - dolly.k) : "";
    }
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (!seen || !world) { last = now; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
    for (const j of [...jobs]) { j.t += dt; if (j.t < 0) continue; j.step(Math.min(1, j.t / j.time)); dirty = true; if (j.t >= j.time) { jobs.delete(j); j.done(); } }
    if (!still) for (const k of ["x", "y"]) { const d = aim[`t${k}`] - aim[k]; if (Math.abs(d) > 0.002) { aim[k] += d * (1 - Math.exp(-dt * 3.5)); dirty = true; } }
    for (const r of Object.values(rooms)) {
      const want = r.want + r.hover * 0.22, d = want - r.level;
      if (Math.abs(d) > 0.004) { r.level += d * (1 - Math.exp(-dt * 5)); dirty = true; }
      r.lamps.forEach((l) => { l.intensity = r.level * (r.key === "hall" ? 22 : 30); l.userData.halo.material.opacity = 0.12 + r.level * 0.5; });
      const face = Math.min(1, 0.26 + r.level * 0.82);
      r.works.forEach((w) => w.g.userData.face.color.setScalar(face));
      if (r.glass) r.glass.emissiveIntensity = 0.06 + r.level * 0.85;
    }
    let moved = false;
    for (const p of people) {
      if (!p.g.visible) continue;
      const d = p.goal - p.x, go = Math.abs(d) > 0.03;
      p.walking += ((go ? 1 : 0) - p.walking) * (1 - Math.exp(-dt * 8));
      if (go) { const v = p.speed * Math.min(1, Math.abs(d) / 0.7 + 0.15); p.x += Math.sign(d) * Math.min(Math.abs(d), v * dt); if (p.x > p.door) p.z += (p.deep - p.z) * (1 - Math.exp(-dt * 1.6)); p.phase += v * dt * 4.6; }
      const face = go ? Math.sign(d) * Math.PI / 2 : p.look ?? Math.PI;
      p.face += (face - p.face) * (1 - Math.exp(-dt * 6));
      if (go || p.walking > 0.01 || Math.abs(face - p.face) > 0.01) { stand(p); p.g.rotation.y = p.face; p.g.userData.pose(p.phase, p.walking); moved = dirty = true; }
    }
    if (moved) renderer.shadowMap.needsUpdate = true;
    if (!dirty) return;
    dirty = false; place(); renderer.render(scene, camera);
  }
  size();
  raf = requestAnimationFrame(tick);

  return {
    hang: (key, records, o) => { rooms[key].records = records; return hang(key, records, o); },
    lend, post, setLight, keeper, step,
    dispose() { alive = false; cancelAnimationFrame(raf); watch.disconnect(); sight.disconnect(); renderer.dispose(); renderer.domElement.remove(); },
  };
}
