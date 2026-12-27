// The museum sites' own search (src/kit/site/js/collection.js) run over any list of records.
import { readFileSync } from "node:fs";
const code = readFileSync(new URL("../../kit/site/js/collection.js", import.meta.url), "utf8")
  .replace(/import \{ NODE, RECORDS \} from "[^"]+";/, "let RECORDS = []; const NODE = {}; export const use = (r) => { RECORDS = r; };")
  .replace("import.meta.url", '"http://x/js/a.js"');
const m = await import(`data:text/javascript,${encodeURIComponent(code)}`);
export const find = (records, args) => { m.use(records); return m.find(args).records; };
