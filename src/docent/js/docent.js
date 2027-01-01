// The Open Docent page: loads the bundled collection, keeps the exhibition, and draws the
// wall, the finder, the handout and the shared (read-only) view. The visitor's buttons and
// the agent's actions (site-actions.js) call the same App.page methods.
import { NODES, LEVELS, Exhibition, search, summary, encodeShare, decodeShare, defaultQuestions, parseRequest, words, planExhibition, selectWorks, teacherOnly, wallRows, defaultIntro, wantedWorks, refusalText, LANGUAGES, handoutLines } from "./core.js";
import { realSize, sizePair } from "./size.js";

const STORE = "open-docent:exhibition:v1";
const CLASS_STORE = "open-docent:class:v1";
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || "")) ? String(u) : "#");

const records = await fetch(new URL("../data/collection.json", import.meta.url)).then((r) => {
  if (!r.ok) throw new Error(`collection ${r.status}`);
  return r.json();
});

function loadJson(key) {
  try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; }
}

class DocentPage {
  constructor() {
    this.records = records;
    this.ex = new Exhibition(records, loadJson(STORE));
    this.finder = { query: "", node: "", classification: "" };
    this.lastAdded = null;
  }

  // ---- reads ---------------------------------------------------------------------
  record(id) { return this.ex.byId.get(id); }

  searchLocal(args = {}) {
    const { total, results } = search(this.records, { ...args, limit: Math.min(args.limit ?? 6, 6) });
    return { total, results: results.map((r) => ({ id: r.id, title: r.title, artist: r.artist, date: r.date, node: r.node, kind: r.classification ?? undefined })) };
  }

  getExhibition() { return this.ex.view(); }
  getWallRows() { return { rows: wallRows(this.ex) }; }

  privateDetails() {
    const d = loadJson(CLASS_STORE) || {};
    return { class_label: d.class_label || "", teacher_name: d.teacher_name || "", school_name: d.school_name || "" };
  }

  // ---- writes (undoable) -----------------------------------------------------------
  commit(result, extra = {}) {
    if (result.ok) {
      localStorage.setItem(STORE, JSON.stringify(this.ex.state));
      this.render();
    }
    return result.ok ? { ok: true, ...extra, ids: this.ex.state.works.map((w) => w.id), version: this.ex.state.version } : result;
  }

  addToExhibition({ id, note }) {
    const r = this.ex.add(id, note);
    if (r.ok) this.lastAdded = id;
    return this.commit(r);
  }
  removeFromExhibition({ id }) { return this.commit(this.ex.remove(id)); }
  reorderExhibition({ ids }) { return this.commit(this.ex.reorder(ids)); }
  setExhibitionBrief(brief) { return this.commit(this.ex.setBrief(brief)); }
  planExhibition(args, records = this.records) {
    const r = planExhibition(this.ex, records, args);
    this.refused = r.refused || [];
    this.checks = r.checks || []; // for the page only: the agent gets `refused`
    if (!r.ok) this.renderRefused();
    if (r.ok) this.finder.query = args.theme;
    return r.ok ? { ...this.commit(r), wall: r.wall, more: r.more, weak: r.weak, refused: r.refused } : { ok: false, reason: r.reason, refused: r.refused };
  }
  /** Three claims an unreliable agent could make: a made-up work, a wrong licence, a wrong museum. Same check as for a real agent. */
  tryToFool() {
    const open = this.records.filter((r) => !teacherOnly(r)), by = (node, n = 0) => search(open, { query: "water", node, limit: 6 }).results[n];
    const [a, b, c, d] = [by("aic"), by("cma"), by("met"), by("cma", 1)];
    this.planExhibition({ theme: "water", audience: "12-year-olds", duration_min: 45, title: "Water in art", picks: [
      { id: a.id }, { id: "met:0000000", license: "CC0" }, { id: b.id, license: "All rights reserved" }, { id: c.id }, { id: d.id, museum: "Louvre" }] });
    $("#refused").scrollIntoView({ block: "center" });
  }
  /** One undoable step: the museum goes, the wall fills up again and the handout is made again for the new wall. */
  leaveOutMuseum({ museum, out = true }) {
    const h = this.ex.state.handout, before = new Set(this.ex.state.works.map((w) => w.id));
    const r = this.ex.leaveOut(this.records, museum, out);
    if (r.ok && h && !this.ex.state.handout && this.ex.state.works.length) {
      const works = this.ex.state.works.filter((w) => h.questions[w.id]).map((w) => ({ id: w.id, questions: h.questions[w.id] }));
      this.makeHandout({ level: h.level, works, quiet: true }, this.handoutPrivate || undefined);
      this.ex.history.pop();
    }
    return this.commit(r, { left_out: this.ex.state.left_out, added: this.ex.state.works.filter((w) => !before.has(w.id)).map((w) => w.id) });
  }
  undo() { this.refused = this.checks = []; return this.commit(this.ex.undo()); }

