// Registers this collection's operations with the agent runtime (agent-manifest.json
// "actions.module"). The reads come from js/action-defs.js, shared with the bridge; the
// one write wraps the same App.page method the page's heart buttons call.
import { App } from "./js/app.js";
import { readActions } from "./js/action-defs.js";

export function registerActions(actions) {
  for (const definition of readActions()) {
    actions.register(definition);
  }
  actions.register({
    name: "save_favorite",
    description: "Save one artwork to favorites on this page (this browser only), only when the visitor asks. Id from a search. Returns {ok, favorites}.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["id"],
      properties: {
        id: { type: "string", minLength: 3, maxLength: 40, description: "Id from a search." },
      },
    },
    execute: (args) => App.page.saveFavorite(String(args.id).trim()),
  });
}
