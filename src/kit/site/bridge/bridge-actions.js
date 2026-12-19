// The reads this site shares with every other agent site, through its action bridge.
// They return only what the public gallery already shows (open-access, CC0 records),
// so they are shared with "*". The write (save_favorite) is never shared.
import { readActions } from "../js/action-defs.js";

const EVERY_SITE = ["*"];

export function registerActions(actions) {
  for (const definition of readActions()) {
    actions.register({ ...definition, availability: "bridge", callerOrigins: EVERY_SITE });
  }
}
