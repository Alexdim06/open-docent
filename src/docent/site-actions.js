// Registers Open Docent's operations with the agent runtime (agent-manifest.json
// "actions.module"). Each action wraps an App.page method the page's own buttons use.
import { App } from "./js/docent.js";
import { LANGUAGES } from "./js/core.js";

const page = App.page;
const ID = { type: "string", maxLength: 40, description: "Work id, e.g. cma:136510." };
const obj = (properties, required = []) => ({ type: "object", additionalProperties: false, properties, required });

const ACTIONS = [
  {
    name: "search_all_local",
    description: "Search the bundled copy of all three nodes' data (offline). Use when a partner did not answer. Returns {total, results: id, title, artist, date, node, kind}, max 6.",
    effect: "read",
    inputSchema: obj({
      query: { type: "string", maxLength: 120, description: "Plain words." },
      node: { type: "string", enum: ["aic", "cma", "met"] },
      classification: { type: "string", maxLength: 40, description: "painting, print..." },
      year_from: { type: "integer" },
      year_to: { type: "integer" },
      limit: { type: "integer", minimum: 1, maximum: 6 },
    }),
    execute: (a) => page.searchLocal(a),
  },
  {
    name: "plan_exhibition",
    description: "Fill the wall and set the brief; replaces the wall. With picks [{id, note, museum, license}] taken from the museum nodes' replies the wall is exactly those, in that order. Without picks (fallback when nodes did not answer) it searches the bundled copy of all three collections. Returns wall and more (id, title, artist, date, museum, license). Undoable.",
    effect: "write",
    inputSchema: obj({
      theme: { type: "string", maxLength: 120 },
      audience: { type: "string", maxLength: 120 },
      duration_min: { type: "integer", minimum: 5, maximum: 480 },
      title: { type: "string", maxLength: 120 },
      picks: { type: "array", maxItems: 24, items: obj({ id: ID, note: { type: "string", maxLength: 200 }, museum: { type: "string", maxLength: 60 }, license: { type: "string", maxLength: 120 } }, ["id"]) },
    }, ["theme"]),
    execute: (a) => page.planExhibition(a),
  },
  {
    name: "get_exhibition",
    description: "Read the wall now: brief, works in order (museum data, note, url), version, links. Call before changing or describing it; the visitor can edit too.",
    effect: "read",
    inputSchema: obj({}),
    execute: () => page.getExhibition(),
  },
  {
    name: "get_wall_rows",
    description: "The wall as compact rows {id, title, artist, date, museum} only, for writing the handout cheaply.",
    effect: "read",
    inputSchema: obj({}),
    execute: () => page.getWallRows(),
  },
  {
    name: "set_exhibition_brief",
    description: "Set title, audience, duration and theme, when the visitor describes their lesson or visit. Undoable.",
    effect: "write",
    inputSchema: obj({
      title: { type: "string", maxLength: 120 },
      audience: { type: "string", maxLength: 120 },
      duration_min: { type: "integer", minimum: 5, maximum: 480 },
      theme: { type: "string", maxLength: 120 },
    }, ["title", "audience", "duration_min", "theme"]),
    execute: (a) => page.setExhibitionBrief(a),
  },
  {
    name: "leave_out_museum",
    description: "Leave a museum out when the visitor does not want it (out true), or allow it again (out false). Its works leave the wall and the best matches from the other museums take their places. Undoable.",
    effect: "write",
    inputSchema: obj({ museum: { type: "string", enum: ["aic", "cma", "met"] }, out: { type: "boolean" } }, ["museum", "out"]),
    execute: (a) => page.leaveOutMuseum(a),
  },
  {
    name: "add_to_exhibition",
    description: "Add one work to the end of the wall, when the visitor asks for an exhibition or work. Optional note from its museum data. Only bundled ids work. Undoable.",
    effect: "write",
    inputSchema: obj({ id: ID, note: { type: "string", maxLength: 400 } }, ["id"]),
    execute: (a) => page.addToExhibition(a),
  },
  {
    name: "remove_from_exhibition",
    description: "Take one work off the wall, only when asked. Undoable.",
    effect: "write",
    inputSchema: obj({ id: ID }, ["id"]),
    execute: (a) => page.removeFromExhibition(a),
  },
  {
    name: "reorder_exhibition",
    description: "New order: every id on the wall exactly once (read get_exhibition first). Undoable.",
    effect: "write",
    inputSchema: obj({ ids: { type: "array", items: ID, minItems: 1, maxItems: 24 } }, ["ids"]),
    execute: (a) => page.reorderExhibition(a),
  },
  {
    name: "make_handout",
    description: "Render the printable handout, only when asked. intro: 2-4 sentences from get_exhibition facts only. works: up to 3 looking questions per id; never state facts the data lacks. The page adds the class's private details.",
    effect: "write",
    // The visitor's class details reach the page here, outside every model request.
    slyData: { reads: ["class_label", "teacher_name", "school_name"] },
    inputSchema: obj({
      level: { type: "string", enum: ["primary", "secondary", "adult"] },
      intro: { type: "string", maxLength: 900 },
      works: { type: "array", maxItems: 24, items: obj({ id: ID, questions: { type: "array", maxItems: 3, items: { type: "string", maxLength: 220 } } }, ["id", "questions"]) },
    }, ["level"]),
    execute: (a, ctx) => {
      const s = ctx?.slyData || {};
      const priv = Object.keys(s).length ? { class_label: s.class_label || "", teacher_name: s.teacher_name || "", school_name: s.school_name || "" } : undefined;
      return page.makeHandout(a, priv);
    },
  },
  {
    name: "get_handout_text",
    description: "The handout's own lines, numbered: the intro, then every question. For the partner that translates.",
    effect: "read",
    inputSchema: obj({}),
    execute: () => page.getHandoutText(),
  },
  {
    name: "translate_handout",
    description: "Print Lingo Bridge's translation under the handout's English lines. lines: every line of get_handout_text once, translated, same order. Undoable.",
    effect: "write",
    inputSchema: obj({
      language: { type: "string", enum: Object.keys(LANGUAGES) },
      lines: { type: "array", minItems: 1, maxItems: 73, items: { type: "string", maxLength: 1400 } },
    }, ["language", "lines"]),
    execute: (a) => page.translateHandout(a),
  },
  {
    name: "publish_exhibition",
    description: "Freeze the wall into a permanent public share link, only when asked. Cannot be unpublished; the browser asks the visitor. Needs a title and one work. Returns the link.",
    effect: "irreversible",
    inputSchema: obj({}),
    execute: () => page.publishExhibition(),
  },
];

export function registerActions(actions) {
  for (const a of ACTIONS) actions.register(a);
}
