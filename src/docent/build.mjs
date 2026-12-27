// Builds the Open Docent site into build/docent.
//   node src/docent/build.mjs [--origins prod.json] [--out build/docent]
// --origins: JSON {aic, cma, met} with each Collection Node's origin (default: origins.json,
// the local-dev origins). The partner URLs in the network and manifest are swapped for them.
import { cp, mkdir, readFile, readdir, rm, writeFile, access } from "node:fs/promises";
import { constants } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { build as bundle } from "esbuild";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const SKILL = join(ROOT, "third_party/agentify-website");
const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const OUT = resolve(ROOT, arg("--out", "build/docent"));
const exists = (p) => access(p).then(() => true, () => false);

const LOCAL = JSON.parse(await readFile(join(HERE, "origins.json"), "utf8"));
const origins = { ...LOCAL, ...JSON.parse(await readFile(resolve(arg("--origins", join(HERE, "origins.json"))), "utf8")) };
for (const k of ["aic", "cma", "met", "docent"]) {
  const u = new URL(origins[k]);
  if (u.origin !== origins[k].replace(/\/$/, "")) throw new Error(`origins.${k} must be a bare origin such as https://aic.example.org, got ${origins[k]}`);
  origins[k] = u.origin;
}

await rm(OUT, { recursive: true, force: true });
await mkdir(join(OUT, "data"), { recursive: true });
for (const f of ["index.html", "styles.css", "favicon.svg", "site.js", "site-actions.js", "js", "bridge", "links.json", "people"]) {
  await cp(join(HERE, f), join(OUT, f), { recursive: true });
}
// The two 3D views and the three.js they share, loaded on demand; the page itself stays unbundled.
await bundle({ entryPoints: [join(HERE, "js/gallery3d.js"), join(HERE, "js/building3d.js")], outdir: join(OUT, "js"), splitting: true, chunkNames: "three-[hash]", allowOverwrite: true, bundle: true, minify: true, format: "esm", legalComments: "inline", logLevel: "warning" });
// The skill's runtime, unchanged (Apache-2.0, LICENSE.txt included).
await cp(join(SKILL, "runtime"), join(OUT, "runtime"), { recursive: true });

// Partner origins: one swap in the network source and the manifest.
const swap = (text) => text.replaceAll(LOCAL.aic, origins.aic).replaceAll(LOCAL.cma, origins.cma).replaceAll(LOCAL.met, origins.met);
await writeFile(join(OUT, "open_docent.hocon"), swap(await readFile(join(HERE, "open_docent.hocon"), "utf8")));
await writeFile(join(OUT, "agent-manifest.json"), swap(await readFile(join(HERE, "agent-manifest.json"), "utf8")));

// The bundled collection: the real node data if dev-data has built it, else the sample.
const real = join(ROOT, "src/data/out/all.json");
const dataDir = (await exists(real)) ? join(ROOT, "src/data/out") : join(HERE, "sample");
const records = JSON.parse(await readFile(await exists(real) ? real : join(HERE, "sample/sample.json"), "utf8"));
for (const r of records) {
  if (!/^(aic|cma|met):\S+$/.test(r.id) || !["CC0", "Public Domain"].includes(r.license) || !r.source_url) throw new Error(`bad record ${r.id}`);
}
await writeFile(join(OUT, "data/collection.json"), JSON.stringify(records));
// Pictures, the larger photographs (fetch_large.mjs; not in git, the site works without them) and the museum's 3D scans.
for (const d of ["img", "large", "models"]) if (await exists(join(dataDir, d))) await cp(join(dataDir, d), join(OUT, d), { recursive: true, mode: constants.COPYFILE_FICLONE });
await cp(join(ROOT, "node_modules/three/examples/jsm/libs/draco/gltf"), join(OUT, "draco"), { recursive: true });

// Web-optimised art (assets-src/, tracked): copied as-is. Missing files change nothing.
const ART = join(HERE, "assets-src");
if (await exists(ART)) await cp(ART, join(OUT, "assets"), { recursive: true });
const ogFile = (await exists(join(OUT, "assets/og.jpg"))) ? "og.jpg" : null;
const page = await readFile(join(OUT, "index.html"), "utf8");
const ogImg = `${origins.docent}/assets/${ogFile}`;
await writeFile(join(OUT, "index.html"), page.replace("<!--og-->", [
  `<meta property="og:type" content="website">`, `<meta property="og:title" content="Open Docent">`,
  `<meta property="og:description" content="Plan a lesson or museum visit across three open museum collections.">`,
  `<meta property="og:url" content="${origins.docent}/">`,
  ...(ogFile ? [`<meta property="og:image" content="${ogImg}">`, `<meta property="og:image:width" content="1200">`, `<meta property="og:image:height" content="630">`, `<meta name="twitter:card" content="summary_large_image">`, `<meta name="twitter:image" content="${ogImg}">`] : [`<meta name="twitter:card" content="summary">`]),
].join("\n  ")));

// Cloudflare Pages headers, as the Collection Nodes use: CORS on the public agent files.
const cors = ["/agent-manifest.json", "/open_docent.network.json", "/links.json", "/agent-mcp.json", "/.well-known/nsdeploy.json", "/.well-known/nsdeploy-agent.json", "/.well-known/ai-catalog.json"];
await writeFile(join(OUT, "_headers"), cors.map((p) => `${p}\n  Access-Control-Allow-Origin: *\n  Content-Type: application/json; charset=utf-8\n`).join("")
  + "/runtime/sandbox-worker.js\n  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'\n"
  + "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n");

const net = [join(SKILL, "scripts/build_network.mjs"), join(OUT, "open_docent.hocon"), "--manifest", join(OUT, "agent-manifest.json")];
execFileSync(process.execPath, net, { stdio: "inherit" });
execFileSync(process.execPath, [...net, "--check"], { stdio: "inherit" });

// The four agent sites in one AI Catalog (https://ai-catalog.io, v0.9), so other agents can find them.
const host = new URL(origins.docent).hostname;
const entry = (name, origin, displayName, description) => ({ identifier: `urn:air:${host}:${name}`, displayName, type: "application/json", url: `${origin}/agent-manifest.json`, description });
const nodes = await Promise.all(["aic", "cma", "met"].map(async (k) => {
  const c = JSON.parse(await readFile(join(ROOT, `src/nodes/${k}/config.json`), "utf8"));
  return entry(k, origins[k], c.name, `Finds and explains open-access artworks (${c.museum}). Unofficial open-data node; shares three read-only actions with other sites.`);
}));
const own = JSON.parse(await readFile(join(OUT, "agent-manifest.json"), "utf8"));
await mkdir(join(OUT, ".well-known"), { recursive: true });
await writeFile(join(OUT, ".well-known/ai-catalog.json"), JSON.stringify({
  specVersion: "0.9",
  host: { displayName: "Open Docent", identifier: host, documentationUrl: "https://github.com/Alexdim06/open-docent" },
  entries: [entry("docent", origins.docent, own.brand, `${own.networks[0].description} Shares two read-only actions with other sites: suggest_exhibition and check_work.`), ...nodes],
}, null, 2) + "\n");
console.log(`\nOpen Docent built in ${OUT}: ${records.length} works from ${dataDir === join(HERE, "sample") ? "the sample" : "src/data/out"}; partners ${origins.aic}, ${origins.cma}, ${origins.met}.`);
