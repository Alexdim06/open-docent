// The people in the building and in the galleries: small tailored figures with jointed arms and legs.
// Nobody here is a real person. What the three keepers wear follows photographs of each museum's own guards.
import * as T from "three";

const V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
/** What each one wears. `kid` figures carry a school bag. */
export const LOOKS = {
  aic: { coat: "#3d5a80", shirt: "#d5e4f3", trousers: 0x1f2126, skin: "#a9714c", hair: 0x201512, style: "bun", lanyard: "#b3202c", radio: true },
  cma: { coat: "#2c4584", shirt: "#fbf8f2", trousers: 0x263c74, skin: "#f0c8a8", hair: 0x7a3b22, style: "bob", scarf: 0x7a3f9d, pin: "#e9bd5b" },
  met: { coat: "#262a3d", shirt: "#ffffff", trousers: 0x232637, skin: "#e3b48f", hair: 0x9b9690, style: "short", beard: true, tie: "#8c1f38", badge: "#d9dde4", card: true },
  docent: { coat: "#e08a72", shirt: "#fff8ee", trousers: 0x3b3340, skin: "#f3cfb0", hair: 0x3a2620, style: "bun", glasses: true, open: true },
  teacher: { coat: "#2f7d84", shirt: "#f5ead6", trousers: 0x4a4038, skin: "#c98f68", hair: 0x2b1c17, style: "short", tie: "#d99a3c" },
};
const KIDS = [["#d99a3c", "#e3b48f", 0x4a2c1c, "bob"], ["#b5524a", "#8a5a3c", 0x1a1210, "curly"], ["#6f8f5a", "#f3cfb0", 0xb9843f, "short"], ["#8b6bb0", "#e9bd98", 0x241815, "bun"], ["#e0c06a", "#c98f68", 0x2b1c17, "short"], ["#4b6ea8", "#f5d5bb", 0x9a4a24, "bob"]];
export const kid = (i) => { const [coat, skin, hair, style] = KIDS[i % KIDS.length]; return { coat, skin, hair, style, kid: true, trousers: [0x36507a, 0x4a4038, 0x2b2f3a][i % 3], bag: [0x2f7d84, 0xe0a53c, 0xc4574b][i % 3] }; };

const canvas = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

// The torso is one turned surface; its clothes are painted on it, with the middle of the chest at u = 0.5.
const SIDE = [[0.17, 0.76], [0.176, 0.82], [0.163, 0.95], [0.156, 1.05], [0.172, 1.2], [0.184, 1.3], [0.166, 1.375], [0.108, 1.432], [0.056, 1.475]];
const PROFILE = new T.SplineCurve(SIDE.map(([x, y]) => new T.Vector2(x, y))).getSpacedPoints(48);
const torsoGeo = new T.LatheGeometry(PROFILE, 40, -Math.PI, Math.PI * 2);
const heightAt = (y) => { let i = PROFILE.findIndex((p) => p.y >= y); if (i < 0) i = PROFILE.length - 1; if (!i) return 0; const a = PROFILE[i - 1], b = PROFILE[i]; return (i - 1 + (y - a.y) / (b.y - a.y || 1)) / (PROFILE.length - 1); };

