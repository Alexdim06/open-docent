// The no-key plan asks the three museum sites, live: each answers from its own origin through the official
// action bridge. No model is involved. A site gets search words and years, never the visitor's sentence.
import { asksStatue, expandTheme, ERAS } from "./core.js";

const MAX_QUESTIONS = 8;
const AGES = [[-10000, 0], [1, 900], [901, 1300], [1301, 1500], [1501, 1700], [1701, 1870], [1871, 2100]];
const LONG = [[-10000, 1500], [1501, 1750], [1751, 1880], [1881, 2100]];
const sites = new Map();

/** The searches a theme becomes: all its words together, then each word, then related words. */
export function questionsFor(theme, count = 6) {
  const { terms, extra, groups, eras } = expandTheme(theme);
  const words = terms.filter((t) => !ERAS[t]);
  if (asksStatue(terms)) { // a kind of work, not a word: ask for the sculptures of each time, so that every age is there
    const what = groups.filter((g) => !asksStatue([g[0]])).flatMap((g) => g.slice(0, 7));
    return (what.length ? what.map((query) => ({ query })) : eras.length ? [{ year_from: Math.max(-10000, ERAS[eras[0]][0]), year_to: ERAS[eras[0]][1] }]
      : [{ query: "statue" }, ...AGES.map(([year_from, year_to]) => ({ year_from, year_to }))]).slice(0, MAX_QUESTIONS).map((q) => ({ classification: "sculpture", ...q, limit: 6 }));
  }
  const years = eras.length ? { year_from: Math.max(-10000, ERAS[eras[0]][0]), year_to: ERAS[eras[0]][1] } : {};
  // Two ideas ("portraits of women"): related words are asked together with the other idea.
  const pairs = groups.length > 1 ? groups.flatMap((g, i) => g.slice(1, 4).map((w) => [w, ...words.filter((_, j) => j !== i)].join(" "))) : extra;
  const queries = [...new Set([words.join(" "), ...pairs, ...words])].filter((q) => q || eras.length);
  if (!queries.length) queries.push(""); // "art": nothing to search for, so the site shows its first works
  const list = queries.slice(0, MAX_QUESTIONS).map((q) => ({ ...(q && { query: q }), ...years, limit: 6 }));
  // A site sends six works at most. For a long lesson the first question is asked again for each time.
  if (count > 8 && !eras.length && queries[0]) list.push(...LONG.map(([year_from, year_to]) => ({ query: queries[0], year_from, year_to, limit: 6 })));
  return list;
}

/** Keep only answers that agree with the open record: a site cannot rename a work, relabel its licence or speak for another museum. */
export function checkAnswers(node, results, byId) {
  const good = [], bad = [];
  for (const x of Array.isArray(results) ? results.slice(0, 6) : []) {
    const r = byId.get(x?.id);
    (r && r.node === node && r.title === x.title && r.license === x.license ? good : bad).push(r && r.node === node ? r.id : String(x?.id ?? "").slice(0, 40));
  }
  return { good, bad };
}

async function peers() {
  if (!sites.size) {
    const { allowed_peers: list } = await (await fetch(new URL("../agent-manifest.json", import.meta.url))).json();
    ["aic", "cma", "met"].forEach((n, i) => sites.set(n, list[i]));
  }
  return sites;
}
export const siteOf = async (node) => new URL((await peers()).get(node)).host;

const LINGO = "https://lingo-bridge-271272218381.us-central1.run.app/";
/** Another team's site answers from its own bridge which languages it speaks. It gets nothing from the lesson. */
export async function askLanguages(limit = 12000) {
  const t0 = performance.now();
  let client;
  try {
    const value = await within((async () => {
      const { ActionBridgeClient } = await import("../runtime/action-transport.js");
      client = new ActionBridgeClient(new URL("bridge/action-bridge.html", LINGO).href, "Lingo Bridge");
      await client.connect();
      return client.request("execute", { name: "get_supported_languages", args: {}, requestId: crypto.randomUUID(), slyData: {} });
    })(), limit);
    return { codes: (value?.supportedLanguages ?? []).map((l) => String(l?.code)), ms: performance.now() - t0, host: new URL(LINGO).host };
  } finally { client?.dispose(); }
}

const within = (promise, ms) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error("no answer in time")), ms))]);

/**
 * Ask the museums at the same time.
 *
 * :param tell: Called with (node, {type: "ask" | "answer" | "end" | "fail", ...}) as things really happen.
 * :return: {node: {ok, ids, bad, asked, ms}}. A museum that fails has ok = false and the others go on.
 */
export async function askMuseums({ theme, count, nodes, byId, tell = () => {}, limit = 9000 }) {
  const { ActionBridgeClient } = await import("../runtime/action-transport.js");
  const list = questionsFor(theme, count), at = await peers(), out = {};
  await Promise.all(nodes.map(async (node) => {
    const t0 = performance.now(), ids = new Set(), bad = [];
    let client, asked = 0;
    try {
      await within((async () => {
        const base = `${at.get(node)}/`;
        const manifest = await (await fetch(`${base}agent-manifest.json`)).json();
        const url = new URL(manifest.actions.bridge, base);
        if (url.origin !== new URL(base).origin) throw new Error("bridge on another origin");
        client = new ActionBridgeClient(url.href, manifest.brand);
        await client.connect();
        for (const args of list) {
          tell(node, { type: "ask", args });
          const t = performance.now();
          const value = await client.request("execute", { name: "search_collection", args, requestId: crypto.randomUUID(), slyData: {} });
          const c = checkAnswers(node, value?.results, byId);
          c.good.forEach((id) => ids.add(id)); bad.push(...c.bad); asked++;
          tell(node, { type: "answer", args, total: Number(value?.total) || 0, ids: c.good, bad: c.bad, ms: performance.now() - t });
        }
      })(), limit);
      out[node] = { ok: true, ids: [...ids], bad, asked, ms: performance.now() - t0 };
      tell(node, { type: "end", ...out[node] });
    } catch (error) {
      out[node] = { ok: false, ids: [], bad, asked, ms: performance.now() - t0, why: String(error.message || error) };
      tell(node, { type: "fail", ...out[node] });
    } finally { client?.dispose(); }
  }));
  return out;
}
