// The landing flow: topic -> agent network -> wall -> handout preview, plus the theme toggle and
// optional art assets. The network shows real state: the nodes light up from the works that are
// actually on the wall (local plan result, or the docent's plan) and from the runtime's own
// consent cards when the AI path is on. Only the pacing between steps is presentational.
import { App } from "./docent.js";
import { NODES, parseRequest, defaultQuestions } from "./core.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ORDER = ["aic", "cma", "met"];
const NAME = { aic: "Chicago", cma: "Cleveland", met: "The Met" };
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, reduced() ? 0 : ms));
const STATE_TEXT = { idle: "idle", asking: "waiting for your approval", searching: "searching", none: "nothing matched" };

let hooks = { aiOn: () => false, sendAI: () => {} };
let busy = false;
let topic = "water";

function setNode(node, state, count = 0) {
  for (const el of $$(`.node[data-node="${node}"], .edge[data-node="${node}"], .glyph[data-node="${node}"]`, $("#net"))) el.dataset.state = state;
  const works = `${count} work${count === 1 ? "" : "s"}`;
  const sub = $(`.node[data-node="${node}"] .sub`);
  if (sub) sub.textContent = state === "done" ? works : "";
  const li = $(`.net-legend [data-node="${node}"]`);
  li.dataset.state = state;
  $(".st", li).textContent = state === "done" ? works : STATE_TEXT[state];
}
const resetNodes = () => ORDER.forEach((n) => setNode(n, "idle"));
const status = (t) => { $("#flow-status").textContent = t; };

function counts() {
  const c = { aic: 0, cma: 0, met: 0 };
  for (const w of App.page.ex.state.works) c[w.id.split(":")[0]]++;
  return c;
}

/** Wall thumbnails and the handout preview, from the page's real state. */
function renderResult() {
  const s = App.page.ex.state, box = $("#flow-result");
  box.hidden = !s.works.length;
  if (!s.works.length) return;
  $("#flow-wall").innerHTML = s.works.slice(0, 8).map((w, i) => {
    const r = App.page.record(w.id);
    const alt = `${r.title}, ${r.artist && r.artist !== "Unknown" ? `by ${r.artist}, ` : ""}${r.date}`;
    return `<li class="fw-${esc(r.node)}" style="--i:${i}"><img src="${esc(r.image)}" alt="${esc(alt)}" loading="lazy" decoding="async" onerror="this.parentNode.classList.add('noimg');this.remove()"></li>`;
  }).join("");
  const h = s.handout, b = s.brief;
  $("#fh-title").textContent = b.title || "Untitled exhibition";
  $("#fh-brief").textContent = [b.audience, b.duration_min ? `${b.duration_min} minutes` : ""].filter(Boolean).join(" · ");
  $("#fh-intro").textContent = h ? h.intro : "Make a handout from the wall below.";
  const qs = $("#fh-qs");
  qs.replaceChildren();
  if (h) s.works.slice(0, 2).forEach((w, i) => {
    const q = (h.questions[w.id] || defaultQuestions(App.page.record(w.id), h.level, i))[0];
    if (q) { const li = document.createElement("li"); li.textContent = `${i + 1}. ${q}`; qs.append(li); }
  });
}

/** Light the nodes from the wall as it is. */
function syncNodes() {
  const c = counts();
  if (Object.values(c).some(Boolean)) ORDER.forEach((n) => setNode(n, c[n] ? "done" : "none", c[n]));
}

export async function runFlow(text) {
  if (busy) return;
  busy = true;
  $("#plan-go").disabled = true;
  try {
    resetNodes();
    if (hooks.aiOn()) {
      status("Sent to the docent. Each museum node asks for your approval first; watch the nodes as you answer.");
      hooks.sendAI(text);
      return;
    }
    status("Local mode: the docent is reading the bundled copy of each museum. No key, no model call.");
    $("#flow-result").hidden = true;
    ORDER.forEach((n) => setNode(n, "searching"));
    await sleep(500);
    const p = parseRequest(text);
    const theme = p.theme || "art";
    const res = App.page.planExhibition({ theme, audience: p.audience, duration_min: p.duration_min, title: `${theme.charAt(0).toUpperCase() + theme.slice(1)} in art` });
    if (!res.ok) { ORDER.forEach((n) => setNode(n, "none")); status(res.reason); return; }
    App.page.makeHandout({ level: p.level });
    const c = counts();
    for (const n of ORDER) { await sleep(380); setNode(n, c[n] ? "done" : "none", c[n]); }
    status(`${App.page.ex.state.works.length} works from ${ORDER.filter((n) => c[n]).length} museums are on the wall, with a handout (local mode). Undo is on the wall.`);
    renderResult();
    const box = $("#flow-result");
    box.classList.remove("reveal");
    void box.offsetWidth;
    box.classList.add("reveal");
    $("#plan-note").textContent = "";
  } finally { busy = false; $("#plan-go").disabled = false; }
}