function clothes(o) {
  return canvas(1024, 768, (g, W, H) => {
    const X = (m) => W * (0.5 + m / 1.05), Y = (y) => H * (1 - heightAt(y));
    const area = (color, pts) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.closePath(); g.fill(); };
    const line = (color, w, pts) => { g.strokeStyle = color; g.lineWidth = w; g.lineJoin = "round"; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke(); };
    g.fillStyle = o.coat; g.fillRect(0, 0, W, H);
    for (const s of [0.25, 0.75]) { const d = g.createLinearGradient(W * (s - 0.1), 0, W * (s + 0.1), 0); d.addColorStop(0, "rgba(0,0,0,0)"); d.addColorStop(0.5, "rgba(0,0,0,.22)"); d.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = d; g.fillRect(0, 0, W, H); }
    if (o.kid) { // a hoodie: pocket, cords, hem
      area("rgba(0,0,0,.14)", [[-0.1, 0.98], [0.1, 0.98], [0.13, 0.85], [-0.13, 0.85]]);
      for (const s of [-1, 1]) line("#fff6e8", 5, [[s * 0.03, 1.42], [s * 0.035, 1.27]]);
      g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, Y(0.79), W, H);
      return;
    }
    const low = o.open ? 0.8 : 1.1, wide = o.open ? 0.05 : 0;
    area(o.shirt, [[-0.1, 1.475], [0.1, 1.475], [0.088, 1.4], [wide, low], [-wide, low], [-0.088, 1.4]]);
    if (o.tie) {
      area(o.tie, [[-0.017, 1.43], [0.017, 1.43], [0.011, 1.395], [0.027, 1.16], [0, 1.1], [-0.027, 1.16], [-0.011, 1.395]]);
      for (let y = 1.37; y > 1.15; y -= 0.045) line("rgba(255,255,255,.35)", 4, [[-0.017, y - 0.012], [0.017, y + 0.012]]);
    }
    for (const s of [-1, 1]) {
      area("rgba(255,255,255,.95)", [[s * 0.004, 1.44], [s * 0.075, 1.475], [s * 0.06, 1.41]]); // collar
      area("rgba(255,255,255,.1)", [[s * 0.1, 1.46], [s * 0.115, 1.34], [s * 0.088, 1.325], [s * 0.1, 1.3], [s * (wide + 0.004), low], [s * 0.078, 1.4]]); // lapel
      line("rgba(0,0,0,.45)", 3, [[s * 0.1, 1.46], [s * 0.115, 1.34], [s * 0.088, 1.325], [s * 0.1, 1.3], [s * (wide + 0.004), low]]);
      line("rgba(0,0,0,.4)", 4, [[s * 0.075, 0.93], [s * 0.15, 0.935]]); // pocket
    }
    line("rgba(0,0,0,.45)", 4, [[wide, low], [wide, 0.76]]);
    if (o.open) line("rgba(0,0,0,.45)", 4, [[-wide, low], [-wide, 0.76]]);
    else for (const y of [1.06, 0.97]) { g.fillStyle = "rgba(0,0,0,.6)"; g.beginPath(); g.arc(X(-0.012), Y(y), 7, 0, 7); g.fill(); }
    const dot = (color, x, y, r) => { g.fillStyle = color; g.beginPath(); g.arc(X(x), Y(y), r, 0, 7); g.fill(); };
    if (o.pin) { dot("#7a5716", 0.092, 1.27, 11); dot(o.pin, 0.09, 1.272, 9); }
    if (o.badge) { dot("rgba(0,0,0,.4)", 0.092, 1.268, 18); dot(o.badge, 0.09, 1.27, 16); dot("#7d8798", 0.09, 1.27, 8); }
    const card = (x, y) => { g.fillStyle = "#fdfbf5"; g.fillRect(X(x - 0.03), Y(y), X(0.06) - X(0), Y(y - 0.08) - Y(y)); g.fillStyle = o.lanyard || "#8c1f38"; g.fillRect(X(x - 0.03), Y(y), X(0.06) - X(0), 14); g.fillStyle = "#9aa1ab"; g.fillRect(X(x - 0.02), Y(y - 0.035), 20, 24); };
    if (o.lanyard) { for (const s of [-1, 1]) line(o.lanyard, 8, [[s * 0.07, 1.46], [s * 0.05, 1.3], [0, 1.14]]); card(0, 1.14); }
    if (o.card) card(0.1, 1.16);
  });
}

const face = (o) => canvas(1024, 512, (g, W, H) => { // u = 0.25 looks forward
  const cx = W / 4, cy = H / 2, dark = `#${new T.Color(o.style === "short" && o.beard ? 0x6b655f : o.hair).getHexString()}`;
  g.fillStyle = o.skin; g.fillRect(0, 0, W, H);
  if (o.beard) { g.fillStyle = dark; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(cx - 150, cy + 20); g.quadraticCurveTo(cx - 70, cy + 80, cx - 40, cy + 62); g.lineTo(cx + 40, cy + 62); g.quadraticCurveTo(cx + 70, cy + 80, cx + 150, cy + 20); g.lineTo(cx + 170, H); g.lineTo(cx - 170, H); g.fill(); g.globalAlpha = 1; }
  for (const s of [-1, 1]) {
    const c = g.createRadialGradient(cx + s * 88, cy + 48, 2, cx + s * 88, cy + 48, 40); c.addColorStop(0, "rgba(214,84,70,.3)"); c.addColorStop(1, "rgba(214,84,70,0)"); g.fillStyle = c; g.fillRect(cx + s * 88 - 40, cy + 8, 80, 80);
    g.fillStyle = "#fffaf4"; g.beginPath(); g.ellipse(cx + s * 56, cy + 2, 21, 15, 0, 0, 7); g.fill();
    g.fillStyle = "#2a1a16"; g.beginPath(); g.arc(cx + s * 55, cy + 2, 12.5, 0, 7); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(cx + s * 55 + 4, cy - 3, 4, 0, 7); g.fill();
    g.strokeStyle = "#2a1a16"; g.lineWidth = 5; g.beginPath(); g.ellipse(cx + s * 56, cy + 3, 22, 17, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    g.strokeStyle = dark; g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.moveTo(cx + s * 34, cy - 30); g.quadraticCurveTo(cx + s * 58, cy - 42, cx + s * 82, cy - 28); g.stroke();
  }
  g.strokeStyle = "#8e3b34"; g.lineWidth = 7; g.beginPath(); g.moveTo(cx - 27, cy + 80); g.quadraticCurveTo(cx, cy + 100, cx + 27, cy + 80); g.stroke();
});

const ball = new T.SphereGeometry(1, 24, 18), half = new T.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), tubes = {};
const tube = (r1, r2, len) => (tubes[[r1, r2, len]] ??= new T.CylinderGeometry(r1, r2, len, 14)); // r1 is the upper end
const ARM = [0.255, 0.245], LEG = [0.4, 0.4];

