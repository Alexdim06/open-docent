// Open Docent's rules, with no DOM: search over the bundled records, the exhibition and
// its undo history, the share link and the handout's prompts. The page (docent.js), the
// agent actions (site-actions.js) and the Node tests all use this one copy.

export const NODES = {
  aic: { short: "Chicago", museum: "Art Institute of Chicago", network: "aic_collection" },
  cma: { short: "Cleveland", museum: "Cleveland Museum of Art", network: "cma_collection" },
  met: { short: "The Met", museum: "The Metropolitan Museum of Art", network: "met_collection" },
};
export const LEVELS = ["primary", "secondary", "adult"];
export const MAX_WORKS = 24;
const STOP = new Set("a an and the of in on for to with about art arts artwork artworks works work lesson class visit minute minutes min year years old olds yr kids students pupils plan make show me find some please my our".split(" "));

/** Lowercase words of a text, without stop words. */
export function words(text) {
  return String(text || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w));
}

/** The short form of a record that search results and the wall use. */
export function summary(r) {
  return {
    id: r.id, node: r.node, museum: NODES[r.node]?.museum || r.node, title: r.title, artist: r.artist, date: r.date,
    classification: r.classification ?? null, medium: r.medium ?? null, culture: r.culture ?? null,
    image: r.image, license: r.license, source_url: r.source_url,
  };
}

/**
 * Search the records. Title and tag hits weigh most, then artist, then the other fields.
 *
 * :return: {total, results} with at most `limit` summaries, best first.
 */
export function search(records, { query = "", node, classification, year_from, year_to, limit = 12 } = {}) {
  const terms = words(query);
  const cls = classification ? String(classification).toLowerCase() : "";
  const scored = [];
  for (const r of records) {
    if (node && r.node !== node) continue;
    if (cls && String(r.classification || "").toLowerCase() !== cls) continue;
    if (Number.isInteger(year_from) && (r.year_end ?? r.year_start ?? -1e9) < year_from) continue;
    if (Number.isInteger(year_to) && (r.year_start ?? r.year_end ?? 1e9) > year_to) continue;
    let score = terms.length ? 0 : 1;
    if (terms.length) {
      const title = words(r.title), tags = words((r.tags || []).join(" ")), artist = words(r.artist);
      const rest = words([r.classification, r.medium, r.culture, r.description, r.date].join(" "));
      for (const t of terms) {
        const hit = (list) => list.some((w) => w === t || (t.length > 3 && w.startsWith(t)));
        score += (hit(title) ? 3 : 0) + (hit(tags) ? 3 : 0) + (hit(artist) ? 2 : 0) + (hit(rest) ? 1 : 0);
      }
    }
    if (score > 0) scored.push([score, r]);
  }
  scored.sort((a, b) => b[0] - a[0] || a[1].title.localeCompare(b[1].title));
  const n = Math.max(1, Math.min(12, Number.isInteger(limit) ? limit : 12));
  return { total: scored.length, results: scored.slice(0, n).map(([, r]) => summary(r)) };
}

// ---- Semantic selection for exhibitions ---------------------------------------------
/** School themes -> related words. Small on purpose: it bundles with the page and needs no model. */
export const SYNONYMS = {
  water: "sea river lake ocean harbor harbour boat ship rain fountain wave bridge pond stream marine waterfall canal shore beach",
  animals: "animal horse dog cat bird fish lion cow sheep deer bull elephant rabbit swan peacock dragon owl monkey tiger",
  portraits: "portrait self-portrait woman man girl boy lady child mother father family bust face head",
  war: "battle soldier army warrior sword armor armour knight siege weapon victory conquest",
  love: "lovers couple kiss marriage wedding embrace bride romance heart",
  nature: "landscape tree forest mountain flower garden field river sky cloud meadow hill valley",
  myth: "mythology god goddess hero zeus apollo athena venus dragon angel saint legend",
  religion: "christ madonna saint angel buddha church temple altar crucifixion prayer bible monk",
  trade: "market merchant ship harbor harbour port shop money coin trade craft workers street",
  night: "moon moonlight nocturne star stars evening dusk lantern dark candle",
  flowers: "flower lily lilies rose garden bouquet blossom iris poppy peony sunflower orchid",
  city: "street building bridge tower town urban square cathedral view houses paris venice london",
  music: "musician singer violin guitar piano flute concert dance lute orchestra drum instrument",
  food: "fruit still-life bread table feast banquet fish vegetables market kitchen wine",
  sky: "cloud sun sunset sunrise moon star storm rainbow light",
  light: "sun sunlight sunset sunrise moonlight lamp candle shadow glow",
  sea: "ocean wave ship boat harbor harbour shore beach marine coast sailor",
  landscape: "mountain river tree field hill valley forest lake sky village",
  everyday: "daily home kitchen worker farmer market street family meal child woman",
  women: "woman girl lady mother queen goddess portrait",
  egypt: "egyptian pharaoh", greece: "greek attic athens hellenistic", greek: "greece attic athens", rome: "roman", roman: "rome",
  japan: "japanese", japanese: "japan", china: "chinese", chinese: "china", africa: "african", islam: "islamic", islamic: "islam mughal iran",
  french: "france", france: "french", italy: "italian", india: "indian mughal",
  winter: "snow ice frost", weather: "storm rain cloud wind snow rainbow", farming: "farm farmer harvest field plough", harvest: "farming farmer field",
  clothing: "dress costume robe kimono", slavery: "slave captive", dance: "dancer dancing", colour: "color", family: "mother father child parents",
  industrial: "train railway factory steam", knight: "armor armour warrior",
  mythology: "god goddess hero zeus apollo athena venus dragon legend",
  statue: "sculpture", sculpture: "statue",
};
const UTENSIL = new Set("jar dropper pot vessel bottle cup pitcher bowl vase ewer jug flask container carafe goblet coupe cooler filter glass basin kettle teapot pendant brooch amulet lamp ring mortar bell".split(" "));
const FLAT = new Set(["painting", "print", "drawing", "photograph"]);
const OBJECT = new Set(["ceramic", "metalwork", "glass", "furniture", "other", "textile"]);
const IRREGULAR = { women: "woman", men: "man", children: "child" };
/** Words that name a time: the work's own years decide, not its text. */
export const ERAS = { ancient: [-1e9, 500], antiquity: [-1e9, 500], medieval: [500, 1500], renaissance: [1400, 1600] };
const stem = (w) => IRREGULAR[w] || (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w);

