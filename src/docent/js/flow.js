// The landing flow: topic -> agent network -> wall -> handout preview, plus the theme toggle and
// optional art assets. The network shows real state: the nodes light up from the works that are
// actually on the wall (local plan result, or the docent's plan) and from the runtime's own
// consent cards when the AI path is on. Only the pacing between steps is presentational.
import { App } from "./docent.js";
import { NODES, parseRequest, notEnglish, wantedWorks, selectWorks } from "./core.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ORDER = ["aic", "cma", "met"];
const NAME = { aic: "Chicago", cma: "Cleveland", met: "The Met" };
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, reduced() ? 0 : ms));
const STATE_TEXT = { idle: "idle", asking: "waiting for your approval", searching: "searching", none: "nothing matched", left: "left out" };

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
  const btn = $("button", li);
  btn.textContent = state === "left" ? "Ask again" : "Leave out";
  btn.setAttribute("aria-label", `${btn.textContent}: ${NAME[node]}`);
}
const left = () => App.page.ex.state.left_out;
const resetNodes = () => ORDER.forEach((n) => setNode(n, left().includes(n) ? "left" : "idle"));
const status = (t) => { $("#flow-status").textContent = t; };

function counts() {
  const c = { aic: 0, cma: 0, met: 0 };
  for (const w of App.page.ex.state.works) c[w.id.split(":")[0]]++;
  return c;
}

const shown = new Set();

/** Up to 5 works, spread across the museums (one each first), kept in route order. */
function pick(works) {
  const out = [], seen = new Set();
  for (const w of works) { const n = w.id.split(":")[0]; if (!seen.has(n)) { seen.add(n); out.push(w); } }
  for (const w of works) if (out.length < 5 && !out.includes(w)) out.push(w);
  return out.slice(0, 5).sort((x, y) => works.indexOf(x) - works.indexOf(y));
}