  /**
   * Make the handout from the works on the wall. Questions the agent wrote are used as
   * given (max 3 per work); other works get the page's own looking prompts.
   */
  makeHandout({ level, intro, works, quiet } = {}, priv = this.privateDetails()) {
    if (!LEVELS.includes(level)) return { ok: false, reason: `level must be one of ${LEVELS.join(", ")}.` };
    if (!this.ex.state.works.length) return { ok: false, reason: "The wall is empty. Add works before making a handout." };
    const onWall = new Set(this.ex.state.works.map((w) => w.id));
    const questions = {};
    for (const w of Array.isArray(works) ? works : []) {
      if (!onWall.has(w?.id)) return { ok: false, reason: `"${w?.id}" is not on the wall. Use ids from website_get_exhibition.` };
      const qs = (Array.isArray(w.questions) ? w.questions : []).map((q) => String(q).trim()).filter(Boolean);
      if (qs.length) questions[w.id] = qs.slice(0, 3).map((q) => q.slice(0, 220));
    }
    const handout = { level, intro: String(intro || "").trim().slice(0, 900) || defaultIntro(this.ex.state.brief, level, this.ex.state.works.length, new Set(this.ex.state.works.map((w) => this.record(w.id).node)).size), questions, made_at: new Date().toISOString() };
    this.handoutPrivate = priv;
    const r = this.commit(this.ex.setHandout(handout), { level, works: this.ex.state.works.length });
    if (r.ok && !quiet) this.toast("Handout ready.", "#handout");
    return r;
  }

  /** The handout's lines, numbered, for the partner that translates. No class, teacher or school name is in them. */
  getHandoutText() {
    return this.ex.state.handout ? { ok: true, count: handoutLines(this.ex).length, lines: handoutLines(this.ex).map((l, i) => `${i + 1}. ${l.text}`) } : { ok: false, reason: "There is no handout yet. Make the handout first." };
  }

  translateHandout(args) {
    const r = this.commit(this.ex.translateHandout(args), { language: LANGUAGES[args?.language] });
    if (r.ok) this.toast(`${LANGUAGES[args.language]} added to the handout.`, "#handout");
    return r;
  }

  /** After any chat turn: if the wall has works and no handout exists, build it locally so the Handout section always shows. */
  ensureHandout(text) {
    if (this.ex.state.handout || !this.ex.state.works.length) return null;
    const level = /\b(primary|secondary|adult)\b/i.exec(text)?.[1].toLowerCase() || parseRequest(this.ex.state.brief.audience).level;
    return this.makeHandout({ level });
  }

  // ---- irreversible ---------------------------------------------------------------
  /** Read-only check before publishing: what would be published, or why not. */
  checkPublish() {
    const s = this.ex.state;
    if (!s.works.length) return { ok: false, reason: "The wall is empty. Add at least one work before publishing." };
    if (!s.brief.title) return { ok: false, reason: "Give the exhibition a title first (set_exhibition_brief)." };
    return { ok: true, title: s.brief.title, count: s.works.length, link: this.shareLink() };
  }

  shareLink() {
    return new URL(encodeShare(this.ex.state), new URL("../", import.meta.url)).href;
  }

  publishExhibition() {
    const check = this.checkPublish();
    if (!check.ok) return check;
    const entry = { link: check.link, title: check.title, count: check.count, at: new Date().toISOString() };
    const r = this.commit(this.ex.change("publish", () => { this.ex.state.published = [...this.ex.state.published, entry].slice(-10); }));
    // Publishing cannot be undone: the link is out. Keep it out of the undo history.
    this.ex.history = this.ex.history.filter((h) => h.label !== "publish");
    return r.ok ? { ok: true, link: entry.link, title: entry.title, works: entry.count } : r;
  }