/** The query's words plus related words from SYNONYMS: {terms, extra}. */
export function expandTheme(theme) {
  const all = words(theme), eras = all.filter((t) => ERAS[t]);
  const terms = all.some((t) => !ERAS[t]) ? all.filter((t) => !ERAS[t]) : all;
  const extra = new Set();
  const related = (t) => (SYNONYMS[t] || SYNONYMS[stem(t)] || "").split(" ").filter(Boolean);
  for (const t of terms) for (const e of (SYNONYMS[t] || SYNONYMS[stem(t)] || "").split(" ")) if (e && !terms.includes(e)) extra.add(e);
  // Per term: the words that show it. A word that is itself another term does not count ("portrait" says nothing about "women").
  const groups = terms.filter((t) => !ERAS[t]).map((t) => [t, ...related(t).filter((e) => !terms.some((o) => o !== t && stem(o) === stem(e)))]);
  return { terms, extra: [...extra], groups, eras };
}

/** "Statues for 12-year-olds": the word asks for a kind of work, not for a subject. A work with the museum's own 3D scan is one. */
const isStatue = (r) => !!r.model || r.classification === "sculpture";
export const asksStatue = (terms) => terms.some((t) => /^(statue|sculpture)$/.test(stem(t)));

/** Score one record for a theme: exact words weigh most, related words less, flat works get a bonus, "water jar" a penalty. */
export function themeScore(r, { terms, extra, groups = [], eras = [] }) {
  if (terms.length && eras.some((e) => !((r.year_start ?? r.year_end) < ERAS[e][1] && (r.year_end ?? r.year_start) > ERAS[e][0]))) return 0;
  const statue = asksStatue(terms);
  if (statue && !isStatue(r)) return 0;
  const title = words(r.title), tags = words([...(r.tags || []), r.culture].join(" ")), rest = words([r.classification, r.description, r.medium].join(" "));
  const has = (list, t) => list.some((w) => w === t || stem(w) === stem(t));
  let score = terms.length && terms.every((t) => ERAS[t]) ? 4 : 0; // "renaissance" alone: any work made in those years fits
  for (const t of terms) score += (has(title, t) ? 4 : 0) + (has(tags, t) ? 3 : 0) + (has(rest, t) ? 1.5 : 0);
  let rel = 0;
  for (const e of extra) rel += (has(title, e) ? 2 : 0) + (has(tags, e) ? 1.5 : 0) + (has(rest, e) ? 0.5 : 0);
  score += Math.min(rel, 6);
  const asksObject = terms.some((t) => UTENSIL.has(t) || OBJECT.has(t));
  // The ones to walk around come first; a bell or a mortar with figures on it comes last.
  if (statue) score += r.model ? 9 : title.some((w) => UTENSIL.has(w)) ? 1 : 5;
  else if (!asksObject) {
    // "water jar": the theme word only names a utensil, so the work does not depict it.
    if (terms.some((t) => title.some((w, i) => (w === t || stem(w) === stem(t)) && UTENSIL.has(stem(title[i + 1] || ""))))) score -= 6;
    // Theme word only in the title (no tag or description mention): a literal hit, probably not a depiction.
    if (terms.some((t) => has(title, t)) && !terms.some((t) => has(tags, t) || has(rest, t))) score -= 3;
    if (score > 0) score += FLAT.has(r.classification) ? 2 : OBJECT.has(r.classification) ? -1 : 0;
  }
  if (!statue && r.model && score >= 4) score += 1.5; // between equals, the one that can be turned round
  // "portraits of women": a work that shows only one of the ideas ranks below works that show them all.
  if (score > 0 && groups.length > 1) score *= shows(r, groups) / groups.length;
  return score;
}

/** How many of the theme's ideas a work shows. */
function shows(r, groups) {
  const all = words([r.model && "sculpture", r.title, ...(r.tags || []), r.culture, r.classification, r.description, r.medium].join(" ")).map(stem);
  return groups.filter((g) => g.some((t) => all.includes(stem(t)))).length;
}

