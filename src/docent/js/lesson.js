// The two reads Open Docent shares with every other agent site (bridge/bridge-actions.js).
// Both are pure: they read the open records, keep nothing and never touch a teacher's wall.
import { Exhibition, LEVELS, checkPick, defaultQuestions, encodeShare, notEnglish, parseRequest, planExhibition, refusalText } from "./core.js";

/**
 * :param records: The bundled open-access records of the three museums.
 * :param site: Open Docent's own address, for the link and the image addresses.
 */
export function lessonReads(records, site) {
  return [
    {
      name: "suggest_exhibition",
      description: "A ready classroom exhibition for a theme, across three open museum collections: 1 to 8 open-access works with museum, license, source and two looking questions each, and a link that opens it as a wall with a 3D walk. Saves nothing. Use plain English words for the theme.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["theme"],
        properties: {
          theme: { type: "string", minLength: 2, maxLength: 120, description: "What the lesson is about, e.g. water." },
          audience: { type: "string", maxLength: 120, description: "Who it is for, e.g. 12-year-olds. No names." },
          level: { type: "string", enum: LEVELS, description: "Default: read from audience." },
          count: { type: "integer", minimum: 1, maximum: 8, description: "Number of works. Default 6." },
        },
      },
      execute: ({ theme, audience = "", level, count = 6 }) => {
        if (notEnglish(theme)) return { ok: false, reason: "The records are in English. Give the theme in English." };
        const ex = new Exhibition(records), plan = planExhibition(ex, records, { theme, audience, count });
        if (!plan.ok) return plan;
        const used = new Set(), forLevel = level || parseRequest(audience).level;
        return {
          ok: true,
          title: ex.state.brief.title,
          level: forLevel,
          ...(plan.weak && { note: "Few works show the whole theme; some show only a part of it." }),
          works: plan.wall.map((w, i) => {
            const r = ex.byId.get(w.id);
            return { ...w, source_url: r.source_url, image_url: new URL(r.image, site).href, questions: defaultQuestions(r, forLevel, i, used) };
          }),
          link: new URL(encodeShare(ex.state), site).href,
        };
      },
    },
    {
      name: "check_work",
      description: "Compare what somebody says about an artwork (its museum, its license) with the open record. Returns {ok, reason, record}. Use before repeating a license or a museum you were told.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["id"],
        properties: {
          id: { type: "string", minLength: 3, maxLength: 40, description: "Work id, e.g. cma:136510." },
          museum: { type: "string", maxLength: 80 },
          license: { type: "string", maxLength: 40 },
        },
      },
      execute: (claim) => {
        const ex = new Exhibition(records), r = ex.byId.get(claim.id), wrong = checkPick(ex, claim);
        return {
          ok: !wrong,
          ...(wrong && { reason: refusalText(wrong) }),
          ...(r && { record: { id: r.id, title: r.title, artist: r.artist, date: r.date, license: r.license, source_url: r.source_url } }),
        };
      },
    },
  ];
}
