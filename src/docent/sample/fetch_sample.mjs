// One-off: builds sample/sample.json + sample/img/ from the three museums' public open-access
// APIs (no key). Used only when src/data/out/all.json does not exist yet.
//   node src/docent/sample/fetch_sample.mjs
import { writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const THEMES = ["water", "portrait", "horse", "sea", "Japan", "music", "city", "Egypt"];
const UA = { "User-Agent": "open-docent-sample/1.0" };
const json = async (url) => { const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); };
const clip = (s) => (s ? String(s).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim().slice(0, 600) : null);
const year = (n) => (Number.isInteger(n) ? n : null);

async function aic(q) {
  const f = "id,title,artist_title,date_display,date_start,date_end,place_of_origin,medium_display,classification_title,dimensions,image_id,term_titles,credit_line,is_public_domain";
  const d = await json(`https://api.artic.edu/api/v1/artworks/search?q=${encodeURIComponent(q)}&query[term][is_public_domain]=true&limit=6&fields=${f}`);
  const a = d.data.find((x) => x.image_id && x.is_public_domain);
  if (!a) return null;
  return [{
    id: `aic:${a.id}`, node: "aic", title: a.title, artist: a.artist_title || "Unknown", date: a.date_display || "",
    year_start: year(a.date_start), year_end: year(a.date_end), culture: a.place_of_origin || null,
    medium: a.medium_display || null, classification: a.classification_title || null, dimensions: a.dimensions || null,
    description: null, // AIC descriptions are CC BY, not CC0: left out.
    tags: (a.term_titles || []).map((t) => t.toLowerCase()).slice(0, 12),
    image: `img/aic-${a.id}.jpg`, image_full: `https://www.artic.edu/iiif/2/${a.image_id}/full/843,/0/default.jpg`,
    license: "CC0", credit: a.credit_line || null, source_url: `https://www.artic.edu/artworks/${a.id}`,
  }, `https://www.artic.edu/iiif/2/${a.image_id}/full/600,/0/default.jpg`];
}

async function cma(q) {
  const d = await json(`https://openaccess-api.clevelandart.org/api/artworks/?q=${encodeURIComponent(q)}&cc0=1&has_image=1&limit=6`);
  const a = d.data.find((x) => x.images?.web?.url && x.share_license_status === "CC0");
  if (!a) return null;
  const creator = a.creators?.[0]?.description || "Unknown";
  return [{
    id: `cma:${a.id}`, node: "cma", title: a.title, artist: creator.replace(/\s*\(.*\)\s*$/, "") || "Unknown", date: a.creation_date || "",
    year_start: year(a.creation_date_earliest), year_end: year(a.creation_date_latest), culture: a.culture?.[0] || null,
    medium: a.technique || null, classification: a.type ? a.type.toLowerCase() : null, dimensions: a.measurements || null,
    description: clip(a.wall_description || a.description), tags: [],
    image: `img/cma-${a.id}.jpg`, image_full: a.images?.print?.url || a.images.web.url,
    license: "CC0", credit: a.creditline || null, source_url: a.url,
  }, a.images.web.url];
}

async function met(q) {
  const s = await json(`https://collectionapi.metmuseum.org/public/collection/v1.1/search?hasImages=true&limit=8&q=${encodeURIComponent(q)}`);
  for (const id of (s.objectIDs || []).slice(0, 8)) {
    const a = await json(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`);
    if (!a.isPublicDomain || !a.primaryImageSmall) continue;
    return [{
      id: `met:${a.objectID}`, node: "met", title: a.title, artist: a.artistDisplayName || "Unknown", date: a.objectDate || "",
      year_start: year(a.objectBeginDate), year_end: year(a.objectEndDate), culture: a.culture || null,
      medium: a.medium || null, classification: a.classification ? a.classification.toLowerCase() : null, dimensions: a.dimensions || null,
      description: null, tags: (a.tags || []).map((t) => t.term.toLowerCase()),
      image: `img/met-${a.objectID}.jpg`, image_full: a.primaryImage || null,
      license: "Public Domain", credit: a.creditLine || null, source_url: a.objectURL,
    }, a.primaryImageSmall];
  }
  return null;
}

await mkdir(join(HERE, "img"), { recursive: true });
const out = [];
for (const theme of THEMES) {
  for (const get of [aic, cma, met]) {
    try {
      const hit = await get(theme);
      if (!hit || out.some((r) => r.id === hit[0].id)) continue;
      const img = await fetch(hit[1], { headers: UA });
      // shortcut: AIC's image CDN answers scripts with a Cloudflare challenge, so AIC sample records ship without a thumbnail (the page shows a placeholder).
      if (img.ok) await writeFile(join(HERE, hit[0].image), Buffer.from(await img.arrayBuffer()));
      else console.warn("no image", img.status, hit[0].id);
      out.push(hit[0]);
      console.log(theme, hit[0].id, hit[0].title.slice(0, 60));
    } catch (e) { console.warn(theme, get.name, e.message); }
  }
}
await writeFile(join(HERE, "sample.json"), JSON.stringify(out, null, 1) + "\n");
console.log(out.length, "records");
