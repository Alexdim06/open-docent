// The reads Open Docent shares with every other agent site, through its action bridge.
// They return only open-access records the public page already shows, so any origin may call them.
// The teacher's wall, handout and class details stay on the page: no write is shared.
import { lessonReads } from "../js/lesson.js";

const site = new URL("../", import.meta.url);

export async function registerActions(actions) {
  const reply = await fetch(new URL("data/collection.json", site));
  if (!reply.ok) throw new Error(`The collection did not load (${reply.status}).`);
  for (const read of lessonReads(await reply.json(), site)) {
    actions.register({ ...read, availability: "bridge", callerOrigins: ["*"] });
  }
}
