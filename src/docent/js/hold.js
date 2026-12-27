// Taking a work off the wall: it comes off its nail into the visitor's hands, turns all the way round,
// comes closer, goes under a magnifying glass, and hangs again. The hall behind it dims.
import * as T from "three";

const clamp = T.MathUtils.clamp, smooth = (t) => { const k = clamp(t, 0, 1); return k * k * k * (k * (6 * k - 15) + 10); };
export const CLOSEST = 3.5; // the small pictures are 600 pixels wide: closer than this shows only blur. A stop with a sharper picture says so in `most`.

/** Zoom so that the point (px, py) stays under the finger. Lengths are in half screen heights; [a, b] is half the work. */
export function zoomAt({ zoom, x, y }, want, px, py, [a, b], most = CLOSEST) {
  const z = clamp(want, 1, most), k = z / zoom;
  return { zoom: z, x: clamp(px - (px - x) * k, -a * (z - 1), a * (z - 1)), y: clamp(py - (py - y) * k, -b * (z - 1), b * (z - 1)) };
}
/** The nearest angle that shows the front (or, with `back`, either side) squarely. */
export const square = (yaw, back = true) => { const turn = back ? Math.PI : Math.PI * 2; return Math.round(yaw / turn) * turn; };

export function createHold({ scene, camera, renderer, still }) {
  const dim = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const veil = new T.MeshBasicMaterial({ color: 0x0a0504, transparent: true, opacity: 0, depthTest: false, toneMapped: false });
  dim.add(new T.Mesh(new T.PlaneGeometry(2, 2), veil));
  scene.traverse((o) => { if (o.isLight) o.layers.enable(1); });
  let h = null; // the work off the wall: { s: stop, phase: "up" | "held" | "back" | "swing", t, from, now, goal, d, base, u, half }

  const wallPose = (out) => h.s.stands ? { p: new T.Vector3(0, 0.1 * out, 0.06 * out), q: new T.Quaternion(), k: 1 } : { p: new T.Vector3(0, 0.05 * out, 0.1 * out), q: new T.Quaternion().setFromEuler(new T.Euler(0.13 * out, 0, 0)), k: 1 };
  const read = (art) => ({ p: art.position.clone(), q: art.quaternion.clone(), k: art.scale.x });
  const mix = (a, b, t) => ({ p: a.p.clone().lerp(b.p, t), q: a.q.clone().slerp(b.q, t), k: a.k + (b.k - a.k) * t });
  const write = (art, { p, q, k }) => { art.position.copy(p); art.quaternion.copy(q); art.scale.setScalar(k); };

  /** How big the work is in the hands, for this window. The caption bar needs the lower part of the screen. */
  function fit() {
    const tan = Math.tan(T.MathUtils.degToRad(camera.fov / 2)), a = h.s.w / 2, b = h.s.h / 2, tall = camera.aspect < 0.8;
    h.shift = tall ? 0.26 : 0.2;
    h.d = 1.2; h.base = Math.min((tall ? 0.5 : 0.66) * tan * h.d / b, 0.84 * tan * h.d * camera.aspect / a);
    if (h.base > 1) { h.d = Math.max(0.3, h.d / h.base); h.base = Math.min(1, h.base); }
    h.u = tan * h.d; h.half = [a * h.base / h.u, b * h.base / h.u];
  }
  /** The pose in the visitor's hands, written in the space of the wall the work hangs on. */
  function handPose() {
    const { yaw, pitch, zoom, x, y } = h.now, room = h.s.g;
    const p = new T.Vector3(x * h.u, (y + h.shift) * h.u, -h.d).applyQuaternion(camera.quaternion).add(camera.position);
    const q = camera.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0)));
    return { p: room.worldToLocal(p), q: room.quaternion.clone().invert().multiply(q), k: h.base * zoom };
  }
  const layer = (n) => h.s.art.traverse((o) => o.layers.set(n));
  function land() { write(h.s.art, wallPose(0)); layer(0); h.s.shadow.visible = h.s.twin.visible = true; if (h.s.sheen) h.s.sheen.visible = false; }

  return {
    get on() { return !!h && (h.phase === "up" || h.phase === "held"); },
    get zoom() { return h?.goal.zoom ?? 1; },
    get lens() { return !!h?.lens; },
    get back() { return !!h && Math.cos(h.goal.yaw) < 0; },
    take(stop) {
      if (h) land();
      h = { s: stop, phase: "up", t: still ? 1 : 0, now: { yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0 }, goal: { yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0 }, lens: false };
      fit(); stop.addBack?.(); layer(1); stop.shadow.visible = stop.twin.visible = false; if (stop.sheen) stop.sheen.visible = true;
    },
    hang() { if (!h || h.phase === "back" || h.phase === "swing") return; this.setLens(false); h.phase = "back"; h.t = still ? 1 : 0; h.from = read(h.s.art); },
    fit() { if (h) fit(); },
    turn(dx, dy) { const g = h.goal; g.yaw += dx; g.pitch = clamp(g.pitch + dy, -1, 1); },
    /** Let go: it keeps turning a little, and stops squarely when it is almost square. */
    release(speed = 0) { const g = h.goal; g.yaw += clamp(speed, -9, 9) * 0.22; if (Math.abs(g.yaw - square(g.yaw)) < 0.2) { g.yaw = square(g.yaw); if (Math.abs(g.pitch) < 0.25) g.pitch = 0; } },
    over() { this.setLens(false); Object.assign(h.goal, { yaw: square(h.goal.yaw) + Math.PI, pitch: 0, zoom: 1, x: 0, y: 0 }); },
    zoomTo(want, px = 0, py = h.shift) { Object.assign(h.goal, zoomAt(h.goal, want, px, py - h.shift, h.half, h.s.most)); },
    slide(dx, dy) { const g = h.goal; Object.assign(g, zoomAt({ zoom: g.zoom, x: g.x + dx, y: g.y + dy }, g.zoom, 0, 0, h.half, h.s.most)); },
    setLens(on) {
      if (!h || on === h.lens || !h.s.lens) return;
      h.lens = on; h.s.lens(on, h.u / h.base * 0.3);
      if (on) { Object.assign(h.goal, { yaw: square(h.goal.yaw, false), pitch: 0, zoom: 1, x: 0, y: 0 }); this.look(0, h.shift); }
    },
    /** Put the magnifying glass over the point (px, py) of the screen. */
    look(px, py) { h.s.lookAt(px * h.u / h.base, (py - h.shift) * h.u / h.base); },
    /** Is this point of the screen on the work? */
    covers(px, py) { const { x, y, zoom } = h.goal; return Math.abs(px - x) < h.half[0] * zoom && Math.abs(py - h.shift - y) < h.half[1] * zoom; },

    /** One frame. The camera must already stand where the visitor stands. Returns true while something moves. */
    step(dt) {
      if (!h) return false;
      const art = h.s.art;
      let moving = true;
      if (h.phase === "up") {
        h.t = Math.min(1, h.t + dt / 1.15);
        const off = mix(wallPose(0), wallPose(1), smooth(h.t / 0.36)), pose = mix(off, handPose(), smooth((h.t - 0.2) / 0.8));
        pose.q.multiply(new T.Quaternion().setFromEuler(new T.Euler(0, 0, Math.sin(h.t * Math.PI * 2) * 0.045 * (1 - h.t)))); // its weight
        write(art, pose); veil.opacity = 0.66 * smooth(h.t);
        if (h.t >= 1) h.phase = "held";
      } else if (h.phase === "held") {
        const k = still ? 1 : 1 - Math.exp(-dt * 11);
        let left = 0;
        for (const key in h.now) { const d = h.goal[key] - h.now[key]; left = Math.max(left, Math.abs(d)); h.now[key] = Math.abs(d) < 0.0004 ? h.goal[key] : h.now[key] + d * k; }
        moving = left > 0.0004;
        write(art, handPose()); veil.opacity = 0.66;
      } else if (h.phase === "back") {
        h.t = Math.min(1, h.t + dt / 1.05);
        write(art, mix(mix(h.from, wallPose(1), smooth(h.t / 0.78)), wallPose(0), smooth((h.t - 0.72) / 0.28)));
        veil.opacity = 0.66 * (1 - smooth(h.t));
        if (h.t >= 1) { land(); if (h.s.stands) { h = null; return true; } h.phase = "swing"; h.t = still ? 9 : 0; }
      } else { // it settles on its nail
        h.t += dt;
        const a = 0.03 * Math.exp(-h.t * 3.4) * Math.sin(h.t * 9), top = h.s.h / 2;
        art.rotation.set(0, 0, a); art.position.set(Math.sin(a) * top, top - Math.cos(a) * top, 0);
        if (h.t > 1.5) { land(); h = null; }
        return true;
      }
      if (h.s.sheen) h.s.sheen.material.opacity = Math.min(1, Math.abs(Math.sin(h.now.yaw)) * 2 + Math.abs(h.now.pitch)); // facing you, the colours stay exact
      return moving;
    },
    render() {
      if (!h || h.phase === "swing") return renderer.render(scene, camera);
      renderer.render(scene, camera);
      const sky = scene.background;
      renderer.autoClear = false; scene.background = null; camera.layers.set(1);
      renderer.render(dim, flat); renderer.clearDepth(); renderer.render(scene, camera);
      renderer.autoClear = true; scene.background = sky; camera.layers.set(0);
    },
  };
}
