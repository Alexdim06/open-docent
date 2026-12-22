// Measured evidence for the README. Run after `npm run build`: node qa/evidence.mjs [--live]
// Offline: every record's licence, source and image. --live: asks the museums' own public APIs whether each work
// hung on the 16 test walls is still open access today, and whether title and object id match our record.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { selectWorks, parseRequest } from "../src/docent/js/core.js";
import { prompts } from "./themes.mjs";

const root = new URL("../", import.meta.url);
const data = JSON.parse(readFileSync(new URL("build/docent/data/collection.json", root)));
const records = Array.isArray(data) ? data : data.records;
const HOST = { aic: "www.artic.edu", cma: "clevelandart.org", met: "www.metmuseum.org" };
const host = (u) => { try { const x = new URL(u); return x.protocol === "https:" ? x.hostname : ""; } catch { return ""; } };
const count = (f) => records.filter(f).length;

const out = {
  date: new Date().toISOString().slice(0, 10),
  records: records.length,
  open_licence: count((r) => ["CC0", "Public Domain"].includes(r.license)),
  source_on_museum_site: count((r) => host(r.source_url) === HOST[r.node]),
  image_bundled: count((r) => existsSync(new URL("build/docent/" + r.image, root))),
};
const walls = prompts.map((text) => {
  const p = parseRequest(text);
  return selectWorks(records, p.theme || "art", Math.max(3, Math.min(8, Math.round((p.duration_min || 42) / 7)))).picked;
});
const hung = [...new Map(walls.flat().map((w) => [w.id, records.find((r) => r.id === w.id)])).values()];
Object.assign(out, { walls: walls.length, walls_with_3_museums: walls.filter((w) => new Set(w.map((x) => x.id.split(":")[0])).size === 3).length, works_hung: hung.length });

const norm = (s) => String(s || "").toLowerCase().replace(/<[^>]+>/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
async function ask(r) {
  const id = r.id.split(":")[1];
  const url = { aic: `https://api.artic.edu/api/v1/artworks/${id}?fields=id,title,is_public_domain`, cma: `https://openaccess-api.clevelandart.org/api/artworks/${id}`, met: `https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}` }[r.node];
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const j = await res.json(), d = j.data || j;
  return { open: r.node === "aic" ? d.is_public_domain === true : r.node === "cma" ? d.share_license_status === "CC0" : d.isPublicDomain === true, title: norm(d.title) === norm(r.title) };
}
if (process.argv.includes("--live")) {
  const live = { asked: hung.length, answered: 0, still_open_access: 0, same_title: 0, problems: [] }, queue = [...hung];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let r; (r = queue.shift()); ) try {
      const a = await ask(r); live.answered++; live.still_open_access += a.open; live.same_title += a.title;
      if (!a.open || !a.title) live.problems.push(`${r.id} open=${a.open} title=${a.title}`);
    } catch (e) { live.problems.push(`${r.id} no answer: ${e.message}`); }
  }));
  out.live = live;
  writeFileSync(new URL("qa/evidence.json", root), JSON.stringify(out, null, 2) + "\n");
}
console.log(JSON.stringify(out, null, 2));
const all = [out.open_licence, out.source_on_museum_site, out.image_bundled].every((n) => n === out.records);
process.exitCode = all && out.walls_with_3_museums === out.walls ? 0 : 1;
