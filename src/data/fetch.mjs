#!/usr/bin/env node
// Static snapshot of open-access (CC0 / public-domain) artworks from AIC, CMA and The Met.
// Usage: node src/data/fetch.mjs [--node aic|cma|met] [--per-theme N]
import { mkdir, writeFile, readFile, readdir, stat, unlink, rename } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRecord } from './validate.mjs';
import { normClass } from './norm.mjs';

const run = promisify(execFile);
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const IMG = join(OUT, 'img');
const args = process.argv.slice(2);
const arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const PER_THEME = Number(arg('--per-theme', 22));
const NODES = arg('--node') ? [arg('--node')] : ['aic', 'cma', 'met'];
const MAX = 400, MIN = 250;

// Theme -> search queries (tried in order until the theme has PER_THEME new records).
const THEMES = {
  light: ['light', 'sunlight', 'candle'],
  water: ['water', 'river', 'pond'],
  portrait: ['portrait'],
  animals: ['animal', 'horse', 'bird', 'dog'],
  city: ['city', 'street', 'paris'],
  war: ['battle', 'war', 'soldier'],
  music: ['music', 'musician', 'guitar', 'flute'],
  mythology: ['mythology', 'venus', 'hercules', 'apollo'],
  'everyday life': ['genre scene', 'market', 'peasant', 'kitchen'],
  landscape: ['landscape'],
  'the sea': ['sea', 'seascape', 'ship', 'harbor'],
  'women artists': ['Mary Cassatt', 'Berthe Morisot', 'Rosa Bonheur', 'Julia Margaret Cameron', 'Vigée Le Brun', 'Rachel Ruysch', 'Käthe Kollwitz', 'Angelica Kauffman'],
  japan: ['Japan', 'ukiyo-e', 'Hokusai', 'Hiroshige'],
  'ancient egypt': ['Egypt', 'Egyptian'],
  renaissance: ['Renaissance', 'Dürer', 'Italian 15th century'],
  impressionism: ['Impressionism', 'Monet', 'Pissarro', 'Degas', 'Renoir'],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, { headers = {}, json = true, tries = 5, retry403 = false, base = 1000 } = {}) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'open-docent-hackathon (static snapshot)', ...headers } });
      if (res.ok) return json ? res.json() : Buffer.from(await res.arrayBuffer());
      if (res.status !== 429 && res.status < 500 && !(retry403 && res.status === 403)) throw Object.assign(new Error(`HTTP ${res.status} ${url}`), { fatal: true });
      throw new Error(`HTTP ${res.status} ${url}`);
    } catch (e) {
      if (e.fatal || i >= tries - 1) throw e;
      await sleep(base * 2 ** i); // backoff base x 1,2,4,8
    }
  }
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
export function plain(html, max = 600) {
  if (!html) return null;
  let s = String(html).replace(/<[^>]*>/g, ' ')
    .replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#'
      ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
      : ENT[e.toLowerCase()] ?? m)
    .replace(/<[^>]*>/g, ' ') // again: decoded entities can form tags
    .replace(/\s+/g, ' ').trim();
  if (!s) return null;
  if (s.length > max) s = s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
  return s;
}
const str = (v) => (v == null || v === '' ? null : String(v).trim() || null);
const int = (v) => (Number.isInteger(Number(v)) && v !== null && v !== '' ? Number(v) : null);
const tagset = (...lists) => [...new Set(lists.flat().filter(Boolean).map((t) => String(t).toLowerCase().trim()).filter(Boolean))].slice(0, 15);
function cls(c) {
  return str(c)?.split('|')[0].toLowerCase() ?? null; // raw term; normClass() maps it below
}

