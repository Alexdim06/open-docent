# Open Docent

A teacher or visitor describes a lesson or visit ("Plan a 45-minute lesson on water in art
for 12-year-olds"). The docent agent asks three separate agentic museum sites, the
unofficial **Collection Nodes** for Chicago, Cleveland and The Met. Each one is on its own
origin and is asked only after the visitor approves its consent card. The docent then hangs
a cross-museum virtual exhibition on a wall and writes a printable A4 class handout. If a second
language is wanted, it asks Lingo Bridge, an agent site by another team, to translate the handout. Every
work shows its museum, its licence (CC0 / public domain) and a link to its page on the
museum's own website.

Without an AI key everything still works by hand. The landing prompt makes a starter wall
from the bundled copy of all three nodes' data. After that, the visitor can search, add,
reorder (by drag or with the arrow buttons), write notes, make the handout and publish.

## Build and run locally

```shell
node src/docent/build.mjs                       # -> build/docent (git-ignored)
node --test "src/docent/tests/*.test.mjs"

S=vendor/agentic-web/skills/agentify-website/scripts
node $S/serve_site.mjs build/docent --port 8090 --open-as localhost   # http://localhost:8090/
# the three partner nodes (each on its own host name, so the key cookie stays apart)
node $S/serve_site.mjs build/aic --port 8091 --open-as localhost
node $S/serve_site.mjs build/cma --port 8092 --open-as 127.0.0.1
node $S/serve_site.mjs build/met --host ::1 --port 8093

node vendor/agentic-web/conformance/check_site.mjs http://localhost:8090/ --local-site --scripted-only
```

`build.mjs` copies the site and the skill's `runtime/` (unchanged, Apache-2.0,
`LICENSE.txt` kept). It also writes `data/collection.json` and `img/`. These come from
`src/data/out/all.json`, or from `sample/` when that file does not exist yet. The build
then runs the skill's `build_network.mjs` twice, once to build and once with `--check`.

## Origins config

The partner URLs live in `open_docent.hocon` and `agent-manifest.json` with the local-dev
origins from `origins.json`. For production, give the nodes' real origins:

```shell
echo '{"aic":"https://aic.example.org","cma":"https://cma.example.org","met":"https://met.example.org"}' > prod.json
node src/docent/build.mjs --origins prod.json
```

The build swaps each origin in the partner tools, `link_labels` and `allowed_peers`. The
network names (`aic_collection`, `cma_collection`, `met_collection`) and the tool names
stay the same. `_headers` is written for Cloudflare Pages: it sets CORS (`Access-Control-Allow-Origin: *`)
and `Content-Type: application/json` on the public agent files. See `docs/DEPLOY.md`; a
template is in `src/docent/prod.example.json`.

## Network `open_docent`

| Agent | Tools |
|---|---|
| `docent` (front) | `get_exhibition`, `set_exhibition_brief`, `publish_exhibition`, `exhibition_planner`, `handout_writer` |
| `exhibition_planner` | the 3 node networks (called together in one turn, one consent card each, up to 4 results each), then `plan_exhibition` with picks built from their replies (id, note, museum, license); without picks it searches the bundled data |
| `handout_writer` | `get_exhibition`, `make_handout` (writes only from the works' museum data) |

Actions (`site-actions.js`, all wrapping `App.page` in `js/docent.js`, the same methods the
buttons use):

| Action | Effect |
|---|---|
| `get_exhibition` | read |
| `plan_exhibition`, `set_exhibition_brief`, `add_to_exhibition`, `remove_from_exhibition`, `reorder_exhibition`, `make_handout` | write (Undo on the wall) |
| `publish_exhibition` | irreversible. The browser asks first, with the title, the number of works and the link. The link carries the brief and the ids in its hash. Opening it shows a read-only exhibition. |

Default flow (AI mode): the planner never asks the visitor questions. It reads the request and calls the 3 nodes together, in parallel, in one turn. Each node has its own consent card, so the visitor approves or declines each one. The planner then calls `plan_exhibition` with picks built from the replies (about 5 to 6 model calls in all). Picks are checked against the open record: the id must exist, and museum and license must match.

Fallback: when a node declines, fails or is down, the planner uses the picks it has, or calls `plan_exhibition` with no picks. That searches the bundled copy of all three collections, so the wall is never empty.

No key: no model call is made. The landing prompt builds a starter wall from the bundled data (a mix of all three museums). Search, add, reorder, notes, handout and publish then work by hand.

## Linked sites and privacy

- On the consent card the visitor sees the node's label and host, plus the first 140
  characters of the request. **Always allow** skips the card for that host until the page
  is reloaded.
- A request to a node holds only the theme, the age and the number of works. The agents are
  told never to put names in it, but the runtime does not filter requests, so the visitor
  should check the card. The node's network runs in this browser, on the visitor's key, with
  only the read actions the node's bridge shares (`search_collection`, `get_artwork`,
  `collection_facts`). A call costs more than the card's token estimate.
- **Class details** (class, teacher, school) stay in `localStorage`. They reach
  `make_handout` as `sly_data` (`class_label`, `teacher_name`, `school_name`), outside every
  model request. `exhibition_planner`'s `allow.to_downstream.sly_data` is `[]`, so no field
  ever goes to a node.
- Without a key: no model calls at all. The page's own search and buttons do everything.

## Files

`index.html`, `styles.css` (includes the skill's assistant CSS and A4 print CSS),
`js/core.js` (rules, no DOM, tested), `js/docent.js` (page), `site-actions.js`, `site.js`
(the mount from the skill template: the publish dialog, the landing prompt, sly_data),
`open_docent.hocon`, `agent-manifest.json`, `links.json`, `origins.json`, `build.mjs`,
`sample/` (fallback data and its fetch script), `tests/`.
