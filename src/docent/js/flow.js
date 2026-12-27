// The landing flow: topic -> agent network -> wall -> handout preview, plus the theme toggle and
// optional art assets. The network shows real state: the nodes light up from the works that are
// actually on the wall (the sites' live answers, or the docent's plan) and from the runtime's own
// consent cards when the AI path is on. Only the pacing between steps is presentational.
import { App } from "./docent.js";
import { NODES, parseRequest, notEnglish, wantedWorks, teacherOnly } from "./core.js";
import { askMuseums, questionsFor } from "./live.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ORDER = ["aic", "cma", "met"];
const NAME = { aic: "Chicago", cma: "Cleveland", met: "The Met" };
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, reduced() ? 0 : ms));
const STATE_TEXT = { idle: "idle", asking: "waiting for your approval", searching: "searching", none: "none chosen", left: "left out" };

let hooks = { aiOn: () => false, sendAI: () => {} };
let busy = false, chosen = false;   // chosen: the visitor set the number of works
let again = 0;
let building = null;               // the 3D museum; null until it is drawn, or for good without WebGL
const gallery = { aic: [], cma: [], met: [] }; // what each museum's own gallery shows: its last answer
const LIGHT = { idle: 0.34, asking: 0.55, searching: 0.62, done: 0.95, none: 0.3, left: 0.03 };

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
  $(`.room-tag[data-room="${node}"] .rt`).textContent = state === "done" ? `${works} on loan` : state === "idle" ? "look inside" : STATE_TEXT[state];
  building?.setLight(node, LIGHT[state]);
  building?.keeper(node, state === "searching" || state === "asking");
}
const left = () => App.page.ex.state.left_out;
const resetNodes = () => ORDER.forEach((n) => setNode(n, left().includes(n) ? "left" : "idle"));
const status = (t) => { $("#flow-status").textContent = t; };
/** Which of the three steps is happening now, and what the docent says about it. The status line says the same to screen readers. */
function stage(n, words) {
  $$("#how li").forEach((li, i) => { if (i + 1 === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current"); });
  $("#say").textContent = words;
}

function counts() {
  const c = { aic: 0, cma: 0, met: 0 };
  for (const w of App.page.ex.state.works) c[w.id.split(":")[0]]++;
  return c;
}

const shown = new Set();
const recordsOf = (ids) => ids.map((id) => App.page.record(id));

/** A museum's own gallery: what the lesson took first, then the rest of its answer. */
function fillGallery(node, answer = gallery[node]) {
  const lent = App.page.ex.state.works.filter((w) => w.id.startsWith(`${node}:`)).map((w) => App.page.record(w.id));
  gallery[node] = [...new Set([...lent, ...answer])].slice(0, 8);
  return gallery[node];
}
/** Draw the building from the page's real state. */
async function syncBuilding(now = false) {
  if (!building) return;
  const works = recordsOf(App.page.ex.state.works.map((w) => w.id));
  await Promise.all(ORDER.map((n) => building.hang(n, fillGallery(n), { now })));
  building.setLight("hall", works.length ? 0.95 : 0.5);
  $('.room-tag[data-room="hall"] .rt').textContent = works.length ? "walk through it" : "empty until you choose a topic";
  if (!works.length) stage(1, "What is your lesson about?");
  await building.lend(works, { now });
  if (works.length) stage(3, works.length === 1 ? "One work, checked." : `${works.length} works, all checked.`);
}

/** Step into a room: a museum's own gallery, or the hall with the lesson. */
async function enter(key) {
  const rooms = [["hall", "Your lesson"], ...ORDER.map((n) => [n, NAME[n]])].filter(([k]) => k !== "hall" || App.page.ex.state.works.length);
  const nav = { rooms, room: key, onRoom: enter }, tag = $(`.room-tag[data-room="${key}"]`);
  if (key === "hall" && !App.page.ex.state.works.length) { status("The lesson hall is empty. Choose a topic and the three museums will lend it works."); return; }
  const ok = key === "hall" ? await App.page.openHall(tag, App.page.ex.state, undefined, nav)
    : await App.page.openHall(tag, { brief: { title: NAME[key] }, works: gallery[key] }, undefined, nav);
  if (!ok) status("The 3D hall could not load. The wall below has the same works.");
}

/** Every real question and answer, for the visitor who wants to check. */
function logAnswer(node, a) {
  const box = $("#asked"), said = [a.args.classification, a.args.query && `“${a.args.query}”`, a.args.year_from != null && `years ${a.args.year_from} to ${a.args.year_to}`].filter(Boolean).join(", ");
  $("ol", box).insertAdjacentHTML("beforeend", `<li data-who="${node}"><span class="run-t">${Math.max(1, Math.round(a.ms))} ms</span> <strong>${NAME[node]}</strong> ${esc(said)}: ${a.total} found, ${a.ids.length} sent back${a.bad.length ? `, ${a.bad.length} refused because the open record says something else` : ""}</li>`);
}

/** The number on the slider, once the visitor has moved it. A number in the request itself comes first. */
const wanted = (p) => p.count || (chosen ? Number($("#plan-count").value) : null);
const showCount = (n) => { $("#plan-count").value = n; $("#plan-count-out").textContent = n; };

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
  const ws = s.works;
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

/** Only the topic that is really on the page looks pressed. */
const press = (text) => $$("#topics button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.prompt === text)));

export async function runFlow(text) {
  if (busy) return;
  busy = true;
  press(text);
  $("#plan-go").disabled = true;
  $("#run").hidden = $("#asked").hidden = true;
  try {
    resetNodes();
    if (hooks.aiOn()) {
      status("Sent to the docent. Each museum node asks for your approval first; watch the nodes as you answer.");
      const n = wanted(parseRequest(text)), ask = chosen && n ? `${text}, ${n} works` : text;
      hooks.sendAI(left().length ? `${ask} (left out by the teacher, do not ask: ${left().map((n) => NAME[n]).join(", ")})` : ask);
      return;
    }
    if (notEnglish(text)) { status("The museums' records are in English, so this page can only match English words. Try \"water\" or \"ancient Egypt\"."); return; }
    $("#flow-result").hidden = true;
    shown.clear();
    const p = parseRequest(text), theme = p.theme || "art", count = wantedWorks(wanted(p), p.duration_min);
    showCount(count);
    const asked = ORDER.filter((n) => !left().includes(n));
    asked.forEach((n) => setNode(n, "searching"));
    stage(2, `Asking ${asked.length === 1 ? NAME[asked[0]] : `${asked.length} museums`} about “${theme}”…`);
    status(`Asking ${asked.length === 1 ? NAME[asked[0]] : `${asked.length} museum sites at once`}. They get only search words such as ${questionsFor(theme).slice(0, 3).map((q) => (q.query ? `“${q.query}”` : `“${q.classification || "the years"}”`)).filter((q, i, l) => l.indexOf(q) === i).join(", ")}.`);
    if ($("#net").getBoundingClientRect().bottom > innerHeight + 40) $("#net").scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "end" });
    $("#asked ol").innerHTML = "";
    // The answers come in milliseconds; the post in the building shows each one at a pace the eye can follow.
    const queue = { aic: Promise.resolve(), cma: Promise.resolve(), met: Promise.resolve() }, trips = [], t0 = performance.now();
    const replies = await askMuseums({ theme, count, nodes: asked, byId: App.page.ex.byId, tell: (n, e) => {
      if (e.type !== "answer") return;
      logAnswer(n, e);
      queue[n] = queue[n].then(() => sleep(building ? 150 : 0));
      if (building) trips.push(queue[n].then(() => building.post(n)).then(() => {
        $(`.room-tag[data-room="${n}"] .rt`).textContent = `${e.args.query ? `“${e.args.query}”` : e.args.classification || "years"}: ${e.total} found`;
        return building.post(n, true);
      }));
    } });
    const took = performance.now() - t0, silent = asked.filter((n) => !replies[n].ok);
    // A site that did not answer is replaced by this page's own copy of its records, and the page says so.
    const ids = new Set(asked.flatMap((n) => replies[n].ids)), pool = App.page.records.filter((r) => ids.has(r.id) || silent.includes(r.node));
    const res = App.page.planExhibition({ theme, audience: p.audience, duration_min: p.duration_min, count, title: `${theme.charAt(0).toUpperCase() + theme.slice(1)} in art` }, pool);
    const questions = asked.reduce((sum, n) => sum + replies[n].asked, 0), refused = asked.reduce((sum, n) => sum + replies[n].bad.length, 0);
    $("#asked summary").textContent = `${questions} live questions to ${asked.length - silent.length} site${asked.length - silent.length === 1 ? "" : "s"} in ${(took / 1000).toFixed(1)} s, no AI model used. See each answer`;
    $("#asked").hidden = !questions;
    if (!res.ok) { asked.forEach((n) => setNode(n, "none")); stage(1, "I found nothing for that. Try another topic."); status(res.reason.replace("in the bundled collection ", "at the three museums ")); return; }
    App.page.makeHandout({ level: p.level, quiet: true }); // the status line says it
    for (const n of asked) gallery[n] = replies[n].ok ? recordsOf(replies[n].ids).filter((r) => !teacherOnly(r)) : gallery[n];
    await Promise.all(trips);
    const c = counts();
    for (const n of asked) setNode(n, c[n] ? "done" : "none", c[n]);
    await syncBuilding();
    const n = App.page.ex.state.works.length, m = ORDER.filter((x) => c[x]).length;
    const few = res.weak ? `These works match "${theme}" only in part; check them before class. ` : n < count ? `Only ${n === 1 ? "one good match" : `${n} good matches`} for "${theme}" in this collection. ` : "";
    const absent = silent.length ? ` ${silent.map((x) => NAME[x]).join(" and ")} did not answer, so this page's own copy of those records was used.` : "";
    status(`${few}${n} work${n === 1 ? "" : "s"} from ${m} museum${m === 1 ? "" : "s"} ${n === 1 ? "hangs" : "hang"} in your lesson hall, with a handout. ${refused ? `${refused} answer${refused === 1 ? "" : "s"} refused: the open record says something else.` : "Every answer agreed with the open record."}${absent}`);
    renderResult();
    const box = $("#flow-result");
    box.classList.remove("reveal");
    void box.offsetWidth;
    box.classList.add("reveal");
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
    skipBtn.onclick = () => { skip = true; };
    building?.lend([]);
    status("Replaying a recorded run. No model call is made now.");
    $("#net").scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
    let before = 0;
    for (const s of run.steps) {
      // The wait is cut into short naps so that Skip works at once.
      for (let ms = Math.min(1300, Math.max(450, (s.t - before) * 1000)); ms > 0 && !skip; ms -= 100) await sleep(100);
      before = s.t;
      log.insertAdjacentHTML("beforeend", `<li data-who="${esc(s.node || "")}"><span class="run-t">${s.t.toFixed(1)} s</span> <strong>${esc(s.who)}</strong> ${esc(s.text)}</li>`);
      log.scrollTop = log.scrollHeight;
      if (s.act === "plan") { App.page.planExhibition(run.plan); syncBuilding(); }
      if (s.act === "handout") App.page.makeHandout({ ...run.handout, quiet: true });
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
    syncNodes(); renderResult(); syncBuilding();
    const n = App.page.ex.state.works.length;
    if (hooks.aiOn() && n) status(`${n} work${n === 1 ? "" : "s"} on the wall. Undo is on the wall.`); // replaces "asks for your approval"
  });
  $$(".walk-open").forEach((b) => b.addEventListener("click", walk));
  $("#watch-run").addEventListener("click", watchRun);
  $("#topics").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-topic]");
    if (!b) return;
    $("#plan-input").value = b.dataset.prompt;
    runFlow(b.dataset.prompt);
  });
  // Another number: the same topic is planned again, once the hand rests.
  $("#plan-count").addEventListener("input", () => {
    chosen = true; showCount($("#plan-count").value); clearTimeout(again);
    const replan = () => { if (busy) { again = setTimeout(replan, 300); return; } const text = $("#plan-input").value.trim(); if (text && App.page.ex.state.works.length && !hooks.aiOn()) runFlow(text); };
    again = setTimeout(replan, 600);
  });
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
  if (App.page.ex.state.works.length) status("Your last lesson still hangs here. Choose a topic to plan a new one.");
  // Before the first question every gallery shows the first paintings of its own collection.
  for (const n of ORDER) { // eight works each; every other one is a sculpture where the museum has 3D scans
    const own = App.page.records.filter((r) => r.node === n && !teacherOnly(r)), solid = own.filter((r) => r.model).slice(0, 4), flat = own.filter((r) => r.classification === "painting").slice(0, 8 - solid.length);
    gallery[n] = flat.flatMap((r, i) => (solid[i] ? [r, solid[i]] : [r]));
  }
  const draw = async () => {
    try {
      const { openBuilding } = await import("./building3d.js");
      $("#building").hidden = false;
      building = await openBuilding($("#building"), { enter });
    } catch (error) { console.error("The building could not load", error); }
    if (!building) { $("#building").hidden = true; return; }
    $("#net").classList.add("has-building");
    syncNodes();
    await syncBuilding(true);
  };
  (window.requestIdleCallback || setTimeout)(draw);
}
