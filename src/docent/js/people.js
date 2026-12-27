// The people in the building and in the galleries: Microsoft Rocketbox avatars (MIT licence, see people/LICENSE.txt),
// dressed by src/data/people.py. Nobody here is a real person. What the three keepers wear follows photographs of
// each museum's own guards. They walk and look around by the small joint solver below, without recorded motion.
import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { loadModel } from "./models.js";

export const KIDS = 6;
const V = (x, y, z) => new T.Vector3(x, y, z), Y = V(0, 1, 0), X = V(1, 0, 0), FRONT = V(0, 0, 1);
const ready = new Map();
/** Load who is needed ("aic", "cma", "met", "docent", "teacher", "kid0" …) before `person` is called. `small` files are for figures far away. */
export const loadPeople = (keys, small = false) => Promise.all(keys.map(async (k) => { const name = small ? `${k}-s` : k; ready.set(name, await loadModel(`people/${name}.glb`)); }));

/** Where the middle joint goes, for two bones that must reach from a to b. `pole` is the side it bends to. b is pulled in when out of reach. */
export function bend(a, b, [l1, l2], pole) {
  const d = b.clone().sub(a), far = Math.min(d.length(), (l1 + l2) * 0.999);
  d.normalize(); b.copy(a).addScaledVector(d, far);
  const along = (l1 * l1 - l2 * l2 + far * far) / (2 * far), out = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return a.clone().addScaledVector(d, along).addScaledVector(out, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
}

/**
 * :param name: A key given to `loadPeople`, with "-s" for the small file.
 * :param tall: Height in metres.
 * :param blob: Material for the soft contact shadow.
 * :param glow: How much the figure lights itself, for scenes with little light.
 * :return: Group whose userData has pose(phase, amount), look(yaw, breath) and pace.
 */
export function person(name, tall, blob, glow = 0) {
  const g = new T.Group(), b = new T.Mesh(new T.PlaneGeometry(0.95, 0.65), blob), file = ready.get(name);
  b.rotation.x = -Math.PI / 2; b.position.y = 0.012; g.add(b);
  Object.assign(g.userData, { pace: 1.76 / tall, pose() {}, look() {} });
  if (!file) return g;
  const body = clone(file), bones = {};
  body.traverse((o) => {
    if (o.isBone) { bones[o.name] = o; o.userData.rest = o.quaternion.clone(); }
    if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; const m = o.material; if (glow) { m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = glow; } }
  });
  g.add(body); g.updateMatrixWorld(true); // the bones must stand in place before the figure is measured
  const size = new T.Box3().setFromObject(body, true).max.y; g.scale.setScalar(tall / size);

  // Everything below is in the figure's own space: y up, +z forward.
  const inv = new T.Quaternion(), q = new T.Quaternion(), p = new T.Quaternion();
  const at = (o) => g.worldToLocal(o.getWorldPosition(V(0, 0, 0)));
  const facing = (o, to) => to.copy(inv).multiply(o.getWorldQuaternion(new T.Quaternion()));
  /** Turn a joint about an axis of the figure, from its rest. */
  const turn = (o, axis, angle) => { facing(o.parent, p); o.quaternion.copy(p).invert().multiply(q.setFromAxisAngle(axis, angle)).multiply(p).multiply(o.userData.rest); };
  /** Point a bone (towards its `next` joint) at a place, by the shortest turn from its rest. */
  const aim = (o, next, to) => {
    o.quaternion.copy(o.userData.rest);
    const now = facing(o, new T.Quaternion()), dir = next.position.clone().applyQuaternion(now).normalize();
    now.premultiply(q.setFromUnitVectors(dir, to.clone().sub(at(o)).normalize()));
    o.quaternion.copy(facing(o.parent, p).invert()).multiply(now);
  };
  g.updateMatrixWorld(true); g.getWorldQuaternion(inv).invert();
  const limb = (s, a, m, e) => { const [A, M, E] = [a, m, e].map((n) => bones[(s > 0 ? "L" : "R") + n]); return { s, A, M, E, len: [M.position.length(), E.position.length()], home: at(E), sole: facing(E, new T.Quaternion()) }; };
  const arms = [-1, 1].map((s) => limb(s, "UpperArm", "Forearm", "Hand")), legs = [-1, 1].map((s) => limb(s, "Thigh", "Calf", "Foot"));
  const reach = (l, to, pole) => { const a = at(l.A), k = bend(a, to, l.len, pole); aim(l.A, l.M, k); aim(l.M, l.E, to); };

  /** phase: where in the step, 2π is two steps. amount: 0 stands, 1 walks. */
  g.userData.pose = (phase, amount) => {
    g.updateMatrixWorld(true); g.getWorldQuaternion(inv).invert();
    body.position.y = (Math.abs(Math.sin(phase)) * 0.02 - 0.03) * amount - 0.004;
    turn(bones.Spine1, Y, Math.cos(phase) * 0.09 * amount);
    for (const l of legs) {
      const step = phase + (l.s > 0 ? Math.PI : 0), raise = Math.max(0, -Math.sin(step)) * amount, k = size / 1.76;
      const to = l.home.clone().add(V(-l.s * 0.02 * amount, raise * 0.1 * k, Math.cos(step) * 0.3 * k * amount));
      reach(l, to, FRONT);
      l.E.quaternion.copy(facing(l.E.parent, p).invert()).multiply(q.setFromAxisAngle(X, (raise * 0.5 - Math.max(0, Math.cos(step)) * 0.22) * amount)).multiply(l.sole);
    }
    for (const l of arms) {
      const a = at(l.A), long = l.len[0] + l.len[1], swing = Math.cos(phase) * l.s;
      reach(l, a.clone().add(V(l.s * 0.05, -0.97 + 0.05 * amount, 0.1 + swing * 0.42 * amount).multiplyScalar(long)), V(l.s * 0.12, 0, -1));
    }
  };
  /** The head turns to a visitor, the neck helps. breath: -1 to 1. */
  g.userData.look = (yaw, breath = 0) => {
    g.updateMatrixWorld(true); g.getWorldQuaternion(inv).invert();
    turn(bones.Spine2, X, breath * 0.012);
    turn(bones.Neck, Y, yaw * 0.4); turn(bones.Head, Y, yaw);
  };
  g.userData.pose(0, 0);
  return g;
}