// Museum records mark these works in their own words; HAND lists two they do not mark, seen in the ready themes.
// shortcut: any other unmarked nude still gets through; the teacher sees the wall before the class does.
const HAND = new Set(["met:361617", "aic:60812"]);
const ADULT = /\b(nudes?|nudity|naked|prostitutes?|erotic)\b/i;
/** Works a teacher should choose on purpose, never the page or an agent: search still finds them. */
export const teacherOnly = (r) => HAND.has(r.id) || ADULT.test([r.title, ...(r.tags || []), r.description].join(" ")) || /\bvenus\b/i.test(r.title);

/**
 * Choose `want` works for a theme: best scores, at least one per museum when it has a match,
 * and at most one work per artist while other artists remain. Order alternates museums.
 *
 * :return: {picked, more, weak}: summaries; `more` is the next best candidates (max `moreN`);
 * `weak` is true when no work shows the whole theme, only a part of it.
 */
export function selectWorks(records, theme, want = 6, moreN = 6) {
  const q = expandTheme(theme);
  if (!teacherOnly({ title: theme })) records = records.filter((r) => !teacherOnly(r));
  const scored = records.map((r) => [themeScore(r, q) + (q.terms.length ? 0 : 1), r]).filter(([s]) => s > 0)
    .sort((a, b) => b[0] - a[0] || a[1].title.localeCompare(b[1].title));
  // Weak matches (below STRONG, e.g. only a related word in the description) rank last and are dropped once `want` strong ones exist.
  const STRONG = 4, strong = scored.filter(([s]) => s >= STRONG);
  if (strong.length >= want) scored.length = 0, scored.push(...strong);
  // A theme of several words: works that show all of it, however few, before a wall padded with half matches.
  const whole = scored.filter(([, r]) => shows(r, q.groups) === q.groups.length);
  if (whole.length) scored.length = 0, scored.push(...whole);
  // A passing mention in a description ("the space around her") is no match when nothing better exists.
  if (q.terms.length && !strong.length) scored.splice(0, Infinity, ...scored.filter(([, r]) => shows({ title: r.title, tags: r.tags, culture: r.culture }, q.groups)));
  const weak = scored.length > 0 && q.terms.length > 0 && !(whole.length && strong.length);
  // Museum diversity only among reasonably relevant works (at least 1/3 of the top score).
  const floor = scored.length ? scored[0][0] / 4 : 0;
  const picked = [], artists = new Set(), seen = new Set(), titles = new Set();
  const take = ([, r], allowSame) => {
    const a = r.artist && r.artist !== "Unknown" ? r.artist : r.id;
    const t = words(r.title).join(" ");
    if (picked.length >= want || seen.has(r.id) || (t && titles.has(t)) || (!allowSame && artists.has(a))) return;
    picked.push(r); artists.add(a); seen.add(r.id); titles.add(t);
  };
  for (const n of Object.keys(NODES)) { const best = scored.find(([s, r]) => s >= floor && r.node === n && !artists.has(r.artist) && !titles.has(words(r.title).join(" "))); if (best) take(best, false); }
  for (const row of scored) take(row, false);
  for (const row of scored) take(row, true);
  const by = Object.keys(NODES).map((n) => picked.filter((r) => r.node === n));
  const order = [];
  for (let i = 0; order.length < picked.length; i++) for (const l of by) if (l[i]) order.push(l[i]);
  const more = scored.filter(([, r]) => !seen.has(r.id)).slice(0, moreN).map(([, r]) => summary(r));
  return { picked: order.map(summary), more, weak };
}

/** Compact wall rows for a model call: id, title, artist, date, museum only. */
export function wallRows(ex) {
  return ex.state.works.map((w) => { const r = ex.byId.get(w.id); return { id: r.id, title: cut(r.title, 70), artist: cut(r.artist, 40), date: r.date, museum: NODES[r.node]?.short || r.node }; });
}

/** A deterministic intro for the handout, from the brief only. */
export function defaultIntro(brief, level, count, museums = 3) {
  const who = brief?.audience ? `for ${brief.audience}` : level === "primary" ? "for young visitors" : level === "adult" ? "for adult visitors" : "for your class";
  const theme = brief?.theme || brief?.title || "art";
  return `This handout ${who} goes with a small exhibition on ${theme}: ${count} open-access work${count === 1 ? "" : "s"} from ${NUM[museums]} museum${museums === 1 ? "" : "s"}. Look slowly at each work, talk with a partner, then answer the questions. There are no wrong answers.`;
}

const cut = (t, n) => (t ? (String(t).length > n ? `${String(t).slice(0, n - 1)}…` : String(t)) : undefined);

/** A fresh exhibition. */
export function emptyExhibition() {
  return { brief: { title: "", audience: "", duration_min: null, theme: "" }, works: [], handout: null, published: [], left_out: [], version: 0 };
}

/**
 * The exhibition with its undo history. Every change returns {ok:true} or
 * {ok:false, reason} without changing anything.
 */
export class Exhibition {
  constructor(records, state) {
    this.byId = new Map(records.map((r) => [r.id, r]));
    this.state = state && Array.isArray(state.works) ? { ...emptyExhibition(), ...state } : emptyExhibition();
    this.state.works = this.state.works.filter((w) => this.byId.has(w.id));
    this.history = [];
  }

