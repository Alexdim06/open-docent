// Real height of a flat work, from the museum's own dimensions text ("126.5 × 97 cm (…)", "… in. (70.2 x 138.4 cm)").
const FLAT = new Set(["painting", "print", "drawing", "photograph", "textile"]);

/** @returns {{h: number, text: string} | null} metres; null when the record cannot support a true-scale claim. */
export function realSize(record, imageAspect) {
  if (!FLAT.has(record.classification)) return null;
  const text = String(record.dimensions ?? "").replace(/\bframed?:[^;\n]*/gi, ""); // the frame is not the work
  const pairs = [...text.matchAll(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)(?:\s*[x×]\s*\d+(?:\.\d+)?)?\s*cm/g)]
    .map((m) => ({ h: +m[1], w: +m[2] }))
    // The photo must have the proportions of what was measured (this skips mounts and albums).
    .map((p) => ({ ...p, off: Math.abs(Math.log(p.w / p.h / imageAspect)) }))
    .filter((p) => p.off < 0.1 && p.h >= 3 && p.h <= 340)
    .sort((a, b) => a.off - b.off);
  return pairs.length ? { h: pairs[0].h / 100, text: `${pairs[0].h} × ${pairs[0].w} cm` } : null;
}

/** The two works of a wall that differ most in real size, for the class: [{id, h, w, text}, …] in a fixed order that does not give the answer away. */
export function sizePair(works) {
  const list = works.filter(Boolean).sort((a, b) => b.h * b.w - a.h * a.w), big = list[0], small = list[list.length - 1];
  if (list.length < 2 || big.h * big.w < 2 * small.h * small.w) return null; // too close to be a fair question
  return [...big.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 2 ? [big, small] : [small, big];
}