/** Real consent cards from the runtime: a card with open buttons = that node waits for approval. */
function watchConsent() {
  const msgs = $("#ns-msgs");
  if (!msgs) return;
  const match = (card) => ORDER.find((n) => new RegExp(`${NODES[n].short}|${NODES[n].museum}|${NAME[n]}`, "i").test(card.textContent));
  const open = new Map();
  new MutationObserver(() => {
    for (const card of $$(".ns-consent", msgs)) {
      if (open.has(card) || !$(".ns-consent-actions", card)) continue;
      const n = match(card);
      open.set(card, n);
      if (n) { setNode(n, "asking"); status(`${NAME[n]} asks for your approval. Answer the card in the chat.`); }
    }
    for (const [card, n] of open) {
      if (card.isConnected && $(".ns-consent-actions", card)) continue;
      open.delete(card);
      if (n && $(`.node[data-node="${n}"]`).dataset.state === "asking") setNode(n, "searching");
    }
  }).observe(msgs, { childList: true, subtree: true });
}

/** Optional art from assets/ (manifest written by the build). Missing files change nothing. */
async function assets() {
  let files = [];
  try { files = (await (await fetch(new URL("../assets/manifest.json", import.meta.url))).json()).files || []; } catch { return; }
  const url = (base) => { const f = files.find((x) => x.replace(/\.\w+$/, "") === base); return f ? new URL("../assets/" + f, import.meta.url).href : null; };
  const css = (k, v) => { if (v) document.documentElement.style.setProperty(k, `url("${v}")`); };
  css("--asset-hero", url("hero")); css("--asset-grain", url("grain")); css("--asset-empty", url("empty-state"));
  for (const n of ORDER) { const u = url(`emblem-${n}`), im = $(`.node[data-node="${n}"] .emblem`); if (u && im) im.setAttribute("href", u); }
  for (const el of $$(".ico[data-icon]")) { const u = url(`icon-${el.dataset.icon}`); if (u) { el.style.backgroundImage = `url("${u}")`; el.classList.add("has"); } }
  const fav = url("icon");
  if (fav) {
    $$('link[rel="icon"]').forEach((l) => l.replaceWith());
    document.head.insertAdjacentHTML("beforeend", `<link rel="icon" type="image/png" href="${fav}">`);
  }
}

function theme() {
  const btn = $("#theme-toggle");
  const cur = () => document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const label = () => { btn.textContent = cur() === "dark" ? "Light theme" : "Dark theme"; btn.setAttribute("aria-label", `Switch to the ${cur() === "dark" ? "light" : "dark"} theme`); };
  btn.addEventListener("click", () => {
    const next = cur() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("open-docent:theme", next); } catch { /* not persisted */ }
    label();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", label);
  label();
}

/** The honest mode label. */
export function syncMode() {
  $("#mode-label").textContent = hooks.aiOn()
    ? "AI mode: your key, your model. You approve a card before each museum is asked."
    : "Local mode: bundled copy of the data, no key, no model call.";
}

/** @param {{aiOn: () => boolean, sendAI: (text: string) => void}} h  AI-path hooks from site.js. */
export function initFlow(h) {
  hooks = h;
  theme();
  assets();
  watchConsent();
  syncMode();
  document.addEventListener("docent:render", () => { if (!busy) { syncNodes(); renderResult(); } });
  $("#plan-go").addEventListener("click", () => runFlow($(`#topics [data-topic="${topic}"]`).dataset.prompt));
  $("#topics").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-topic]");
    if (!b) return;
    topic = b.dataset.topic;
    $$("#topics button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    runFlow(b.dataset.prompt);
  });
  syncNodes();
  renderResult();
}