  change(label, apply) {
    const before = JSON.stringify(this.state);
    const refusal = apply();
    if (refusal) {
      this.state = JSON.parse(before);
      return { ok: false, reason: refusal };
    }
    this.history.push({ label, state: before });
    if (this.history.length > 30) this.history.shift();
    this.state.version += 1;
    return { ok: true };
  }

  undo() {
    const last = this.history.pop();
    if (!last) return { ok: false, reason: "Nothing to undo." };
    const version = this.state.version;
    this.state = JSON.parse(last.state);
    this.state.version = version + 1;
    return { ok: true, undone: last.label };
  }

  /** The records the teacher still allows: every plan and swap reads these. */
  allowed(records) {
    return records.filter((r) => !this.state.left_out.includes(r.node));
  }

  /**
   * Leave a museum out (or allow it again). Its works come off the wall and the best matches
   * from the other museums take their places; every other work keeps its place and its note.
   */
  leaveOut(records, node, out = true) {
    return this.change(out ? "leave out" : "ask again", () => {
      const s = this.state;
      if (!NODES[node]) return `museum must be one of ${Object.keys(NODES).join(", ")}.`;
      if (s.left_out.includes(node) === out) return `${NODES[node].short} is already ${out ? "left out" : "asked"}.`;
      if (!out) { s.left_out = s.left_out.filter((n) => n !== node); return; }
      if (s.left_out.length === Object.keys(NODES).length - 1) return "Keep at least one museum.";
      s.left_out = [...s.left_out, node];
      const gone = (w) => this.byId.get(w.id).node === node;
      const kept = new Set(s.works.filter((w) => !gone(w)).map((w) => w.id));
      const missing = s.works.length - kept.size;
      if (!missing) return;
      const next = s.brief.theme ? selectWorks(this.allowed(records).filter((r) => !kept.has(r.id)), s.brief.theme, missing).picked : [];
      s.works = s.works.map((w) => (gone(w) ? next.length && { id: next.shift().id, note: "" } : w)).filter(Boolean);
      s.handout = null;
    });
  }

  add(id, note) {
    return this.change("add", () => {
      if (!this.byId.has(id)) return `No work with id "${id}" in the bundled collection. Use an id from a search result.`;
      if (this.state.left_out.includes(this.byId.get(id).node)) return `The teacher left out ${NODES[this.byId.get(id).node].short}. Allow it again first.`;
      if (this.state.works.some((w) => w.id === id)) return "That work is already on the wall.";
      if (this.state.works.length >= MAX_WORKS) return `The wall holds at most ${MAX_WORKS} works. Remove one first.`;
      this.state.works.push({ id, note: String(note || "").slice(0, 400) });
      this.state.handout = null;
    });
  }

  setNote(id, note) {
    return this.change("note", () => {
      const w = this.state.works.find((x) => x.id === id);
      if (!w) return "That work is not on the wall.";
      w.note = String(note || "").slice(0, 400);
    });
  }

  remove(id) {
    return this.change("remove", () => {
      const before = this.state.works.length;
      this.state.works = this.state.works.filter((w) => w.id !== id);
      if (this.state.works.length === before) return "That work is not on the wall.";
      this.state.handout = null;
    });
  }

  reorder(ids) {
    return this.change("reorder", () => {
      const now = this.state.works.map((w) => w.id);
      if (!Array.isArray(ids) || ids.length !== now.length || new Set(ids).size !== ids.length || ids.some((id) => !now.includes(id))) {
        return `Give every id on the wall exactly once, in the new order. The wall now has: ${now.join(", ") || "no works"}.`;
      }
      const byId = new Map(this.state.works.map((w) => [w.id, w]));
      this.state.works = ids.map((id) => byId.get(id));
      this.state.handout = null;
    });
  }

  move(id, delta) {
    const ids = this.state.works.map((w) => w.id);
    const i = ids.indexOf(id), j = i + delta;
    if (i < 0 || j < 0 || j >= ids.length) return { ok: false, reason: "It cannot move further." };
    [ids[i], ids[j]] = [ids[j], ids[i]];
    return this.reorder(ids);
  }

  setBrief({ title, audience, duration_min, theme }) {
    return this.change("brief", () => {
      const d = duration_min === null || duration_min === undefined || duration_min === "" ? null : Number(duration_min);
      if (d !== null && (!Number.isInteger(d) || d < 5 || d > 480)) return "The duration must be a whole number of minutes from 5 to 480.";
      this.state.brief = {
        title: String(title || "").trim().slice(0, 120), audience: String(audience || "").trim().slice(0, 120),
        duration_min: d, theme: String(theme || "").trim().slice(0, 120),
      };
    });
  }

  setHandout(handout) {
    return this.change("handout", () => { this.state.handout = handout; });
  }