  // ---- no-key quick plan ----------------------------------------------------------
  /** Plan without a model: read the request, set the brief and fill an empty wall from local search. */
  quickPlan(text) {
    const p = parseRequest(text);
    const theme = p.theme || "art";
    const title = theme.charAt(0).toUpperCase() + theme.slice(1) + (/\bin art\b/i.test(text) ? " in art" : "");
    this.setExhibitionBrief({ title, audience: p.audience, duration_min: p.duration_min, theme });
    this.finder.query = theme;
    // One search per museum, so every museum can contribute.
    const want = wantedWorks(p.count, p.duration_min);
    const { picked, more } = selectWorks(this.ex.allowed(this.records), theme, want);
    const found = [...picked, ...more];
    let added = 0;
    if (!this.ex.state.works.length) {
      // Best matches, at least one per museum, varied artists.
      for (const x of picked) if (this.ex.add(x.id).ok) added++;
      this.commit({ ok: true });
    }
    this.render();
    return { theme, added, found: found.length, level: p.level };
  }

  // ---- drawing -------------------------------------------------------------------
  badge(node) {
    const n = NODES[node] || { short: node, museum: node };
    return `<span class="badge badge-${esc(node)}" title="${esc(n.museum)}: unofficial open-data node">${esc(n.short)}</span>`;
  }

  picture(r, cls = "") {
    const alt = `${r.title}, ${r.artist && r.artist !== "Unknown" ? `by ${r.artist}, ` : ""}${r.date}`;
    return `<div class="pic ${cls}"><img src="${esc(r.image)}" alt="${esc(alt)}" width="400" height="300" loading="lazy" decoding="async" onerror="this.parentNode.classList.add('noimg');this.remove()"><span class="pic-fallback" aria-hidden="true">${esc(NODES[r.node]?.short || "")}<br>image not in this copy</span></div>`;
  }

  caption(r) {
    return `<h3 class="work-title">${esc(r.title)}</h3><p class="work-meta">${esc(r.artist)}${r.date ? ` · ${esc(r.date)}` : ""}</p>`;
  }

  source(r) {
    return `<a class="src" href="${esc(safeUrl(r.source_url))}" target="_blank" rel="noopener">Museum page<span class="sr-only"> for ${esc(r.title)} (opens in a new tab)</span></a> <span class="lic">${esc(r.license)}</span>`;
  }

  render() {
    const focusId = document.activeElement?.id;
    this.renderBrief();
    this.renderWall();
    this.renderRefused();
    this.renderFinder();
    this.renderHandout();
    document.dispatchEvent(new CustomEvent("docent:render"));
    if (focusId && document.activeElement?.id !== focusId) document.getElementById(focusId)?.focus();
  }

  renderBrief() {
    const b = this.ex.state.brief;
    for (const [k, v] of Object.entries(b)) {
      const el = $(`#brief-${k}`);
      if (el && document.activeElement !== el) el.value = v ?? "";
    }
  }

  /** The page's own check, shown to the teacher: what the agent claimed and what the open record says. */
  renderRefused() {
    const list = this.refused || [], n = list.length, checks = this.checks || [], good = checks.filter((c) => c.ok).length;
    const cell = (s) => (s ? `${esc(NODES[s.museum || s.node]?.short || s.museum || "museum not stated")}, ${esc(s.license || "licence not stated")}` : "No such work");
    const table = checks.length ? `<details><summary>See the check, work by work</summary><div class="check-scroll"><table><thead><tr><th scope="col">Work</th><th scope="col">The agent said</th><th scope="col">The open record says</th><th scope="col">Result</th></tr></thead><tbody>${checks.map((c) => `<tr><th scope="row">${esc(c.record?.title || c.said.id)}</th><td>${cell(c.said)}</td><td>${cell(c.record)}</td><td>${c.ok ? "✓ Hangs" : "✕ Refused"}</td></tr>`).join("")}</tbody></table></div><p class="check-note">Checked: the id, and the museum and licence where the agent states them. Not checked: what the agent writes about a work.</p></details>` : "";
    $("#refused").classList.toggle("fine", !n);
    $("#refused").innerHTML = !n ? (good ? `<p><strong>${good} ${good > 1 ? "works" : "work"} checked</strong> against the museums' open records. Every id, museum and licence the agent stated agrees.</p>${table}` : "") : `<p><strong>${n} ${n > 1 ? "works" : "work"} refused</strong> after a check against the museums' open records.${this.ex.state.works.length ? " Other open works hang there instead." : ""}</p><ul>${list.map((x) => `<li>${esc(refusalText(x))}</li>`).join("")}</ul>${table}`;
  }

