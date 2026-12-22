// The collection's data and its read-only business rules: search, look-up and facts.
// The page (app.js), the site actions (site-actions.js) and the action bridge
// (bridge/bridge-actions.js) all use these same functions, so the gallery and the agents
// always give the same answers. Nothing here touches the page.
import { NODE, RECORDS } from "./records.js";

/** The site folder, so image paths become absolute on whatever origin serves the site. */
const SITE_BASE = new URL("../", import.meta.url);

const BY_ID = new Map(RECORDS.map((record) => [record.id, record]));

/** Period buckets for the page's filter, by year_start. */
export const PERIODS = [
  { id: "ancient", label: "Ancient (before 500)", from: -100000, to: 499 },
  { id: "medieval", label: "Medieval (500–1399)", from: 500, to: 1399 },
  { id: "early-modern", label: "Renaissance & Baroque (1400–1699)", from: 1400, to: 1699 },
  { id: "c18", label: "18th century", from: 1700, to: 1799 },
  { id: "c19", label: "19th century", from: 1800, to: 1899 },
  { id: "modern", label: "1900 and later", from: 1900, to: 100000 },
];

/** Fields searched, with weights: a title hit counts more than a description hit. */
const FIELDS = [
  ["title", 5], ["artist", 5], ["tags", 4], ["classification", 3], ["culture", 3],
  ["medium", 2], ["date", 2], ["description", 1], ["credit", 1],
];

/** Lower-case, accent-free text, so "Hokusai" matches "hokusai" and "Gérôme" matches "gerome". */
export function fold(text) {
  return String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function tokens(query) {
  return fold(query).split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 1 || /\d/.test(word));
}

function haystack(record, field) {
  const value = record[field];
  return fold(Array.isArray(value) ? value.join(" | ") : value);
}

/** Relevance of a record for the query words: 0 when a word is missing everywhere. */
function score(record, words) {
  let total = 0;
  for (const word of words) {
    // Plural-tolerant: "cats" finds "cat", "horses" finds "horse".
    const stem = word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
    let best = 0;
    for (const [field, weight] of FIELDS) {
      if (haystack(record, field).includes(stem)) {
        best = Math.max(best, weight);
      }
    }
    if (!best) {
      return 0;
    }
    total += best;
  }
  return total;
}

/** The absolute image address of a record, on this site's origin. */
export function imageUrl(record) {
  return new URL(record.image, SITE_BASE).href;
}

function overlaps(record, from, to) {
  const start = record.year_start ?? record.year_end;
  const end = record.year_end ?? record.year_start;
  if (start == null) {
    return false;
  }
  return (from == null || end >= from) && (to == null || start <= to);
}

/**
 * Find records. Every filter is optional; with none, the whole collection comes back in
 * its curated order.
 *
 * :param args: {query, classification, year_from, year_to, ids, limit, offset}
 * :return: {total, records} with the matching records in relevance order.
 */
export function find(args = {}) {
  const words = tokens(args.query);
  const classification = args.classification ? fold(args.classification) : null;
  const ids = args.ids ? new Set(args.ids) : null;
  const hits = [];
  RECORDS.forEach((record, index) => {
    if (ids && !ids.has(record.id)) return;
    if (classification && fold(record.classification) !== classification) return;
    if ((args.year_from != null || args.year_to != null) && !overlaps(record, args.year_from, args.year_to)) return;
    const relevance = words.length ? score(record, words) : 1;
    if (relevance) hits.push({ record, relevance, index });
  });
  hits.sort((a, b) => b.relevance - a.relevance || a.index - b.index);
  const offset = args.offset || 0;
  const records = hits.slice(offset, args.limit == null ? undefined : offset + args.limit).map((hit) => hit.record);
  return { total: hits.length, records };
}

/** The summary an agent gets for one search result. */
export function summary(record) {
  return {
    id: record.id,
    title: record.title,
    artist: record.artist,
    date: record.date,
    classification: record.classification ?? null,
    license: record.license,
    image_url: imageUrl(record),
    source_url: record.source_url,
  };
}

/** search_collection: the agents' search, capped at 6 results. */
export function searchCollection(args = {}) {
  const limit = Math.min(Math.max(args.limit ?? 6, 1), 6);
  const { total, records } = find({ ...args, limit });
  return { node: NODE.node, total, results: records.map(summary) };
}

/** get_artwork: one full record, or a refusal that changes nothing. */
export function getArtwork(id) {
  const record = BY_ID.get(String(id ?? "").trim());
  if (!record) {
    const reason = `No artwork with id "${id}" in this collection. Use an id from website_search_collection.`;
    return { ok: false, error: reason, reason };
  }
  return { ...record, image_url: imageUrl(record), image_full: record.image_full ?? null };
}

/** True when the id names a record in this collection. */
export function hasArtwork(id) {
  return BY_ID.has(id);
}

/** Counts by classification, most common first. */
export function classificationCounts() {
  const counts = {};
  for (const record of RECORDS) {
    const name = record.classification || "other";
    counts[name] = (counts[name] || 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
}

/** collection_facts: what this node holds, where it comes from and its licence. */
export function collectionFacts() {
  const years = RECORDS.flatMap((record) => [record.year_start, record.year_end]).filter((year) => year != null);
  const tags = {};
  for (const record of RECORDS) {
    for (const tag of record.tags || []) tags[tag] = (tags[tag] || 0) + 1;
  }
  const themes = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([tag]) => tag);
  const licenses = [...new Set(RECORDS.map((record) => record.license))];
  return {
    node: NODE.node,
    site: NODE.name,
    museum: NODE.museum,
    museum_url: NODE.museum_url,
    official: false,
    note: `Unofficial open-data node. Data and images: ${NODE.museum} Open Access (CC0 / public domain). This site is not the museum and cannot answer about visits, tickets, opening hours or exhibitions.`,
    record_count: RECORDS.length,
    classifications: classificationCounts(),
    year_range: years.length ? [Math.min(...years), Math.max(...years)] : null,
    license: licenses.length === 1 ? licenses[0] : licenses.join(" / "),
    common_subjects: themes,
    snapshot_date: NODE.snapshot_date,
  };
}

export { NODE, RECORDS };
