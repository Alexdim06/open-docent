// The gallery page: search, filters, artwork cards, the detail view and favorites.
// It works without the assistant and without any key. App.page is the one page object:
// the page's own buttons and the assistant's save_favorite action call the same method.
import { NODE, PERIODS, RECORDS, find, getArtwork, hasArtwork, classificationCounts } from "./collection.js";

const PAGE_SIZE = 36;
const $ = (selector) => document.querySelector(selector);

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.filter((child) => child != null));
  return node;
}

function altText(record) {
  return `${record.title}, by ${record.artist}${record.date ? `, ${record.date}` : ""}`;
}

export class App {
  static page = null;

  constructor() {
    this.storageKey = `${NODE.node}-favorites`;
    this.favorites = this.loadFavorites();
    this.shown = PAGE_SIZE;
    this.current = null;
    this.results = [];
  }

  loadFavorites() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.storageKey) || "[]");
      return Array.isArray(saved) ? saved.filter(hasArtwork) : [];
    } catch {
      return [];
    }
  }

  storeFavorites() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.favorites));
    } catch {
      // Private mode or full storage: favorites last for this visit only.
    }
  }

  /** save_favorite: add one artwork to the visitor's favorites on this site. */
  saveFavorite(id) {
    if (!hasArtwork(id)) {
      const reason = `No artwork with id "${id}" in this collection.`;
      return { ok: false, reason, error: reason, field: "id" };
    }
    if (!this.favorites.includes(id)) {
      this.favorites.push(id);
      this.storeFavorites();
      this.renderFavoriteState();
    }
    return { ok: true, favorites: [...this.favorites] };
  }

  /** Remove one artwork from favorites: the page's undo for save_favorite. */
  removeFavorite(id) {
    this.favorites = this.favorites.filter((saved) => saved !== id);
    this.storeFavorites();
    this.renderFavoriteState();
    return { ok: true, favorites: [...this.favorites] };
  }

  toggleFavorite(id) {
    return this.favorites.includes(id) ? this.removeFavorite(id) : this.saveFavorite(id);
  }

  /** Plain copy of the page state. */
  getState() {
    return { node: NODE.node, favorites: [...this.favorites], filters: this.filters() };
  }

  filters() {
    const period = PERIODS.find((p) => p.id === $("#period").value);
    return {
      query: $("#q").value.trim(),
      classification: $("#classification").value || null,
      year_from: period ? period.from : null,
      year_to: period ? period.to : null,
      ids: $("#only-favorites").getAttribute("aria-pressed") === "true" ? this.favorites : null,
    };
  }

  // ---------- Rendering ----------

  mount() {
    this.mounted = true;
    const classification = $("#classification");
    for (const [name, count] of Object.entries(classificationCounts())) {
      classification.append(el("option", { value: name, text: `${name[0].toUpperCase()}${name.slice(1)} (${count})` }));
    }
    const period = $("#period");
    for (const p of PERIODS) {
      if (find({ year_from: p.from, year_to: p.to }).total) {
        period.append(el("option", { value: p.id, text: p.label }));
      }
    }
    $("#search-form").addEventListener("submit", (event) => {
      event.preventDefault();
      this.update();
    });
    let timer = null;
    $("#q").addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => this.update(), 180);
    });
    classification.addEventListener("change", () => this.update());
    period.addEventListener("change", () => this.update());
    $("#only-favorites").addEventListener("click", (event) => {
      const button = event.currentTarget;
      button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
      this.update();
    });
    $("#nav-favorites").addEventListener("click", () => {
      $("#only-favorites").setAttribute("aria-pressed", "true");
      this.update();
    });
    $("#clear-filters").addEventListener("click", () => {
      $("#q").value = "";
      classification.value = "";
      period.value = "";
      $("#only-favorites").setAttribute("aria-pressed", "false");
      this.update();
      $("#q").focus();
    });
    $("#more").addEventListener("click", () => {
      const first = this.shown;
      this.shown += PAGE_SIZE;
      this.renderGrid();
      // Keep keyboard users where the new cards start.
      $(`#grid li:nth-child(${first + 1}) .card-open`)?.focus();
    });
    for (const button of document.querySelectorAll("[data-suggest]")) {
      button.addEventListener("click", () => {
        $("#q").value = button.dataset.suggest;
        this.update();
      });
    }
    const dialog = $("#detail");
    dialog.addEventListener("close", () => {
      if (location.hash.startsWith("#artwork=")) history.replaceState(null, "", location.pathname + location.search);
      this.lastOpener?.focus();
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight") this.step(1);
      if (event.key === "ArrowLeft") this.step(-1);
    });
    $("#detail-close").addEventListener("click", () => dialog.close());
    $("#detail-prev").addEventListener("click", () => this.step(-1));
    $("#detail-next").addEventListener("click", () => this.step(1));
    $("#detail-fav").addEventListener("click", () => this.toggleFavorite(this.current.id));
    window.addEventListener("hashchange", () => this.openFromHash());
    this.update();
    this.openFromHash();
  }

  update() {
    this.shown = PAGE_SIZE;
    this.results = find(this.filters()).records;
    this.renderGrid();
  }

  renderGrid() {
    const grid = $("#grid");
    const items = this.results.slice(0, this.shown).map((record) => this.card(record));
    grid.replaceChildren(...items);
    const total = this.results.length;
    const filtered = this.filters();
    const active = filtered.query || filtered.classification || filtered.year_from != null || filtered.ids;
    $("#result-count").textContent = total
      ? `${total.toLocaleString("en")} ${total === 1 ? "artwork" : "artworks"}${active ? " match" : ""}`
      : "No artworks match. Try fewer words or clear the filters.";
    $("#clear-filters").hidden = !active;
    $("#more").hidden = this.shown >= total;
    $("#more").textContent = `Show more (${Math.max(total - this.shown, 0)} left)`;
  }

  card(record) {
    const saved = this.favorites.includes(record.id);
    const open = el("button", { class: "card-open", type: "button", onclick: (event) => this.openDetail(record.id, event.currentTarget) },
      el("span", { class: "card-frame" },
        el("img", { src: record.image, alt: altText(record), loading: "lazy", decoding: "async", width: 300, height: 300 })),
      el("span", { class: "card-title", text: record.title }),
      el("span", { class: "card-artist", text: record.artist }),
      el("span", { class: "card-date", text: record.date }));
    return el("li", { class: "card", "data-id": record.id },
      open,
      el("div", { class: "card-foot" },
        el("span", { class: "badge", title: "Free to reuse", text: record.license }),
        el("a", { href: record.source_url, target: "_blank", rel: "noopener", class: "source", text: "Museum page", "aria-label": `${record.title} on the ${NODE.museum} website (opens in a new tab)` }),
        el("button", {
          type: "button", class: "fav", "aria-pressed": String(saved),
          "aria-label": `Save ${record.title} to favorites`,
          onclick: () => this.toggleFavorite(record.id),
        }, el("span", { "aria-hidden": "true", text: "♥" }))));
  }

  renderFavoriteState() {
    if (!this.mounted) return;
    const count = this.favorites.length;
    $("#fav-count").textContent = String(count);
    for (const button of document.querySelectorAll("#grid .card")) {
      button.querySelector(".fav").setAttribute("aria-pressed", String(this.favorites.includes(button.dataset.id)));
    }
    if (this.current) {
      const saved = this.favorites.includes(this.current.id);
      $("#detail-fav").setAttribute("aria-pressed", String(saved));
      $("#detail-fav").lastChild.textContent = saved ? " Saved to favorites" : " Save to favorites";
    }
    if (this.filters().ids) this.update();
  }

  openFromHash() {
    const match = location.hash.match(/^#artwork=(.+)$/);
    if (match) this.openDetail(decodeURIComponent(match[1]), null);
  }

  step(delta) {
    const list = this.results.length ? this.results : RECORDS;
    const index = list.findIndex((record) => record.id === this.current?.id);
    if (index < 0) return;
    const next = list[(index + delta + list.length) % list.length];
    this.openDetail(next.id, this.lastOpener);
  }

  openDetail(id, opener) {
    const record = getArtwork(id);
    if (record.ok === false) return;
    this.current = record;
    this.lastOpener = opener;
    const image = $("#detail-img");
    image.src = record.image;
    image.alt = altText(record);
    $("#detail-title").textContent = record.title;
    $("#detail-artist").textContent = record.artist;
    $("#detail-date").textContent = record.date;
    const facts = $("#detail-facts");
    facts.replaceChildren();
    for (const [label, value] of [["Culture", record.culture], ["Classification", record.classification], ["Medium", record.medium],
      ["Dimensions", record.dimensions], ["Credit", record.credit], ["License", record.license === "CC0" ? "CC0 — free to use for any purpose" : record.license], ["Object id", record.id]]) {
      if (value) facts.append(el("dt", { text: label }), el("dd", { text: value }));
    }
    $("#detail-desc").textContent = record.description || "";
    $("#detail-desc").hidden = !record.description;
    const tags = $("#detail-tags");
    tags.replaceChildren(...(record.tags || []).map((tag) => el("li", {}, el("button", {
      type: "button", class: "tag", text: tag,
      onclick: () => {
        $("#q").value = tag;
        $("#detail").close();
        this.update();
        $("#collection").scrollIntoView({ behavior: "smooth" });
      },
    }))));
    $("#detail-source").href = record.source_url;
    const full = $("#detail-full");
    full.hidden = !record.image_full;
    if (record.image_full) full.href = record.image_full;
    this.renderFavoriteState();
    const dialog = $("#detail");
    if (!dialog.open) dialog.showModal();
    $("#detail-title").focus();
  }
}

App.page = new App();
if (typeof document !== "undefined" && document.querySelector("#grid")) {
  App.page.mount();
}
