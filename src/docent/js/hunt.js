// "Find the detail": the class sees a small piece of one picture and walks the 3D hall to find which work it comes from.
// No model and no key: the page cuts the piece out of the museum's own open photograph.

/**
 * The square with the most going on in it, away from the edges.
 *
 * :param px: RGBA bytes of a small copy of the picture, W x H.
 * :return: {x, y, w, h} as shares of the picture, or null when no part of it says enough to be found again.
 */
export function pickDetail(px, W, H) {
  if (Math.max(W / H, H / W) > 3) return null; // a long scroll: the piece would be a few blurred pixels
  const s = Math.round(Math.min(W, H) * 0.3), mx = Math.round(W * 0.1), my = Math.round(H * 0.1);
  let best = { score: 0 };
  for (let y = my; y + s <= H - my; y += 4) for (let x = mx; x + s <= W - mx; x += 4) {
    let sum = 0, square = 0, colour = 0, n = 0;
    for (let j = y; j < y + s; j += 2) for (let i = x; i < x + s; i += 2) {
      const k = (j * W + i) * 4, light = px[k] * 0.3 + px[k + 1] * 0.6 + px[k + 2] * 0.1;
      sum += light; square += light * light; colour += Math.abs(px[k] - px[k + 2]); n++;
    }
    const spread = Math.sqrt(Math.max(0, square / n - (sum / n) ** 2)), score = spread + colour / n * 0.3;
    if (spread >= 16 && score > best.score) best = { score, x: x / W, y: y / H, w: s / W, h: s / H };
  }
  return best.score ? { x: best.x, y: best.y, w: best.w, h: best.h } : null;
}

const shuffled = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const ROUNDS = 5;

/** The details of a wall: [{stop, detail}], one per picture that has one. Statues are left out, they have no flat picture. */
export function detailsOf(stops) {
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
  return stops.flatMap((s, stop) => {
    if (!s.picture) return [];
    c.width = 160; c.height = Math.max(1, Math.round(160 * s.picture.height / s.picture.width));
    g.drawImage(s.picture, 0, 0, c.width, c.height);
    const detail = pickDetail(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    return detail ? [{ stop, detail }] : [];
  });
}

/**
 * One game in an open hall.
 *
 * :param box: The element the game draws in.
 * :param stops: The hall's works; each picture has `picture`, `mark(detail | null)` and the record `r`.
 * :param large: id => the larger photograph, or null.
 * :param restart: Called when a round begins, to bring the visitor back to the door.
 * :param end: Called when the game is over.
 */
export function createHunt({ box, stops, large, restart, end }) {
  const all = detailsOf(stops), esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  let rounds = [], n = 0, misses = 0, first = 0, began = 0, found = false;
  const say = (html) => { box.querySelector(".w3-say").innerHTML = html; };
  async function round() {
    const { stop, detail: d } = rounds[n], s = stops[stop], mine = n;
    found = false; misses = 0;
    box.innerHTML = `<canvas width="360" height="360" role="img" aria-label="A detail of one of the works in this room"></canvas>
      <div><p class="w3-step">Detail ${n + 1} of ${rounds.length}</p><div class="w3-say" role="status"><p><strong>Which work is this from?</strong></p><p>Walk up to a work and press “It is this one”.</p></div>
      <button type="button" class="w3-on" hidden>${n + 1 < rounds.length ? "Next detail" : "See the result"}</button></div>`;
    const draw = (img) => box.querySelector("canvas").getContext("2d").drawImage(img, d.x * img.width, d.y * img.height, d.w * img.width, d.h * img.height, 0, 0, 360, 360);
    draw(s.picture);
    restart();
    const big = await large(s.r.id);
    if (big && n === mine && box.querySelector("canvas") && Math.abs(big.width / big.height / (s.picture.width / s.picture.height) - 1) < 0.03) draw(big);
  }
  function finish() {
    const secs = Math.round((performance.now() - began) / 1000), total = rounds.length;
    rounds = [];
    box.innerHTML = `<div><p class="w3-step">All ${total} found</p><div class="w3-say" role="status"><p><strong>${first} of ${total} at the first look.</strong></p><p>It took ${secs < 60 ? `${secs} seconds` : `${Math.floor(secs / 60)} min ${secs % 60} s`}. Which detail did you not expect in its picture?</p></div>
      <button type="button" class="w3-on">Play again</button> <button type="button" class="w3-done">Just look around</button></div>`;
    box.querySelector(".w3-on").focus();
  }
  const game = {
    possible: all.length >= 3,
    get on() { return rounds.length > 0; },
    /** True while the visitor still looks for the detail. */
    get asking() { return rounds.length > 0 && !found; },
    start() { rounds = shuffled(all).slice(0, ROUNDS); n = first = 0; began = performance.now(); box.hidden = false; round(); },
    stop() { if (rounds.length) stops[rounds[n].stop].mark(null); rounds = []; box.hidden = true; box.innerHTML = ""; end(); },
    /** The visitor says: it is this work. Returns true when it is. */
    guess(i) {
      if (!game.asking || i < 0) return false;
      const { stop, detail } = rounds[n], s = stops[stop];
      if (i !== stop) {
        misses++;
        say(`<p><strong>Not in this one.</strong></p><p>${misses === 1 ? "Look again at the colours and the lines." : misses === 2 ? `It hangs on the ${s.s < 0 ? "left" : "right"} wall.` : `It was made ${s.r.date ? `in ${esc(s.r.date)}` : "by somebody"}${s.r.medium ? `: ${esc(s.r.medium.slice(0, 60))}` : ""}.`}</p>`);
        return false;
      }
      found = true; if (!misses) first++;
      s.mark(detail);
      say(`<p><strong>${misses ? "Found it." : "Found at the first look."}</strong></p><p>${esc(s.r.title)}. The frame on the picture shows where it is.</p>`);
      const on = box.querySelector(".w3-on"); on.hidden = false; on.focus();
      return true;
    },
  };
  box.addEventListener("click", (e) => {
    if (e.target.closest(".w3-done")) return game.stop();
    if (!e.target.closest(".w3-on")) return;
    if (!rounds.length) return game.start();
    stops[rounds[n].stop].mark(null);
    if (++n < rounds.length) round(); else finish();
    end();
  });
  return game;
}