  /** Print a second language under the handout's own lines. The lines come from another team's agent, so they are only checked text. */
  translateHandout({ language, lines } = {}) {
    return this.change("translation", () => {
      const h = this.state.handout;
      if (!h) return "There is no handout yet. Make the handout first.";
      if (!LANGUAGES[language]) return `language must be one of ${Object.keys(LANGUAGES).join(", ")}.`;
      const own = handoutLines(this), got = (Array.isArray(lines) ? lines : []).map((t) => String(t).replace(/^\s*\d+[.)]\s*/, "").trim());
      if (got.length !== own.length) return `The handout has ${own.length} lines, the translation has ${got.length}. Give every line once, in the same order.`;
      if (got.some((t) => !t || t.length > 1400)) return "Every line needs a translation of at most 1400 characters.";
      if (got.some((t) => /https?:|www\./i.test(t))) return "The translation has a web address that the handout does not have, so it was not printed.";
      if (got.every((t, i) => t === own[i].text)) return "The lines came back in English.";
      this.state.handout = { ...h, translation: { language, lines: got } };
    });
  }

  /** The agent's read of the wall: compact, with descriptions cut to 160 characters. */
  view() {
    const s = this.state;
    return {
      brief: s.brief, version: s.version, left_out: s.left_out.length ? s.left_out : undefined,
      works: s.works.map((w, i) => {
        const r = this.byId.get(w.id);
        return { n: i + 1, id: r.id, title: r.title, artist: r.artist, date: r.date, museum: NODES[r.node]?.short || r.node, medium: r.medium ?? undefined, culture: r.culture ?? undefined, desc: cut(r.description, 160), note: w.note || undefined, url: r.source_url };
      }),
      handout: s.handout?.level ?? null,
      published: s.published.map((p) => p.link),
    };
  }
}