// ---------- adapters: search(query, limit) -> [raw], map(raw) -> {record, imgUrl} | null ----------
const AIC_H = { 'AIC-User-Agent': 'open-docent-hackathon' };
const AIC_FIELDS = 'id,title,artist_display,artist_title,date_display,date_start,date_end,place_of_origin,medium_display,classification_title,artwork_type_title,dimensions,description,short_description,subject_titles,style_titles,theme_titles,image_id,credit_line,is_public_domain';
const MET_OPT = { retry403: true, base: 15000, tries: 4 };
// AIC licenses its `description` text CC BY 4.0 (everything else CC0), so every aic record carries the attribution.
export const AIC_DESC_CREDIT = 'Description: Art Institute of Chicago, CC BY 4.0';
const aicCredit = (line) => [str(line) && `Art Institute of Chicago, ${line}`.replace(/\.+$/, ""), AIC_DESC_CREDIT].filter(Boolean).join('. ');
export const adapters = {
  aic: {
    delay: 1100, // API limit is 60 req/min
    async search(q, limit) {
      const u = `https://api.artic.edu/api/v1/artworks/search?q=${encodeURIComponent(q)}&query[term][is_public_domain]=true&limit=${limit}&fields=${AIC_FIELDS}`;
      return (await get(u, { headers: AIC_H })).data;
    },
    map(a) {
      if (!a.is_public_domain || !a.image_id) return null;
      return {
        imgUrl: `https://www.artic.edu/iiif/2/${a.image_id}/full/600,/0/default.jpg`,
        record: {
          id: `aic:${a.id}`, node: 'aic', title: str(a.title) ?? 'Untitled',
          artist: str(a.artist_title) ?? str(a.artist_display?.split('\n')[0]) ?? 'Unknown',
          date: str(a.date_display) ?? 'Undated', year_start: int(a.date_start), year_end: int(a.date_end),
          culture: str(a.place_of_origin), medium: str(a.medium_display),
          classification: cls(a.artwork_type_title ?? a.classification_title), dimensions: str(a.dimensions),
          description: plain(a.description ?? a.short_description),
          tags: tagset(a.subject_titles, a.style_titles, a.theme_titles),
          image: `img/aic-${a.id}.jpg`,
          image_full: `https://www.artic.edu/iiif/2/${a.image_id}/full/843,/0/default.jpg`,
          license: 'Public Domain', credit: aicCredit(a.credit_line),
          source_url: `https://www.artic.edu/artworks/${a.id}`,
        },
      };
    },
  },
  cma: {
    delay: 300,
    async search(q, limit) {
      const u = `https://openaccess-api.clevelandart.org/api/artworks/?cc0=1&has_image=1&limit=${limit}&q=${encodeURIComponent(q)}`;
      return (await get(u)).data;
    },
    map(a) {
      const web = a.images?.web?.url;
      if (a.share_license_status !== 'CC0' || !web) return null;
      const artist = a.creators?.[0]?.description?.replace(/\s*\(.*$/, '');
      return {
        imgUrl: web,
        record: {
          id: `cma:${a.id}`, node: 'cma', title: str(a.title) ?? 'Untitled', artist: str(artist) ?? 'Unknown',
          date: str(a.creation_date) ?? 'Undated', year_start: int(a.creation_date_earliest), year_end: int(a.creation_date_latest),
          culture: str(a.culture?.[0]), medium: str(a.technique), classification: cls(a.type),
          dimensions: str(a.measurements), description: plain(a.description ?? a.did_you_know),
          tags: tagset(a.department, a.collection, a.artists_tags?.includes('female') ? 'women artists' : null),
          image: `img/cma-${a.id}.jpg`, image_full: a.images?.print?.url ?? web, license: 'CC0',
          credit: str(a.creditline) && `The Cleveland Museum of Art, ${a.creditline}`,
          source_url: str(a.url) ?? `https://clevelandart.org/art/${a.accession_number}`,
        },
      };
    },
  },
  met: {
    delay: 1000,
    // v1/search is retired (410); v1.1/search takes q, hasImages, offset, limit and returns ids only.
    // The Met's bot protection answers 403 after a burst (~60 fast requests), so: 1 req/s and 403 = back off 15 s+.
    async search(q, limit) {
      const s = await get(`https://collectionapi.metmuseum.org/public/collection/v1.1/search?q=${encodeURIComponent(q)}&hasImages=true&offset=0&limit=${limit * 3}`, MET_OPT);
      const out = [];
      for (const id of s.objectIDs ?? []) {
        if (out.length >= limit) break;
        await sleep(1000);
        const o = await get(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`, MET_OPT).catch(() => null);
        if (o?.isPublicDomain && o.primaryImageSmall) out.push(o);
      }
      return out;
    },
    map(o) {
      return {
        imgUrl: o.primaryImageSmall,
        record: {
          id: `met:${o.objectID}`, node: 'met', title: str(o.title) ?? 'Untitled', artist: str(o.artistDisplayName) ?? 'Unknown',
          date: str(o.objectDate) ?? 'Undated', year_start: int(o.objectBeginDate), year_end: int(o.objectEndDate),
          culture: str(o.culture) ?? str(o.period) ?? str(o.dynasty), medium: str(o.medium),
          classification: cls(o.classification) ?? cls(o.objectName), dimensions: str(o.dimensions),
          description: null, // the Met open API has no descriptive text
          tags: tagset((o.tags ?? []).map((t) => t.term), o.department),
          image: `img/met-${o.objectID}.jpg`, image_full: str(o.primaryImage), license: 'CC0',
          credit: str(o.creditLine) && `The Metropolitan Museum of Art, ${o.creditLine}`,
          source_url: str(o.objectURL) ?? `https://www.metmuseum.org/art/collection/search/${o.objectID}`,
        },
      };
    },
  },
};

// Download, shrink to <=600px and recompress with built-in macOS sips; returns false if the image fails.
async function thumb(url, file, headers) {
  const tmp = file + '.tmp';
  try {
    await writeFile(tmp, await get(url, { json: false, headers, tries: 3 }));
    for (const q of [60, 45, 30]) {
      await run('sips', ['-Z', '600', '-s', 'format', 'jpeg', '-s', 'formatOptions', String(q), tmp, '--out', file]);
      if ((await stat(file)).size <= 60_000) break;
    }
    return true;
  } catch (e) {
    console.warn(`  image failed: ${url} (${e.message})`);
    await unlink(file).catch(() => {});
    return false;
  } finally {
    await unlink(tmp).catch(() => {});
  }
}

async function pool(items, n, fn) {
  const res = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; res[k] = await fn(items[k]); } }));
  return res;
}

