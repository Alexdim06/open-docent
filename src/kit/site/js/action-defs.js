// The three read actions, defined once. The page's site-actions.js and the action
// bridge register these same definitions, so a partner site's agents get exactly the
// tools this site's own agents get (the bridge adds availability and callerOrigins).
import { classificationCounts, collectionFacts, getArtwork, searchCollection } from "./collection.js";

const YEAR = { type: "integer", minimum: -10000, maximum: 2100 };

export function readActions() {
  return [
    {
      name: "search_collection",
      description: "Search this collection. Returns {node, total, results: id, title, artist, date, classification, image_url, source_url}, best first, max 6. Call before naming any artwork; use short keywords, try a synonym if total is 0.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          query: { type: "string", maxLength: 200, description: "Keywords." },
          classification: { type: "string", enum: Object.keys(classificationCounts()), description: "Kind of object." },
          year_from: { ...YEAR, description: "From year (BCE negative)." },
          year_to: { ...YEAR, description: "To year." },
          limit: { type: "integer", minimum: 1, maximum: 6, description: "Default 6." },
        },
      },
      execute: (args) => searchCollection(args),
    },
    {
      name: "get_artwork",
      description: "Full record of one artwork by id: medium, culture, description, tags, credit, license, image_url, source_url. Call before describing a work in detail.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["id"],
        properties: {
          id: { type: "string", minLength: 3, maxLength: 40, description: "Id from a search result." },
        },
      },
      execute: (args) => getArtwork(args.id),
    },
    {
      name: "collection_facts",
      description: "What this site holds: museum name and link, record count, counts by classification, year range, license, common subjects. Call for questions about the collection and before using a classification filter.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, properties: {} },
      execute: () => collectionFacts(),
    },
  ];
}