/** FLIP: each new work flies from its museum node to its slot on the wall (transform and opacity only). */
function fly(lis) {
  if (reduced()) return;
  const net = $("#net");
  lis.forEach((li, i) => {
    const disc = $(`.node[data-node="${li.dataset.node}"] .disc`, net);
    const a = disc?.getBoundingClientRect(), b = li.getBoundingClientRect();
    if (!a || !a.width || !b.width) return;
    const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
    li.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${a.width / b.width})`, opacity: 0 },
      { opacity: 1, offset: 0.2 },
      { transform: "none", opacity: 1 },
    ], { duration: 760, delay: i * 80, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" });
  });
}

/** The big wall and the handout card, from the page's real state. */
function renderResult() {
  const s = App.page.ex.state, box = $("#flow-result");
  box.hidden = !s.works.length;
  if (!s.works.length) { shown.clear(); return; }
  const ws = pick(s.works);
  $("#flow-wall").innerHTML = ws.map((w) => {
    const r = App.page.record(w.id);
    const alt = `${r.title}, ${r.artist && r.artist !== "Unknown" ? `by ${r.artist}, ` : ""}${r.date}`;
    return `<li class="fw-${esc(r.node)}" data-id="${esc(w.id)}" data-node="${esc(r.node)}"><img src="${esc(r.image)}" alt="${esc(alt)}" width="400" height="500" decoding="async" onerror="this.parentNode.classList.add('noimg');this.parentNode.textContent=this.alt"></li>`;
  }).join("");
  const fresh = $$("#flow-wall li").filter((li) => !shown.has(li.dataset.id));
  shown.clear();
  ws.forEach((w) => shown.add(w.id));
  fly(fresh);
  const h = s.handout, b = s.brief;
  $("#fh-title").textContent = b.title || "Untitled exhibition";
  $("#fh-brief").textContent = [b.audience, b.duration_min ? `${b.duration_min} minutes` : ""].filter(Boolean).join(" · ");
  $("#fh-intro").textContent = h ? h.intro : "Make a handout from the wall below.";
}

/** Light the nodes from the wall as it is. */
function syncNodes() {
  const c = counts();
  const any = Object.values(c).some(Boolean);
  ORDER.forEach((n) => setNode(n, left().includes(n) ? "left" : c[n] ? "done" : any ? "none" : "idle", c[n]));
}

/** Before the first plan: the works a topic will hang, picked by the same rules as the plan itself. */
function peek(chip = $('#topics [aria-pressed="true"]')) {
  const box = $("#peek");
  box.hidden = !chip || hooks.aiOn() || !!App.page.ex.state.works.length || !$("#run").hidden;
  if (box.hidden || box.dataset.topic === chip.dataset.topic) return;
  const p = parseRequest(chip.dataset.prompt);
  const works = selectWorks(App.page.ex.allowed(App.page.records), p.theme, wantedWorks(p.count, p.duration_min)).picked;
  box.dataset.topic = chip.dataset.topic;
  $(".peek-row", box).innerHTML = works.map((r) => `<img src="${esc(r.image)}" alt="" height="150" decoding="async">`).join("");
  $(".peek-go", box).textContent = `Hang these ${works.length}: ${chip.textContent.trim()}`;
}

/** Only the topic that is really on the page looks pressed. */
const press = (text) => $$("#topics button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.prompt === text)));

export async function runFlow(text) {
  if (busy) return;
  busy = true;
  press(text);
  $("#plan-go").disabled = true;
  $("#run").hidden = $("#peek").hidden = true;
  try {
    resetNodes();
    if (hooks.aiOn()) {
      status("Sent to the docent. Each museum node asks for your approval first; watch the nodes as you answer.");
      hooks.sendAI(left().length ? `${text} (left out by the teacher, do not ask: ${left().map((n) => NAME[n]).join(", ")})` : text);
      return;
    }
    if (notEnglish(text)) { status("The museums' records are in English, so this page can only match English words. Try \"water\" or \"ancient Egypt\"."); return; }
    status("Reading the bundled copy of each museum. No key, no model call.");
    $("#flow-result").hidden = true;
    shown.clear();
    const asked = ORDER.filter((n) => !left().includes(n));
    asked.forEach((n) => setNode(n, "searching"));
    await sleep(500);
    const p = parseRequest(text);
    const theme = p.theme || "art";
    const res = App.page.planExhibition({ theme, audience: p.audience, duration_min: p.duration_min, count: p.count, title: `${theme.charAt(0).toUpperCase() + theme.slice(1)} in art` });
    if (!res.ok) { asked.forEach((n) => setNode(n, "none")); status(res.reason); return; }
    App.page.makeHandout({ level: p.level });
    const c = counts();
    for (const n of asked) { await sleep(150); setNode(n, c[n] ? "done" : "none", c[n]); }
    const n = App.page.ex.state.works.length, m = ORDER.filter((x) => c[x]).length;
    const few = res.weak ? `These works match "${theme}" only in part; check them before class. ` : n < wantedWorks(p.count, p.duration_min) ? `Only ${n === 1 ? "one good match" : `${n} good matches`} for "${theme}" in this collection. ` : "";
    status(`${few}${n} work${n === 1 ? "" : "s"} from ${m} museum${m === 1 ? "" : "s"} ${n === 1 ? "is" : "are"} on the wall, with a handout (starter mode). Undo is on the wall.`);
    renderResult();
    const box = $("#flow-result");
    box.classList.remove("reveal");
    void box.offsetWidth;
    box.classList.add("reveal");
    if ($("#flow-wall").getBoundingClientRect().bottom > innerHeight) $("#net").scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
    $("#plan-note").textContent = "";
  } finally { busy = false; $("#plan-go").disabled = false; }
}

/** Replays one real run (qa/recorded-run.json) for a visitor without a key. The page checks the recorded picks again, like live ones. */
async function watchRun() {
  if (busy) return;
  busy = true;
  press("");
  $("#plan-go").disabled = $("#watch-run").disabled = true;
  let skip = false;
  const log = $("#run-log"), skipBtn = $("#run-skip");
  try {
    const run = (await import("./recorded.js")).default;
    left().forEach((n) => App.page.leaveOutMuseum({ museum: n, out: false }));
    resetNodes();
    $("#flow-result").hidden = true;
    shown.clear();
    log.innerHTML = "";
    $("#run-note").textContent = `Recorded on this site on ${run.date} with ${run.model} on a free key: ${run.requests} model requests in ${run.seconds} seconds. A test script clicked the approvals. Long waits are shortened here.`;
    $("#run").hidden = skipBtn.hidden = false;
    $("#peek").hidden = true;
    skipBtn.onclick = () => { skip = true; };
    status("Replaying a recorded run. No model call is made now.");
    $("#net").scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
    let before = 0;
    for (const s of run.steps) {
      // The wait is cut into short naps so that Skip works at once.
      for (let ms = Math.min(1300, Math.max(450, (s.t - before) * 1000)); ms > 0 && !skip; ms -= 100) await sleep(100);
      before = s.t;
      log.insertAdjacentHTML("beforeend", `<li data-who="${esc(s.node || "")}"><span class="run-t">${s.t.toFixed(1)} s</span> <strong>${esc(s.who)}</strong> ${esc(s.text)}</li>`);
      log.scrollTop = log.scrollHeight;
      if (s.act === "plan") App.page.planExhibition(run.plan);
      if (s.act === "handout") App.page.makeHandout(run.handout);
      const c = counts();
      if (s.act === "plan") ORDER.forEach((n) => setNode(n, c[n] ? "done" : "none", c[n]));
      else if (s.state && s.state !== "replied") setNode(s.node, s.state);
    }
    skipBtn.hidden = true;
    status(`The recorded picks passed the page's check again: ${App.page.ex.state.works.length} works and the model's own questions are on the page. Undo is on the wall.`);
    renderResult();
  } catch (error) {
    console.error("Recorded run failed", error);
    status("The recording could not load. Planning still works.");
  } finally { busy = false; $("#plan-go").disabled = $("#watch-run").disabled = false; }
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
  const on = hooks.aiOn();
  $("#mode-label").textContent = on ? "AI mode: your key, you approve each museum" : "No key needed";
  $("#ai-open").textContent = on ? "AI settings" : "Connect AI (optional)";
  peek();
}

/** The key settings sit in a collapsed panel; the button opens it and "Done" closes it and returns focus. */
function aiDialog() {
  const d = $("#ai-dialog"), opener = $("#ai-open");
  opener.addEventListener("click", () => {
    d.open = true;
    const st = $(".ns-settings", d);
    if (st) st.open = true;
    d.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
    ($("input", d) || $("summary", d)).focus({ preventScroll: true });
  });
  const close = () => { d.open = false; syncMode(); opener.focus(); };
  $("#ai-close").addEventListener("click", close);
  d.addEventListener("keydown", (e) => { if (e.key === "Escape" && d.open) { e.stopPropagation(); close(); } });
  // Saving a key connects the runtime a moment later; re-read the mode then.
  d.addEventListener("click", (e) => { if (e.target.closest("#ns-apply, #ns-delete-profile")) [600, 2500].forEach((ms) => setTimeout(syncMode, ms)); });
}

async function walk(e) {
  if (!await App.page.openHall(e.currentTarget)) status("The 3D hall could not load. The wall below has the same works.");
}

/** @param {{aiOn: () => boolean, sendAI: (text: string) => void}} h  AI-path hooks from site.js. */
export function initFlow(h) {
  hooks = h;
  theme();
  watchConsent();
  syncMode();
  aiDialog();
  document.addEventListener("docent:render", () => {
    if (busy) return;
    syncNodes(); renderResult(); peek();
    const n = App.page.ex.state.works.length;
    if (hooks.aiOn() && n) status(`${n} work${n === 1 ? "" : "s"} on the wall. Undo is on the wall.`); // replaces "asks for your approval"
  });
  $$(".walk-open").forEach((b) => b.addEventListener("click", walk));
  $("#watch-run").addEventListener("click", watchRun);
  $("#topics").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-topic]");
    if (!b) return;
    topic = b.dataset.topic;
    $("#plan-input").value = b.dataset.prompt;
    runFlow(b.dataset.prompt);
  });
  for (const type of ["pointerover", "focusin"]) $("#topics").addEventListener(type, (e) => { const b = e.target.closest("button[data-topic]"); if (b) peek(b); });
  $("#peek").addEventListener("click", () => $(`#topics [data-topic="${$("#peek").dataset.topic}"]`).click());
  $(".net-legend").addEventListener("click", (e) => {
    const node = e.target.closest("button")?.closest("li").dataset.node;
    if (!node || busy) return;
    const out = !left().includes(node), r = App.page.leaveOutMuseum({ museum: node, out });
    if (!r.ok) status(r.reason);
    else if (!out) status(`${NAME[node]} can be asked again. Undo or plan again to bring its works back.`);
    else if (r.added.length) status(`${NAME[node]} is left out. ${r.added.length} new work${r.added.length === 1 ? "" : "s"} from the other museums took over; the rest of the wall did not move.`);
    else status(`${NAME[node]} is left out. No plan will use it until you ask it again.`);
  });
  syncNodes();
  renderResult();
}