// Keep the first record of each title+artist+date within one museum.
// Unknown/empty artist is not an identity: such records are keyed by id (never merged by title).
export function dedupe(records) {
  const seen = new Set();
  return records.filter((r) => {
    const a = String(r.artist ?? '').trim().toLowerCase();
    const k = !a || a === 'unknown' ? `id|${r.id}` : `${r.title}|${a}|${r.date ?? ''}`.trim().toLowerCase();
    return !seen.has(k) && seen.add(k);
  });
}

async function fetchNode(node) {
  const ad = adapters[node];
  const byId = new Map(); // id -> {record, imgUrl}
  for (const [theme, queries] of Object.entries(THEMES)) {
    let added = 0;
    for (const q of queries) {
      if (added >= PER_THEME) break;
      let raws = [];
      try { raws = await ad.search(q, Math.max(PER_THEME, 20)); } catch (e) { console.warn(`  search failed ${node} "${q}": ${e.message}`); }
      await sleep(ad.delay);
      for (const raw of raws) {
        const m = ad.map(raw);
        if (!m) continue;
        const have = byId.get(m.record.id);
        if (have) { have.record.tags = tagset(theme, have.record.tags); continue; }
        if (added >= PER_THEME) continue;
        m.record.tags = tagset(theme, m.record.tags);
        byId.set(m.record.id, m); added++;
      }
    }
    console.log(`${node} ${theme}: +${added} (total ${byId.size})`);
  }
  let cands = [...byId.values()];
  console.log(`${node}: downloading ${cands.length} images`);
  const ok = await pool(cands, 4, (m) => thumb(m.imgUrl, join(OUT, m.record.image), node === 'aic' ? AIC_H : {}));
  let records = dedupe(cands.filter((_, i) => ok[i]).map((m) => ({ ...m.record, classification_raw: m.record.classification, classification: normClass(m.record.classification) }))).slice(0, MAX);
  // Drop images no longer referenced by this node (re-runs).
  const keep = new Set(records.map((r) => r.image.slice(4)));
  for (const f of await readdir(IMG)) if (f.startsWith(`${node}-`) && !keep.has(f)) await unlink(join(IMG, f));
  const bad = records.flatMap((r) => validateRecord(r).map((e) => `${r.id}: ${e}`));
  if (bad.length) throw new Error(`invalid records:\n${bad.join('\n')}`);
  if (records.length < MIN) console.warn(`WARNING ${node}: only ${records.length} records (< ${MIN}); raise --per-theme`);
  await writeFile(join(OUT, `${node}.json.tmp`), JSON.stringify(records, null, 1));
  await rename(join(OUT, `${node}.json.tmp`), join(OUT, `${node}.json`));
  console.log(`${node}: wrote ${records.length} records`);
}

export async function combine() {
  const all = [];
  for (const n of ['aic', 'cma', 'met']) all.push(...JSON.parse(await readFile(join(OUT, `${n}.json`), 'utf8').catch(() => '[]')));
  const count = (f) => all.reduce((acc, r) => { for (const k of [f(r)].flat()) acc[k] = (acc[k] ?? 0) + 1; return acc; }, {});
  const per_theme = {};
  for (const t of Object.keys(THEMES)) per_theme[t] = count((r) => (r.tags.includes(t) ? r.node : []));
  let bytes = 0;
  for (const f of await readdir(IMG)) bytes += (await stat(join(IMG, f))).size;
  const stats = {
    generated: new Date().toISOString(), total: all.length, image_bytes: bytes,
    per_node: count((r) => r.node), per_classification: count((r) => r.classification ?? 'unknown'), per_theme,
  };
  await writeFile(join(OUT, 'all.json'), JSON.stringify(all));
  await writeFile(join(OUT, 'stats.json'), JSON.stringify(stats, null, 1));
  console.log(`all.json: ${all.length} records, images ${(bytes / 1e6).toFixed(1)} MB`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mkdir(IMG, { recursive: true });
  for (const n of NODES) {
    if (!adapters[n]) throw new Error(`unknown node ${n}`);
    await fetchNode(n);
  }
  await combine();
}
