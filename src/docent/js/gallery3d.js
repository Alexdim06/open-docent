// "Walk it in 3D": the visitor's own wall as a hall they can walk through. Loaded on demand (three.js is
// only fetched on the first click). Flat works whose record has usable dimensions hang at real size;
// everything else is a photograph in a fixed frame and says so. The hall itself is invented.
import * as T from "three";
import { realSize } from "./size.js";

const HALL = { half: 3.6, height: 5.2, eye: 1.55, step: 3.3, lead: 5.5, tail: 5 };
const WALL = 0x84473f, TRIM = 0xe6d8c2, TINT = { aic: 0xf08a97, cma: 0x7fbbe0, met: 0xc3a5e6 };
const MUSEUM = { aic: "Art Institute of Chicago", cma: "Cleveland Museum of Art", met: "The Metropolitan Museum of Art" };
const PAPER = new Set(["print", "drawing", "photograph"]);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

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

/** A soft pool of light: elliptical, warm, additive. */
const pool = () => canvasTexture(256, 256, (g, S) => {
  const r = g.createRadialGradient(S / 2, S * 0.34, 0, S / 2, S * 0.5, S * 0.49);
  r.addColorStop(0, "rgba(255,214,170,.95)"); r.addColorStop(0.45, "rgba(255,196,150,.34)"); r.addColorStop(1, "rgba(255,170,110,0)");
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

function buildHall(scene, records, title, textures, renderer) {
  const n = records.length, len = HALL.lead + Math.max(n - 1, 1) * HALL.step + HALL.tail, { half, height } = HALL;
  const add = (geo, mat, x, y, z, parent = scene) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent) => add(new T.BoxGeometry(w, h, d), mat, x, y, z, parent);
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.42;
  scene.fog = new T.Fog(0x1c110e, 12, len + 22);
  scene.background = new T.Color(0x1c110e);
  scene.add(new T.HemisphereLight(0xfff0de, 0x6b4a38, 1.7));

  const wall = new T.MeshStandardMaterial({ color: WALL, roughness: 0.92 });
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

  // Ceiling with a coved glass skylight.
  const ceil = new T.MeshBasicMaterial({ color: 0x8c735e });
  for (const s of [-1, 1]) { const c = add(new T.PlaneGeometry(half - 1.3, len), ceil, s * (half + 1.3) / 2, height, mid); c.rotation.x = Math.PI / 2; }
  const sky = add(new T.PlaneGeometry(2.6, len), new T.MeshBasicMaterial({ color: 0xfff0dc, fog: false }), 0, height + 0.45, mid, twin);
  sky.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) box(0.08, 0.5, len, trim, s * 1.3, height + 0.2, mid, twin);
  box(2.6, 0.55, 0.06, trim, 0, height + 0.2, back, twin);
  for (let z = 1; z > back; z -= 1.1) box(2.6, 0.06, 0.06, trim, 0, height + 0.36, z, twin);
  for (const x of [-0.43, 0.43]) box(0.04, 0.05, len, trim, x, height + 0.36, mid, twin);

  const wood = parquet();
  wood.wrapS = wood.wrapT = T.RepeatWrapping;
  wood.repeat.set(half * 2 / 2.4, len / 2.4);
  wood.rotation = Math.PI / 4;
  const floor = add(new T.PlaneGeometry(half * 2, len), new T.MeshStandardMaterial({ map: wood, roughness: 0.55, transparent: true, opacity: 0.86 }), 0, 0, mid);
  floor.rotation.x = -Math.PI / 2;

  const gold = new T.MeshStandardMaterial({ color: 0xd9b877, metalness: 0.9, roughness: 0.4, envMapIntensity: 2.4 });
  const dark = new T.MeshStandardMaterial({ color: 0x2a1b14, roughness: 0.45 });
  const paper = new T.MeshBasicMaterial({ color: 0xe9e0d0, toneMapped: false });
  const glow = new T.MeshBasicMaterial({ map: pool(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false });

  const shadow = new T.MeshBasicMaterial({ map: shade(), transparent: true, depthWrite: false });
  const stops = records.map((r, i) => {
    const s = i % 2 ? 1 : -1, z = 2 - HALL.lead - i * HALL.step;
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
    const spot = add(new T.PlaneGeometry(Math.max(w + 2 * mat, 0.9) * 2.5, Math.max(h + 2 * mat, 1) * 2.3), glow, 0, 0.1, 0.004, g);
    spot.renderOrder = 1;
    if (mat) add(new T.PlaneGeometry(w + 2 * mat, h + 2 * mat), paper, 0, 0, 0.02, g);
    add(new T.PlaneGeometry(w, h), tex ? new T.MeshBasicMaterial({ map: tex, fog: false, toneMapped: false }) : dark, 0, 0, 0.026, g);
    g.add(frame(w + 2 * mat, h + 2 * mat, bar, depth, isPaper ? dark : gold));
    // Shadow under the frame, then the wall label beside it.
    const edge = w / 2 + mat + bar;
    add(new T.PlaneGeometry(edge * 2 - 0.02, 0.16), shadow, 0, -(h / 2 + mat + bar + 0.08), 0.006, g).renderOrder = 2;
    add(new T.PlaneGeometry(0.34, 0.17), new T.MeshBasicMaterial({ map: label(r), toneMapped: false }), edge + 0.32, 1.32 - cy, 0.012, g);
    const lamp = add(new T.CylinderGeometry(0.035, 0.05, 0.16, 20), dark, 0, 3.95 - cy - 0.1, 0.42, g);
    lamp.rotation.x = 0.5;
    const arm = add(new T.CylinderGeometry(0.008, 0.008, 0.42, 8), dark, 0, 3.95 - cy, 0.21, g);
    arm.rotation.x = Math.PI / 2;
    if (i + 1 < n) { // Pilaster on this wall between this work and the next one on the same side.
      box(0.1, 3.9, 0.42, trim, s * (half - 0.05), 1.95, z - HALL.step, twin);
      box(0.15, 0.14, 0.52, trim, s * (half - 0.075), 3.85, z - HALL.step, twin);
    }
    return { r, real, s, z, cy, w: w + 2 * (mat + bar), h: h + 2 * (mat + bar) };
  });

  // Bench on the axis and, at the end, three turned vessels in the museum tints under the title.
  const seat = new T.MeshStandardMaterial({ color: 0x7a3b34, roughness: 0.6 });
  if (n > 2) {
    const z = 2 - HALL.lead - HALL.step * 1.5;
    box(0.62, 0.14, 1.7, seat, 0, 0.42, z, twin);
    for (const dz of [-0.72, 0.72]) for (const dx of [-0.24, 0.24]) box(0.05, 0.36, 0.05, dark, dx, 0.18, z + dz, twin);
  }
  ["aic", "cma", "met"].forEach((k, i) => {
    const x = (i - 1) * 1.45, tall = i === 1 ? 0.95 : 0.72;
    box(0.56, tall, 0.56, trim, x, tall / 2, back + 1.3, twin);
    const v = vase(TINT[k], i === 1 ? 0.95 : 0.78);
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

  const mirror = twin.clone();
  mirror.scale.y = -1;
  scene.add(mirror);
  return { stops, back };
}

const loadTexture = (url) => new Promise((ok) => new T.TextureLoader().load(url, (t) => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; ok(t); }, undefined, () => ok(null)));

/** Open the walk-through. `records` are the works on the wall, in route order. */
export async function openGallery({ records, title }) {
  const dialog = document.createElement("dialog");
  dialog.className = "walk3d";
  dialog.setAttribute("aria-label", `${title}, 3D walk-through`);
  dialog.innerHTML = `<canvas aria-hidden="true"></canvas>
    <p class="w3-load" role="status">Hanging the works…</p>
    <button type="button" class="w3-close">Leave the gallery</button>
    <div class="w3-bar"><button type="button" class="w3-prev" aria-label="Previous work">←</button>
      <div class="w3-cap" aria-live="polite"></div>
      <button type="button" class="w3-next" aria-label="Next work">→</button></div>`;
  document.body.append(dialog);
  dialog.showModal();
  const $ = (s) => dialog.querySelector(s), canvas = $("canvas");
  let renderer, raf = 0, observer;
  const scene = new T.Scene();
  dialog.addEventListener("close", () => {
    cancelAnimationFrame(raf);
    observer?.disconnect();
    scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) { m?.map?.dispose(); m?.dispose(); } });
    scene.environment?.dispose();
    renderer?.dispose();
    dialog.remove();
  });
  $(".w3-close").addEventListener("click", () => dialog.close());
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true }); } catch {
    $(".w3-load").textContent = "This browser cannot show 3D. The wall and the handout have the same works.";
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const textures = await Promise.all(records.map((r) => loadTexture(r.image)));
  if (!dialog.isConnected) return;
  const { stops } = buildHall(scene, records, title, textures, renderer);
  $(".w3-load").remove();

  const camera = new T.PerspectiveCamera(50, 1, 0.05, 80);
  let at = -1, from = null, to = null, t0 = 0, yaw = 0, pitch = 0, drag = null, still = false;
  const pos = new T.Vector3(), look = new T.Vector3();
  const view = (i) => {
    if (i < 0) return { p: new T.Vector3(0, HALL.eye + 0.1, camera.aspect < 0.8 ? 1.9 : 1.4), l: new T.Vector3(0, 1.95, -8) };
    const s = stops[i], tan = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
    const d = Math.min(Math.max(s.h * 0.5 / tan * 1.6, s.w * 0.5 / (tan * camera.aspect) * 1.25, 0.9), HALL.half * 2 - 0.5);
    const y = Math.max(s.cy, 0.9), drop = d * tan * 0.16; // leave room for the caption
    return { p: new T.Vector3(s.s * (HALL.half - d), y, s.z), l: new T.Vector3(s.s * HALL.half, y - drop, s.z) };
  };
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const go = (i) => {
    at = Math.max(-1, Math.min(stops.length - 1, i));
    from = { p: pos.clone(), l: look.clone() }; to = view(at); t0 = performance.now(); yaw = pitch = 0; still = false;
    $(".w3-prev").disabled = at < 0;
    $(".w3-next").disabled = at === stops.length - 1;
    const s = stops[at];
    $(".w3-cap").innerHTML = s
      ? `<strong>${esc(s.r.title)}</strong><span>${esc([s.r.artist !== "Unknown" ? s.r.artist : "", s.r.date].filter(Boolean).join(", "))}</span><span>${s.real ? `Shown at real size, ${esc(s.real.text)}` : "Photograph, not to scale"} · <a href="${esc(s.r.source_url)}" target="_blank" rel="noopener">${esc(MUSEUM[s.r.node])}</a></span>`
      : `<strong>${esc(title)}</strong><span>${stops.length} works. Use the arrows to walk, drag to look around.</span>`;
  };
  const size = () => {
    const w = dialog.clientWidth, h = dialog.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 62 : 50;
    camera.updateProjectionMatrix();
    to = view(at); from = to; still = false;
  };
  observer = new ResizeObserver(size);
  observer.observe(dialog);
  size();
  pos.copy(to.p); look.copy(to.l);
  go(-1);
  $(".w3-prev").addEventListener("click", () => go(at - 1));
  $(".w3-next").addEventListener("click", () => go(at + 1));
  dialog.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (d) { e.preventDefault(); go(at + d); }
  });
  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    still = false;
    yaw = drag.yaw + (e.clientX - drag.x) * 0.003;
    pitch = Math.max(-0.7, Math.min(0.7, drag.pitch + (e.clientY - drag.y) * 0.003));
  });
  for (const ev of ["pointerup", "pointercancel"]) canvas.addEventListener(ev, () => { drag = null; });
  $(".w3-next").focus();

  const dir = new T.Vector3(), up = new T.Vector3(0, 1, 0), right = new T.Vector3();
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    if (still) return; // nothing moved: no GPU work
    const k = reduced() ? 1 : ease(Math.min(1, Math.max(0, (now - t0) / 1700)));
    pos.lerpVectors(from.p, to.p, k); look.lerpVectors(from.l, to.l, k);
    dir.subVectors(look, pos).applyAxisAngle(up, yaw);
    right.crossVectors(dir, up).normalize();
    dir.applyAxisAngle(right, pitch);
    camera.position.copy(pos);
    camera.lookAt(dir.add(pos));
    renderer.render(scene, camera);
    still = k === 1;
  };
  raf = requestAnimationFrame(tick);
}