/** Where the middle joint goes, for two bones that must reach from a to b. `pole` is the side it bends to. b is pulled in when out of reach. */
export function bend(a, b, [l1, l2], pole) {
  const d = b.clone().sub(a), far = Math.min(d.length(), (l1 + l2) * 0.999);
  d.normalize(); b.copy(a).addScaledVector(d, far);
  const along = (l1 * l1 - l2 * l2 + far * far) / (2 * far), out = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return a.clone().addScaledVector(d, along).addScaledVector(out, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
}

/**
 * :param o: One of LOOKS, or kid(i).
 * :param tall: Height in metres.
 * :param blob: Material for the soft contact shadow.
 * :param glow: How much the cloth and skin light themselves, for scenes with little light.
 */
export function person(o, tall, blob, glow = 0) {
  const g = new T.Group();
  const lit = (color, map = null, k = 1) => new T.MeshStandardMaterial({ color: map ? 0xffffff : color, map, roughness: 0.82, emissive: map ? 0xffffff : color, emissiveMap: map, emissiveIntensity: glow * k });
  const add = (geo, mat, x, y, z, sx = 1, sy = sx, sz = sx, parent = g) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m; };
  const coat = lit(new T.Color(o.coat)), skin = lit(new T.Color(o.skin)), legs = lit(new T.Color(o.trousers)), hair = lit(new T.Color(o.hair)), shoe = new T.MeshStandardMaterial({ color: o.kid ? 0xe9e2d6 : 0x17120f, roughness: 0.4 }), cuff = lit(new T.Color(o.kid ? o.coat : o.shirt));
  const top = new T.Group(); g.add(top);
  add(torsoGeo, lit(0, clothes(o)), 0, 0, 0, 1, 1, 0.66, top);
  add(ball, legs, 0, 0.84, 0, 0.158, 0.11, 0.105, top);
  add(tube(0.047, 0.055, 0.12), skin, 0, 1.48, 0, 1, 1, 1, top);

  const head = new T.Group(); head.name = "head"; head.position.set(0, 1.5, 0); top.add(head);
  add(ball, lit(0, face(o)), 0, 0.115, 0.008, 0.112, 0.132, 0.118, head);
  add(ball, skin, 0, 0.1, 0.127, 0.014, 0.02, 0.016, head);
  for (const s of [-1, 1]) add(ball, skin, s * 0.112, 0.112, 0, 0.016, 0.028, 0.02, head);
  const crown = add(half, hair, 0, 0.128, -0.008, 0.124, 0.132, 0.13, head); crown.rotation.x = -0.32;
  if (o.style === "bun") add(ball, hair, 0, 0.215, -0.1, 0.055, 0.052, 0.052, head);
  if (o.style === "bob") { add(ball, hair, 0, 0.07, -0.05, 0.128, 0.135, 0.095, head); for (const s of [-1, 1]) add(ball, hair, s * 0.108, 0.06, 0.012, 0.028, 0.095, 0.05, head); }
  if (o.style === "curly") for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.035 + (i % 7) * 0.013; add(ball, hair, Math.cos(a) * r * 1.1, 0.262 - r * 0.75, Math.sin(a) * r - 0.022, 0.042, 0.04, 0.042, head); }
  if (o.style !== "bob") add(ball, hair, 0, 0.1, -0.045, 0.112, 0.105, 0.09, head);
  if (o.glasses) { const wire = new T.MeshStandardMaterial({ color: 0x2a1a16, roughness: 0.4 }); for (const s of [-1, 1]) add(new T.TorusGeometry(0.029, 0.0045, 8, 28), wire, s * 0.043, 0.113, 0.122, 1, 1, 1, head); add(ball, wire, 0, 0.117, 0.13, 0.016, 0.004, 0.004, head); }
  if (o.scarf) {
    const silk = lit(new T.Color(o.scarf)), ring = add(new T.TorusGeometry(0.075, 0.03, 12, 32), silk, 0, 1.455, 0.012, 1, 1, 1.1, top); ring.rotation.x = Math.PI / 2 - 0.2;
    for (const s of [-1, 1]) add(ball, silk, s * 0.022, 1.36, 0.115, 0.026, 0.09, 0.016, top).rotation.z = s * 0.16;
    add(ball, silk, 0, 1.43, 0.105, 0.032, 0.028, 0.024, top);
  }
  if (o.radio) { add(new T.BoxGeometry(0.045, 0.1, 0.03), shoe, -0.165, 0.9, 0.03, 1, 1, 1, top); add(tube(0.005, 0.006, 0.07), shoe, -0.175, 0.98, 0.03, 1, 1, 1, top); }
  if (o.kid) { const bag = lit(new T.Color(o.bag)); add(ball, bag, 0, 1.17, -0.15, 0.135, 0.185, 0.085, top); add(ball, bag, 0, 1.08, -0.215, 0.09, 0.075, 0.04, top); for (const s of [-1, 1]) add(new T.TorusGeometry(0.13, 0.014, 8, 20, Math.PI), bag, s * 0.095, 1.22, 0, 1, 1.25, 1, top).rotation.set(0, -Math.PI / 2, 0); add(new T.TorusGeometry(0.075, 0.032, 10, 24), coat, 0, 1.45, -0.02, 1, 1, 1, top).rotation.x = Math.PI / 2 + 0.25; }

  const bone = (r1, r2, len, mat) => add(tube(r1, r2, len), mat, 0, 0, 0), joint = (r, mat) => add(ball, mat, 0, 0, 0, r);
  const between = (m, a, b) => { m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(UP, a.clone().sub(b).normalize()); };
  const arms = [-1, 1].map((s) => ({ s, up: bone(0.052, 0.045, ARM[0], coat), low: bone(0.044, 0.036, ARM[1], coat), cap: joint(0.054, coat), elbow: joint(0.045, coat), cuff: add(tube(0.036, 0.036, 0.022), cuff, 0, 0, 0), hand: add(ball, skin, 0, 0, 0, 0.034, 0.045, 0.034) }));
  const feet = [-1, 1].map((s) => ({ s, up: bone(0.082, 0.062, LEG[0], legs), low: bone(0.06, 0.05, LEG[1], legs), knee: joint(0.061, legs), shoe: add(ball, shoe, 0, 0, 0, 0.048, 0.042, 0.1) }));
  const b = new T.Mesh(new T.PlaneGeometry(0.9, 0.6), blob); b.rotation.x = -Math.PI / 2; b.position.y = 0.012; g.add(b);
  g.scale.setScalar(tall / 1.76); if (o.kid) head.scale.setScalar(1.22); else head.scale.setScalar(1.1);

  const FRONT = V(0, 0, 1);
  /** phase: where in the step, 2π is two steps. amount: 0 stands with the hands together, 1 walks. */
  g.userData.pose = (phase, amount) => {
    const lift = Math.abs(Math.sin(phase)) * 0.022 * amount; top.position.y = lift - 0.012 * amount;
    for (const { s, up, low, cap, elbow, cuff: c, hand } of arms) {
      const a = V(s * 0.183, 1.322 + top.position.y, 0), swing = Math.cos(phase) * s * 0.21 * amount;
      const to = V(s * T.MathUtils.lerp(o.kid ? 0.2 : 0.026, 0.235, amount), T.MathUtils.lerp(o.kid ? 0.88 : 0.93, 0.9, amount) + top.position.y, T.MathUtils.lerp(o.kid ? 0.03 : 0.165, 0.05, amount) + swing);
      const e = bend(a, to, ARM, V(s * 0.5, -0.1, -1));
      between(up, a, e); between(low, e, to); cap.position.copy(a); elbow.position.copy(e); hand.position.copy(to); hand.quaternion.copy(low.quaternion); c.position.copy(to).lerp(e, 0.12); c.quaternion.copy(low.quaternion);
    }
    for (const { s, up, low, knee, shoe: f } of feet) {
      const at = phase + (s > 0 ? Math.PI : 0), a = V(s * 0.078, 0.85 + top.position.y, 0), raise = Math.max(0, -Math.sin(at)) * amount;
      const to = V(s * 0.082, 0.068 + raise * 0.1, Math.cos(at) * 0.28 * amount), k = bend(a, to, LEG, FRONT);
      between(up, a, k); between(low, k, to); knee.position.copy(k); f.position.set(to.x, to.y - 0.026, to.z + 0.035); f.rotation.x = raise * 0.45;
    }
  };
  g.userData.pace = 1.76 / tall; g.userData.head = head;
  g.userData.pose(0, 0);
  return g;
}