const plain = (v) => String(v).replace(/\s*[([].*$/, "").replace(/^the /i, "").trim().toLowerCase();

/** What an agent claims about a work is compared with the open record. Null when it agrees, else {id, title, what, said, record}. */
export function checkPick(ex, p) {
  const r = ex.byId.get(p?.id);
  if (!r) return { id: String(p?.id), what: "id", said: String(p?.id), record: "no such work" };
  const no = (what, said, record) => ({ id: r.id, title: r.title, what, said: String(said).slice(0, 60), record });
  const { short, museum } = NODES[r.node];
  if (ex.state.left_out.includes(r.node)) return no("museum", short, "left out by the teacher");
  if (p.license && plain(p.license) !== plain(r.license)) return no("licence", p.license, r.license);
  if (p.museum && ![r.node, plain(short)].includes(plain(p.museum)) && !(plain(p.museum).length > 3 && museum.toLowerCase().includes(plain(p.museum)))) return no("museum", p.museum, museum);
  return null;
}
export const refusalText = (x) => x.what === "nude" ? `"${x.title}": nudity or an adult subject. An agent cannot hang it for a class; you can, from the search.` : x.what === "id" ? `No work with id "${x.id}".` : x.record === "left out by the teacher" ? `"${x.title}": ${x.said} was left out by the teacher.` : `"${x.title}": the agent said ${x.what} "${x.said}", the open record says "${x.record}".`;

/**
 * One deterministic planning step for the agent: search all three museums, fill the wall
 * (turns between museums, or exactly `picks` = [{id, note}] in the model's order) and return a
 * compact view: the wall plus a few more candidates, 12 works at most.
 */
export function planExhibition(ex, records, { theme, audience, duration_min, count, title, picks } = {}) {
  theme = String(theme || "").trim();
  if (!theme) return { ok: false, reason: "Give a theme." };
  const dur = duration_min ? Number(duration_min) : null;
  records = ex.allowed(records);
  let chosen, weak = false, refused = [], checks = [];
  if (picks) {
    if (!Array.isArray(picks) || !picks.length) return { ok: false, reason: "picks must list at least one {id, note}." };
    if (new Set(picks.map((p) => p.id)).size !== picks.length || picks.length > MAX_WORKS) return { ok: false, reason: `Give 1 to ${MAX_WORKS} different ids.` };
    const asked = teacherOnly({ title: theme }), nude = (r) => !asked && r && teacherOnly(r) ? { id: r.id, title: r.title, what: "nude" } : null;
    refused = picks.map((p) => checkPick(ex, p) || nude(ex.byId.get(p.id))).filter(Boolean);
    const no = new Set(refused.map((x) => x.id));
    checks = picks.map((p) => ({ said: p, record: ex.byId.get(p.id) || null, ok: !no.has(p.id) }));
    if (no.size === picks.length) return { ok: false, reason: refused.map(refusalText).join(" "), refused, checks };
    // The other works keep their places; the best open match for the theme takes the place of a refused one, from the same museum when it has one.
    const used = new Set(picks.map((p) => p.id));
    const spare = (id) => {
      const free = records.filter((r) => !used.has(r.id)), own = selectWorks(free.filter((r) => r.node === ex.byId.get(id)?.node), theme, 1);
      const w = (own.picked.length && !own.weak ? own : selectWorks(free, theme, 1)).picked[0];
      if (w) used.add(w.id);
      return w?.id;
    };
    chosen = picks.map((p) => no.has(p.id) ? { id: spare(p.id), note: "" } : { id: p.id, note: String(p.note || "").slice(0, 400) }).filter((w) => w.id);
  } else {
    const want = wantedWorks(count, dur);
    const found = selectWorks(records, theme, want);
    weak = found.weak;
    chosen = found.picked.map((x) => ({ id: x.id, note: "" }));
    if (!chosen.length) return { ok: false, reason: `Nothing in the bundled collection matches "${theme}". Try other words.` };
  }
  const r = ex.change("plan", () => {
    if (dur !== null && (!Number.isInteger(dur) || dur < 5 || dur > 480)) return "The duration must be a whole number of minutes from 5 to 480.";
    const t = String(title || "").trim() || theme.charAt(0).toUpperCase() + theme.slice(1);
    ex.state.brief = { title: t.slice(0, 120), audience: String(audience || "").trim().slice(0, 120), duration_min: dur, theme: theme.slice(0, 120) };
    ex.state.works = chosen;
    ex.state.handout = null;
  });
  if (!r.ok) return r;
  const row = (rec) => ({ id: rec.id, title: rec.title, artist: rec.artist, date: rec.date, museum: NODES[rec.node]?.short || rec.node, license: rec.license });
  const on = new Set(chosen.map((w) => w.id));
  const more = selectWorks(records, theme, 12, 12 + chosen.length).more.filter((x) => !on.has(x.id)).slice(0, Math.max(0, 12 - chosen.length)).map(row);
  return { ok: true, weak: weak || undefined, refused: refused.length ? refused : undefined, checks, wall: chosen.map((w) => row(ex.byId.get(w.id))), more };
}

/** The share link's hash: the brief, the ids in order and their notes. */
export function encodeShare(state) {
  const data = { v: 1, b: state.brief, w: state.works.map((w) => (w.note ? [w.id, w.note] : [w.id])) };
  return "#exhibit=" + encodeURIComponent(JSON.stringify(data));
}

/** Read a share link's hash. Returns {brief, works} or null; unknown ids are dropped. */
export function decodeShare(hash, byId) {
  const m = /^#exhibit=(.+)$/.exec(hash || "");
  if (!m) return null;
  try {
    const data = JSON.parse(decodeURIComponent(m[1]));
    if (data.v !== 1 || !Array.isArray(data.w)) return null;
    const works = data.w.filter((w) => Array.isArray(w) && byId.has(w[0])).slice(0, MAX_WORKS)
      .map(([id, note]) => ({ id, note: typeof note === "string" ? note.slice(0, 400) : "" }));
    const b = data.b && typeof data.b === "object" ? data.b : {};
    const str = (v) => (typeof v === "string" ? v.slice(0, 120) : "");
    return { brief: { title: str(b.title), audience: str(b.audience), duration_min: Number.isInteger(b.duration_min) ? b.duration_min : null, theme: str(b.theme) }, works };
  } catch {
    return null;
  }
}

/** Looking prompts per kind of work and level. They ask about what students see; they state no facts. */
const PROMPTS = {
  picture: {
    primary: [
      "What is the first thing you notice? Point to it.",
      "Find the lightest place and the darkest place. What is there?",
      "If you could step inside, what would you hear?",
      "What might happen one minute later?",
      "Look for ten seconds, then cover it. What do you remember?",
      "Make up a title of your own for this work.",
      "Choose one colour in it. Where else can you find the same colour?",
      "Is it loud or quiet? What makes you say so?",
      "Is it morning, noon or night? How do you know?",
      "Copy one shape from it with your finger in the air.",
      "Which part would you keep if you could keep only one?",
      "Tell a partner about it with their eyes closed. What do you say first?",
    ],
    secondary: [
      "Describe only what you can see: shapes, light, space. No guessing yet.",
      "Where are you standing: near, far, above or below? How can you tell?",
      "The label dates it to {date}. What looks old to you, and what could be from today?",
      "Imagine it with one thing taken out. What would change most?",
      "Compare it with another work on this sheet. What do they share, and what do they not?",
      "Write one line that would make a friend stop and look.",
      "Follow the light. Where does it come from, and what does it leave dark?",
      "What is closest to you, and what is farthest away? What makes it look that way?",
      "Pick one small detail that is easy to miss. Why might it be there?",
      "Cover half of it with your hand. What does the other half say on its own?",
      "Choose three words for its mood. Point to what gave you each one.",
      "What would you ask the person who made it?",
    ],
    adult: [
      "Where does your eye go first, and what leads it there?",
      "The label says \u201c{medium}\u201d. What does that allow that another medium would not?",
      "The label dates it to {date}. What would a first viewer have known that we do not?",
      "What has been left out? What would adding it do?",
      "Which other work on this sheet does it argue with, and about what?",
      "How does it change what you think about the theme?",
      "Is it closer to a record or to an invention? What tells you?",
      "Look for a full minute. What did you see only at the end?",
      "Who is this picture for, and where would they have stood?",
      "Which part was done quickly, and which part slowly?",
      "What would be lost if it were in black and white, or if it were in colour?",
      "If it hung alone in a room, what would you notice that you miss here?",
    ],
  },
  object: {
    primary: [
      "What is the first thing you notice? Point to it.",
      "If you could touch it, would it feel smooth or rough? Warm or cold?",
      "Draw its outline in the air with your finger. Which part is the hardest?",
      "Which part do you think took the longest to make?",
      "Where would you put it in your home? Why there?",
      "If it could talk, what would it say first?",
      "What shapes can you find in it? Count them.",
      "Is it heavy or light, do you think? Why?",
      "What would you keep inside it, on it or next to it?",
      "Which part would break first if it fell?",
      "Find a line or a pattern. Follow it with your finger in the air.",
      "Who would you give it to, and why?",
    ],
    secondary: [
      "Describe only what you can see: shape, surface, colour. No guessing yet.",
      "The label says \u201c{medium}\u201d. What would be hard about working with that?",
      "Is it for using, for looking at, or both? Which part tells you?",
      "You see one side. Sketch what the other side might look like.",
      "Compare it with another work on this sheet. What do they share, and what do they not?",
      "The label dates it to {date}. What would we use or make instead today?",
      "Look for marks of the maker's hand or tool. What can you find?",
      "How big do you think it is? Which clue in the photo helps you?",
      "Is the decoration needed? What would it be without it?",
      "Turn it upside down in your mind. What changes?",
      "Choose three words for it. Point to what gave you each one.",
      "What would you ask the person who made it?",
    ],
    adult: [
      "Where does your eye go first, and what leads it there?",
      "The label says \u201c{medium}\u201d. What does that allow that another material would not?",
      "Who might have held it, owned it or walked past it?",
      "The label dates it to {date}. What would its first owner have known that we do not?",
      "Which other work on this sheet does it argue with, and about what?",
      "What does a photograph of it hide?",
      "Which decision by the maker would you have made differently?",
      "Where is it plain, and where is it not? What does that tell you?",
      "What would wear out first if it were used every day?",
      "What had to be learned before anyone could make this?",
      "If it stood alone in a room, what would you notice that you miss here?",
      "What makes it worth keeping, in your view?",
    ],
  },
};
const PICTURES = new Set(["painting", "print", "drawing", "photograph", "manuscript"]);

/** Two deterministic prompts for one work, filled only with the record's own fields; a prompt whose field is empty, or too long to read, is skipped. Share one `used` set across a sheet and no prompt repeats until its list runs out. */
export function defaultQuestions(record, level, index = 0, used = new Set()) {
  const kind = PROMPTS[PICTURES.has(record.classification) ? "picture" : "object"];
  const list = (kind[level] || kind.secondary)
    .filter((t) => !(t.includes("{date}") && !record.date) && !(t.includes("{medium}") && !(record.medium && record.medium.length <= 60)));
  const from = (index * 2) % list.length, turn = [...list.slice(from), ...list.slice(0, from)];
  return [...turn.filter((t) => !used.has(t)), ...turn.filter((t) => used.has(t))].slice(0, 2)
    .map((t) => { used.add(t); return t.replace("{date}", () => record.date).replace("{medium}", () => record.medium); });
}

/** The languages Lingo Bridge, the partner that translates, says it speaks (its get_supported_languages), without English. */
export const LANGUAGES = { "zh-CN": "Chinese (Simplified)", ja: "Japanese", ko: "Korean", es: "Spanish", fr: "French", de: "German", pt: "Portuguese" };

/** The handout's own text in print order: the intro (no id), then each work's questions. */
export function handoutLines(ex) {
  const h = ex.state.handout, used = new Set();
  return [{ text: h.intro }, ...ex.state.works.flatMap((w, i) =>
    (h.questions[w.id] || defaultQuestions(ex.byId.get(w.id), h.level, i, used)).map((text) => ({ id: w.id, text })))];
}

/** How many works to hang: the number asked for (1 to MAX_WORKS), else about one per 7 minutes, 3 to 8. */
export function wantedWorks(count, duration_min) {
  return count ? Math.min(MAX_WORKS, count) : Math.max(3, Math.min(8, Math.round((duration_min || 42) / 7)));
}

const NUM = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const COUNT = new RegExp(`\\b(\\d{1,2}|${NUM.slice(1).join("|")})\\s+(?:([a-z]+)\\s+)?(?:works?|artworks?|pieces?|paintings?|pictures?|images?|objects?)\\b(?:\\s+of\\s+art\\b)?`, "i");

/** A request in another script (Cyrillic, Arabic, Chinese ...): the collection's words are English, so no word of it can match. */
export const notEnglish = (text) => /\p{L}/u.test(text) && !/\p{Script=Latin}/u.test(text);

/** Read audience, duration, number of works and theme from a plain request, for the no-key quick plan. */
export function parseRequest(text) {
  const t = String(text || "");
  const minutes = /(?:\b(?:in|for|within)\s+)?(\d{1,3})\s*-?\s*(?:minutes?|mins?)\b/i.exec(t);
  // Age words: "12-year-olds", "age 9", "grade 4" (age = grade + 5), "year 5" (UK, age = year + 4).
  const AGE = [[/(\d{1,2})\s*-?\s*(?:year|yr)s?\s*-?\s*olds?/i, (n) => [n, `${n}-year-olds`]], [/\bage[sd]?\s*(\d{1,2})\b/i, (n) => [n, `${n}-year-olds`]],
    [/\bgrade\s*(\d{1,2})\b/i, (n) => [n + 5, `grade ${n}`]], [/\byear\s*(\d{1,2})\b/i, (n) => [n + 4, `year ${n}`]]];
  const asked = COUNT.exec(t);
  const count = asked ? Number(asked[1]) || NUM.indexOf(asked[1].toLowerCase()) || null : null;
  let ageYears = null, audience = "", rest = t;
  if (minutes) rest = rest.replace(minutes[0], " ");
  if (asked) rest = rest.replace(asked[0], ` ${asked[2] || ""} `); // "3 water paintings": keep "water"
  for (const [re, f] of AGE) {
    const m = re.exec(rest);
    if (m) { if (ageYears === null) [ageYears, audience] = f(Number(m[1])); rest = rest.replace(m[0], " "); }
  }
  const adult = /\badults?\b/i.test(t);
  rest = rest.replace(/\b(?:for|with)?\s*adults?\b/gi, " ");
  rest = rest.replace(/\b(?:for\s+)?(?:(?:high|middle|elementary|primary|secondary)[ -]?schools?|primary|secondary)\b(?:\s+(?:students?|pupils?|kids|class(?:es)?))?/gi, " ");
  const on = /\b(?:on|about|of)\s+(.+?)(?:\s+(?:in art|for|with)\b|[.,]|$)/i.exec(rest);
  const w = words(rest).filter((x) => !/^\d{1,2}$/.test(x)).slice(0, 3);
  // "war and peace" keeps its small words, so the wall's title reads like the request.
  const said = w.length > 1 && new RegExp(`\\b${w.join("(?:\\s+(?:and|of|the|in|to|with))*\\s+")}\\b`, "i").exec(rest);
  const theme = on ? on[1].trim() : said ? said[0].toLowerCase() : w.join(" ");
  if (!audience && adult) audience = "adults";
  return { duration_min: minutes ? Number(minutes[1]) : null, count, audience, theme, level: ageYears !== null ? (ageYears <= 11 ? "primary" : ageYears <= 18 ? "secondary" : "adult") : adult ? "adult" : /\b(?:primary|elementary)\b/i.test(t) ? "primary" : "secondary" };
}

// ---- AI provider fallback ---------------------------------------------------------
export const AI_DOWN_NOTE = "AI unavailable, showing local results";
export const TIMEOUT_NOTE = "AI timed out, showing local results";

/** True for a provider that cannot be reached: network error, HTTP 4xx/5xx or 429. */
export function isProviderFailure(e) {
  if (e?.code === "LLM_NETWORK_ERROR" || e?.name === "ProviderError") return true;
  return /failed to fetch|fetch failed|networkerror|load failed|couldn.t connect|rate limit|too many requests|\b[45]\d\d\b/i.test(String(e?.message || e));
}

/** Wrap a turn stream: on a provider failure run `fallback` (local search) and end with the short note. */
export function withLocalFallback(stream, fallback, needLocal = () => false) {
  async function* run() {
    try { yield* stream; } catch (e) {
      const timeout = e?.name === "TimeoutError";
      // Other errors (incl. the 90 s message limit) fall back only while the wall is still unusable.
      if (!isProviderFailure(e) && !needLocal()) throw e;
      fallback();
      throw new Error(timeout ? TIMEOUT_NOTE : AI_DOWN_NOTE);
    }
  }
  return Object.assign(run(), { steer: (t) => stream.steer?.(t) });
}

/** A handout request with works already on the wall must not re-plan (that overwrote the brief with the theme "the wall"). */
export function shouldReplan(text, hasWorks) { return !(/handout/i.test(text) && hasWorks); }

/** Wrap a turn stream: when it ends (or fails), run `after` once, e.g. to build the handout locally. */
export function withAfter(stream, after) {
  async function* run() {
    try { yield* stream; } finally { try { after(); } catch (e) { console.error("after-turn step failed", e); } }
  }
  return Object.assign(run(), { steer: (t) => stream.steer?.(t) });
}

/** Cheap retry for a provider call: delays in ms for try 1..3 (honors Retry-After seconds, adds jitter). */
export function backoffMs(attempt, retryAfter, rnd = Math.random) {
  const ra = Number(retryAfter);
  const base = Number.isFinite(ra) && ra > 0 ? Math.min(ra * 1000, 15000) : 1000 * 2 ** attempt;
  return Math.round(base + rnd() * 400);
}

/**
 * Wrap a fetch for chat-completion POSTs: up to `tries` attempts on 429/503/network error (backoff, Retry-After),
 * and a cache for non-streamed 200 replies. A streamed request (`"stream":true`) is never cached or buffered:
 * it is retried only before the first byte (the status line), then passed through untouched.
 */
export function hardenFetch(real, { storage = null, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), tries = 3, rnd = Math.random } = {}) {
  const hash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + t.length; };
  return async (input, init) => {
    const url = typeof input === "string" ? input : input?.url || String(input);
    if (!/\/chat\/completions(\?|$)/.test(url) || init?.method !== "POST" || typeof init.body !== "string") return real(input, init);
    let streaming = false;
    try { streaming = JSON.parse(init.body).stream === true; } catch { /* not JSON: treat as non-streamed */ }
    const key = "docent:llm:" + hash(url + init.body); // body only, never headers: no Authorization in the key
    if (!streaming) {
      try { const hit = storage?.getItem(key); if (hit) return new Response(hit, { status: 200, headers: { "Content-Type": "application/json" } }); } catch { /* no cache */ }
    }
    let resp;
    for (let attempt = 0; attempt < tries; attempt++) {
      try { resp = await real(input, init); } catch (e) { if (attempt === tries - 1 || init.signal?.aborted) throw e; resp = null; }
      if (resp && resp.status !== 429 && resp.status !== 503) break;
      if (attempt === tries - 1) break;
      await sleep(backoffMs(attempt, resp?.headers.get("Retry-After"), rnd));
    }
    if (!streaming && resp?.status === 200) {
      try { storage?.setItem(key, await resp.clone().text()); } catch { /* too big or full: skip */ }
    }
    return resp;
  };
}