  renderWall() {
    const s = this.ex.state;
    const grid = $("#wall-grid");
    $("#wall-count").textContent = s.works.length ? `${s.works.length} work${s.works.length > 1 ? "s" : ""} from ${new Set(s.works.map((w) => w.id.split(":")[0])).size} museum${new Set(s.works.map((w) => w.id.split(":")[0])).size > 1 ? "s" : ""}` : "Empty wall";
    $("#wall-empty").hidden = s.works.length > 0;
    $("#walk").disabled = $("[data-persona=class]").disabled = !s.works.length;
    const last = this.ex.history[this.ex.history.length - 1];
    const undo = $("#undo");
    undo.disabled = !last;
    undo.textContent = last ? `Undo ${last.label}` : "Undo";
    grid.innerHTML = s.works.map((w, i) => {
      const r = this.record(w.id);
      const key = w.id.replace(/[^a-z0-9]/gi, "-");
      return `<li class="card${this.lastAdded === w.id ? " is-new" : ""}" draggable="true" data-id="${esc(w.id)}">
        <span class="num" aria-hidden="true">${i + 1}</span>
        ${this.picture(r)}
        <div class="card-body">
          ${this.badge(r.node)}
          ${this.caption(r)}
          <label class="note-label" for="note-${key}">Note for the class</label>
          <textarea id="note-${key}" class="note" data-id="${esc(w.id)}" rows="2" placeholder="Why this one?">${esc(w.note)}</textarea>
          <p class="card-foot">${this.source(r)}</p>
          <div class="card-actions">
            <button type="button" id="up-${key}" data-act="up" data-id="${esc(w.id)}" ${i === 0 ? "disabled" : ""} aria-label="Move ${esc(r.title)} earlier">←</button>
            <button type="button" id="down-${key}" data-act="down" data-id="${esc(w.id)}" ${i === s.works.length - 1 ? "disabled" : ""} aria-label="Move ${esc(r.title)} later">→</button>
            <button type="button" id="rm-${key}" class="ghost" data-act="remove" data-id="${esc(w.id)}" aria-label="Take ${esc(r.title)} off the wall">Take off</button>
          </div>
        </div></li>`;
    }).join("");
    this.lastAdded = null;
    const pub = $("#published");
    pub.hidden = !s.published.length;
    pub.innerHTML = s.published.length ? `<h3>Published links</h3><ul>${s.published.slice().reverse().map((p) =>
      `<li><a href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.title)}</a> <span class="muted">${p.count} works · ${new Date(p.at).toLocaleString()}</span> <button type="button" class="ghost small" data-copy="${esc(p.link)}">Copy link</button></li>`).join("")}</ul>` : "";
  }

  renderFinder() {
    const f = this.finder;
    const { total, results } = search(this.records, { query: f.query, node: f.node || undefined, classification: f.classification || undefined, limit: 12 });
    const onWall = new Set(this.ex.state.works.map((w) => w.id));
    $("#finder-status").textContent = f.query || f.node || f.classification
      ? `${total} match${total === 1 ? "" : "es"}${total > 12 ? ", showing the best 12" : ""}.`
      : `Browse ${this.records.length} works, or search.`;
    $("#finder-results").innerHTML = results.map((r) => {
      const key = r.id.replace(/[^a-z0-9]/gi, "-");
      const on = onWall.has(r.id);
      return `<li class="result">${this.picture(r)}<div class="card-body">${this.badge(r.node)}${this.caption(r)}
        <p class="card-foot">${this.source(r)}</p>
        <button type="button" id="add-${key}" data-act="add" data-id="${esc(r.id)}" ${on ? "disabled" : ""}>${on ? "On the wall" : "Add to wall"}<span class="sr-only">: ${esc(r.title)}</span></button></div></li>`;
    }).join("");
  }

  renderHandout() {
    const s = this.ex.state, h = s.handout, sheet = $("#handout-sheet");
    $("#handout-empty").hidden = !!h;
    sheet.hidden = !h;
    $("#print").disabled = !h;
    if (!h) { sheet.innerHTML = ""; return; }
    if (LEVELS.includes(h.level)) $("#handout-level").value = h.level; // making it again keeps the level
    const priv = this.handoutPrivate || this.privateDetails();
    const b = s.brief;
    const museums = [...new Set(s.works.map((w) => NODES[w.id.split(":")[0]]?.museum))].filter(Boolean);
    const intro = h.intro || `This ${b.duration_min ? `${b.duration_min}-minute ` : ""}session${b.audience ? ` for ${b.audience}` : ""} looks at ${b.theme || "art"} through ${s.works.length} work${s.works.length > 1 ? "s" : ""} from ${museums.join(", ").replace(/, ([^,]*)$/, " and $1")}. Look slowly. There are no wrong answers.`;
    const tr = h.translation, lines = handoutLines(this.ex).map((l, n) => ({ ...l, second: tr?.lines[n] }));
    const second = (t, tag = "span") => t ? `<${tag} class="ho-second" lang="${esc(tr.language)}">${esc(t)}</${tag}>` : "";
    const classLine = [priv.class_label, priv.teacher_name, priv.school_name].filter(Boolean).join(" · ");
    sheet.innerHTML = `
      <header class="ho-head">
        <p class="ho-kicker">Open Docent · ${esc(h.level)} handout${classLine ? ` · ${esc(classLine)}` : ""}</p>
        <h2>${esc(b.title || "Untitled exhibition")}</h2>
        <p class="ho-brief">${[b.audience, b.duration_min ? `${b.duration_min} minutes` : "", b.theme ? `Theme: ${b.theme}` : ""].filter(Boolean).map(esc).join(" · ")}</p>
        <p class="ho-intro">${esc(intro)}</p>
        ${second(lines[0].second, "p")}
        <p class="ho-name">Name: <span class="line"></span></p>
      </header>
      <ol class="ho-works">${s.works.map((w, i) => {
        const r = this.record(w.id);
        const qs = lines.filter((l) => l.id === w.id);
        return `<li class="ho-work">${this.picture(r, "ho-pic")}<div>
          <h3>${i + 1}. ${esc(r.title)}</h3>
          <p class="ho-meta">${esc(r.artist)}${r.date ? `, ${esc(r.date)}` : ""}${r.medium ? `. ${esc(r.medium)}` : ""}. ${esc(NODES[r.node].museum)}.</p>
          ${w.note ? `<p class="ho-note">${esc(w.note)}</p>` : ""}
          <p class="ho-q-title">Look closely</p>
          <ul class="ho-qs">${qs.map((q) => `<li>${esc(q.text)}${second(q.second)}<span class="line"></span></li>`).join("")}</ul>
        </div></li>`;
      }).join("")}</ol>
      <footer class="ho-credits">
        <h3>Credits and licences</h3>
        <ol>${s.works.map((w) => {
          const r = this.record(w.id);
          return `<li>${esc(r.title)}, ${esc(r.artist)}. ${esc(r.credit && r.credit.toLowerCase().includes(NODES[r.node].museum.replace(/^the /i, "").toLowerCase()) ? r.credit : [NODES[r.node].museum, r.credit].filter(Boolean).join(", "))}. ${esc(r.license)}. <a href="${esc(safeUrl(r.source_url))}">${esc(r.source_url)}</a></li>`;
        }).join("")}</ol>
        <p>Images and data come from each museum's open-access programme (CC0 / public domain), served by unofficial Open Docent Collection Nodes. No museum made or endorses this handout. Questions are prompts for looking, not facts about the works.${tr ? ` ${esc(LANGUAGES[tr.language])} by Lingo Bridge, another team's AI agent, through the open agentic web. No person has checked it: let someone who reads the language look at it before class.` : ""}</p>
      </footer>`;
  }

  toast(text, href) {
    const t = $("#toast");
    t.setAttribute("aria-live", "polite");
    t.innerHTML = (href ? `${esc(text)} <a href="${esc(href)}">Show</a>` : esc(text)) + ` <button type="button" aria-label="Dismiss">\u00d7</button>`;
    t.querySelector("button").onclick = () => { t.hidden = true; };
    t.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { t.hidden = true; }, 4000);
  }

  /** The 3D hall is fetched only when asked for. Returns false when it could not load. */
  async openHall(btn, { brief, works } = this.ex.state, start, more = {}) {
    if (!works.length || btn.ariaBusy === "true") return true;
    btn.ariaBusy = "true";
    try {
      const { openGallery } = await import("./gallery3d.js");
      await openGallery({ records: works.map((w) => this.record(w.id)), title: brief.title || "Untitled exhibition", start, ...more });
      return true;
    } catch (error) {
      console.error("3D walk-through failed", error);
      document.querySelector("dialog.walk3d")?.close();
      return false;
    } finally { btn.ariaBusy = "false"; }
  }

  // ---- shared view ---------------------------------------------------------------
  /** Teacher or class. The class side is exactly what a published link opens; nothing is published by looking. */
  setPersona(persona) {
    const asClass = persona === "class";
    if (asClass === document.body.classList.contains("shared-mode")) return;
    $("#toast").hidden = true; // its link points into the side that is about to close
    if (asClass) this.renderShared(decodeShare(encodeShare(this.ex.state), this.ex.byId), true);
    else {
      document.body.classList.remove("shared-mode");
      $("#shared").hidden = true;
      document.title = this.pageTitle;
      history.scrollRestoration = "auto";
      window.scrollTo(0, this.teacherY);
    }
    for (const b of document.querySelectorAll("[data-persona]")) b.ariaPressed = String(b.dataset.persona === persona);
  }

  renderShared(shared, preview = false) {
    this.teacherY = window.scrollY;
    this.pageTitle = document.title;
    const level = parseRequest(shared.brief.audience).level, used = new Set();
    document.body.classList.add("shared-mode");
    const b = shared.brief, root = $("#shared");
    root.hidden = false;
    root.innerHTML = `<p class="eyebrow">${preview ? "What your class will see · nothing is published yet" : "A published Open Docent exhibition · read-only"}</p>
      <h1>${esc(b.title || "Untitled exhibition")}</h1>
      <p class="lede">${[b.audience, b.duration_min ? `${b.duration_min} minutes` : "", b.theme ? `Theme: ${b.theme}` : ""].filter(Boolean).map(esc).join(" · ")}</p>
      ${shared.works.length ? '<p><button type="button" id="shared-walk" class="primary big">Walk it in 3D</button> <button type="button" id="shared-hunt" class="big">Play: find the detail</button></p>' : ""}
      <section id="size-game" class="size-game" hidden></section>
      <ol class="shared-grid">${shared.works.map((w, i) => {
        const r = this.record(w.id);
        return `<li class="card"><span class="num" aria-hidden="true">${i + 1}</span>${this.picture(r)}<div class="card-body">${this.badge(r.node)}${this.caption(r)}
          ${w.note ? `<p class="note-ro">${esc(w.note)}</p>` : ""}
          <ul class="look">${defaultQuestions(r, level, i, used).map((q) => `<li>${esc(q)}</li>`).join("")}</ul><p class="card-foot">${this.source(r)}</p></div></li>`;
      }).join("")}</ol>
      ${shared.works.length ? "" : "<p>None of the works in this link are in this copy of the collections.</p>"}
      ${preview ? "" : '<p class="shared-foot"><a class="button" href="./">Plan your own exhibition</a></p>'}`;
    for (const [id, play] of [["#shared-walk", false], ["#shared-hunt", true]]) $(id)?.addEventListener("click", async (e) => {
      if (!await this.openHall(e.currentTarget, shared, undefined, { play })) this.toast("The 3D hall could not load. The works are all on this page.");
    });
    this.renderSizeGame(shared);
    document.title = `${b.title || "Exhibition"} · Open Docent`;
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
  }

  /** A question only the real thing answers: two works at the same height on the screen, then side by side at their true scale. */
  async renderSizeGame(shared) {
    const sized = await Promise.all(shared.works.map(async (w) => {
      const r = this.record(w.id), img = Object.assign(new Image(), { src: r.image });
      try { await img.decode(); } catch { return null; }
      const aspect = img.naturalWidth / img.naturalHeight, real = realSize(r, aspect);
      return real && { id: r.id, title: r.title, src: r.image, h: real.h * 100, w: real.h * 100 * aspect, text: real.text };
    }));
    const pair = sizePair(sized), box = $("#size-game");
    if (!pair || !box) return;
    box.hidden = false;
    box.innerHTML = `<h2>Which one is bigger in real life?</h2><p>Here both have the same height. Choose one.</p>
      <div class="size-pick">${pair.map((x) => `<button type="button" data-id="${esc(x.id)}"><img src="${esc(x.src)}" alt=""><span>${esc(x.title)}</span></button>`).join("")}</div>`;
    box.onclick = (e) => {
      const id = e.target.closest("button[data-id]")?.dataset.id;
      if (!id) return;
      const [a, b] = pair, big = a.h * a.w > b.h * b.w ? a : b, small = big === a ? b : a, person = 150, top = Math.max(a.h, b.h, person) + 8, gap = 30, wide = a.w + b.w + 45 + 4 * gap;
      const times = big.h * big.w / (small.h * small.w), pic = (x, left) => `<image class="size-true" style="--from:${(100 / x.h).toFixed(2)}" href="${esc(x.src)}" x="${left}" y="${top - x.h}" width="${x.w}" height="${x.h}"/>`;
      box.innerHTML = `<h2>Which one is bigger in real life?</h2>
        <p id="size-answer" tabindex="-1"><strong>${id === big.id ? "Yes." : "Look again."}</strong> ${esc(big.title)} is ${esc(big.text)}. ${esc(small.title)} is ${esc(small.text)}. The big one covers ${times < 10 ? times.toFixed(1).replace(/\.0$/, "") : Math.round(times)} times as much wall.</p>
        <svg viewBox="0 0 ${wide} ${top + 4}" role="img" aria-label="Both works at their true scale next to a person 1.50 m tall">
          ${pic(a, gap)}<g class="size-person" transform="translate(${gap * 2 + a.w} ${top - person})"><circle cx="22" cy="12" r="12"/><path d="M22 27c-13 0-19 8-19 20v32h8v71h9V92h4v58h9V79h8V47c0-12-6-20-19-20z"/></g>${pic(b, gap * 3 + a.w + 45)}
          <path class="size-floor" d="M0 ${top + 1}H${wide}"/></svg>
        <p class="muted">The person is 1.50 m tall. Sizes come from the museums' records, height × width.</p>
        <p class="note-ro">Stand where the person stands. What do you see first now that you did not see in the small picture?</p>
        <p><button type="button" id="size-walk" class="primary">Stand in front of the big one in 3D</button></p>`;
      $("#size-walk").onclick = async (ev) => { if (!await this.openHall(ev.currentTarget, shared, big.id)) this.toast("The 3D hall could not load. The works are all on this page."); };
      $("#size-answer").focus({ preventScroll: true });
    };
  }

  // ---- wiring --------------------------------------------------------------------
  wire() {
    const shared = decodeShare(location.hash, this.ex.byId);
    window.addEventListener("hashchange", () => location.reload());
    if (shared) { $(".persona").hidden = true; this.renderShared(shared); return; }
    $(".persona").addEventListener("click", (e) => { const p = e.target.closest("[data-persona]")?.dataset.persona; if (p) this.setPersona(p); });

    $("#brief-form").addEventListener("change", (e) => {
      const f = e.currentTarget;
      const r = this.setExhibitionBrief({ title: f.title.value, audience: f.audience.value, duration_min: f.duration_min.value, theme: f.theme.value });
      $("#brief-error").textContent = r.ok ? "" : r.reason;
    });
    $("#brief-form").addEventListener("submit", (e) => e.preventDefault());

    const wall = $("#wall-grid");
    wall.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-act]");
      if (!b) return;
      const id = b.dataset.id;
      if (b.dataset.act === "remove") this.removeFromExhibition({ id });
      else this.commit(this.ex.move(id, b.dataset.act === "up" ? -1 : 1));
    });
    wall.addEventListener("input", (e) => {
      if (!e.target.matches(".note")) return;
      const w = this.ex.state.works.find((x) => x.id === e.target.dataset.id);
      if (w) { w.note = e.target.value.slice(0, 400); localStorage.setItem(STORE, JSON.stringify(this.ex.state)); }
    });
    wall.addEventListener("dragstart", (e) => {
      const li = e.target.closest?.(".card");
      if (!li || e.target.matches?.("textarea")) return;
      this.dragId = li.dataset.id;
      li.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", this.dragId);
    });
    wall.addEventListener("dragover", (e) => { if (this.dragId) e.preventDefault(); });
    wall.addEventListener("drop", (e) => {
      e.preventDefault();
      const target = e.target.closest(".card");
      const from = this.dragId;
      this.dragId = null;
      if (!target || !from || target.dataset.id === from) return this.render();
      const ids = this.ex.state.works.map((w) => w.id).filter((id) => id !== from);
      ids.splice(ids.indexOf(target.dataset.id) + (e.offsetX > target.offsetWidth / 2 ? 1 : 0), 0, from);
      this.reorderExhibition({ ids });
    });
    wall.addEventListener("dragend", () => { this.dragId = null; wall.querySelectorAll(".dragging").forEach((n) => n.classList.remove("dragging")); });

    $("#undo").addEventListener("click", () => this.undo());
    $("#fool").addEventListener("click", () => this.tryToFool());
    $("#published").addEventListener("click", async (e) => {
      const b = e.target.closest("[data-copy]");
      if (!b) return;
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; } catch { b.textContent = "Select the link to copy"; }
    });

    $("#finder-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      this.finder = { query: f.q.value, node: f.node.value, classification: f.classification.value };
      this.renderFinder();
    });
    $("#finder-form").addEventListener("change", (e) => { if (e.target.tagName === "SELECT") e.currentTarget.requestSubmit(); });
    $("#finder-results").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-act=add]");
      if (!b) return;
      const r = this.addToExhibition({ id: b.dataset.id });
      if (!r.ok) this.toast(r.reason);
    });
    const classes = [...new Set(this.records.map((r) => r.classification).filter(Boolean).map((c) => c.toLowerCase()))].sort();
    $("#finder-classification").insertAdjacentHTML("beforeend", classes.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join(""));

    $("#handout-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const r = this.makeHandout({ level: e.currentTarget.level.value });
      $("#handout-error").textContent = r.ok ? "" : r.reason;
    });
    $("#print").addEventListener("click", () => window.print());
    $("#second-form").addEventListener("submit", (e) => { e.preventDefault(); this.askSecondLanguage(); });
    const cls = $("#class-form");
    const priv = this.privateDetails();
    for (const k of Object.keys(priv)) cls[k].value = priv[k];
    cls.addEventListener("input", () => {
      localStorage.setItem(CLASS_STORE, JSON.stringify({ class_label: cls.class_label.value.slice(0, 80), teacher_name: cls.teacher_name.value.slice(0, 80), school_name: cls.school_name.value.slice(0, 80) }));
      this.handoutPrivate = null;
      this.renderHandout();
      document.dispatchEvent(new CustomEvent("docent:private-details"));
    });
    cls.addEventListener("submit", (e) => e.preventDefault());

    $("#publish").addEventListener("click", () => this.confirmPublishByHand());
    this.render();
  }

  /** First press: Lingo Bridge says which languages it speaks (no key, no text sent). Next: the docent asks it to translate. */
  async askSecondLanguage() {
    const list = $("#second-language"), out = $("#second-status"), button = $("#second-form button");
    if (list.value) {
      if (!this.ex.state.handout) { out.textContent = "Make the handout first."; return; }
      if (!this.sendAI?.(`Add ${LANGUAGES[list.value]} to the handout with Lingo Bridge`)) out.textContent = "A translation needs an AI key: press Connect AI at the top of the page.";
      return;
    }
    button.disabled = true;
    out.textContent = "Asking Lingo Bridge…";
    try {
      const { askLanguages } = await import("./live.js");
      const { codes, ms, host } = await askLanguages();
      const known = codes.filter((c) => LANGUAGES[c]);
      if (!known.length) throw new Error("no language this page can print");
      list.innerHTML = known.map((c) => `<option value="${esc(c)}">${esc(LANGUAGES[c])}</option>`).join("");
      list.parentNode.hidden = false;
      button.textContent = "Add it to the handout";
      out.textContent = `Lingo Bridge answered from ${host} in ${(ms / 1000).toFixed(1)} s. To translate, it gets the handout's lines, never your class details, and only after you approve its card.`;
    } catch (error) {
      console.warn("Lingo Bridge did not answer", error);
      out.textContent = "Lingo Bridge did not answer. The English handout works without it.";
    }
    button.disabled = false;
  }

  /** The page's own Publish button: same check and the same question as the agent's. */
  confirmPublishByHand() {
    const check = this.checkPublish();
    const d = $("#publish-dialog");
    $("#publish-summary").textContent = check.ok ? `“${check.title}”, ${check.count} work${check.count > 1 ? "s" : ""}.` : `Warning, empty or unfinished exhibition: ${check.reason}`;
    d.returnValue = "";
    d.showModal();
    d.addEventListener("close", () => {
      if (d.returnValue !== "confirm") return;
      const r = this.publishExhibition();
      this.toast(r.ok ? "Published. The link is under the wall." : r.reason, r.ok ? "#published" : undefined);
    }, { once: true });
  }
}

export const App = { page: new DocentPage(), NODES, words, summary };
if (typeof document !== "undefined") App.page.wire();
