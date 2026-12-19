# Contracts between the parts (do not change without the PM)

## Layout and owners
| Folder | Owner | What |
|---|---|---|
| `src/data/` | dev-data | Fetch scripts → `src/data/out/<node>.json` (array of artwork records) + `src/data/out/img/<node>-<id>.jpg` |
| `src/kit/` | dev-node | Collection Node Kit: `node src/kit/make_node.mjs --config <cfg.json> --data <records.json> --img <dir> --out <dir>` builds a full agentic site |
| `src/nodes/<aic|cma|met>/config.json` | dev-node | Per-node config for the kit (name, colours, origin, about text) |
| `src/docent/` | dev-docent | Open Docent site (hand-written, uses the same runtime) |
| `build/` (generated, git-ignored) | scripts | `build/aic`, `build/cma`, `build/met`, `build/docent` |
| `qa/` | QA | Tests and `QA-REPORT.md` only |

Runtime: copy of `vendor/agentic-web/skills/agentify-website/runtime/` (Apache-2.0, keep LICENSE.txt). Never edit `vendor/`.

## Records
Every record matches `artwork.schema.json`. Only open access (CC0 / public domain) objects. 250–400 records per node, varied periods and media, chosen so the themes below have hits in every node: light, water, portrait, animals, city, war, music, mythology, everyday life, nature/landscape, the sea, women artists, Japan, ancient Egypt, Renaissance, Impressionism.

## Collection Node: agent actions (site actions, also shared to peers through the bridge)
| Action | Effect | Args | Returns |
|---|---|---|---|
| `search_collection` | read | `{query?: string, classification?: string, year_from?: int, year_to?: int, limit?: int<=12}` | `{node, total, results:[{id,title,artist,date,classification,image_url,source_url,license}]}` — `image_url` absolute |
| `get_artwork` | read | `{id: string}` | full record with absolute `image_url`, or `{ok:false,error}` |
| `collection_facts` | read | `{}` | `{node, museum, record_count, classifications:{...}, year_range:[a,b], license}` |
| `save_favorite` | write (undoable) | `{id}` | `{ok, favorites:[id]}` (localStorage, own origin only) |

Bridge shares only the three reads, with `"*"` (reads only; never share writes with `"*"`).
Network name per node: `aic_collection`, `cma_collection`, `met_collection`; front agent `<node>_curator`.

## Open Docent: actions
| Action | Effect |
|---|---|
| `search_all_local` | read: searches the bundled copy of all 3 nodes' data (no-key / offline fallback) |
| `add_to_exhibition` `{id, note?}` / `remove_from_exhibition` `{id}` / `reorder_exhibition` `{ids}` | write (undoable) |
| `set_exhibition_brief` `{title, audience, duration_min, theme}` | write |
| `get_exhibition` | read |
| `make_handout` `{level: "primary"|"secondary"|"adult"}` | write: renders the printable handout panel |
| `publish_exhibition` | **irreversible**: freezes the exhibition and produces a permanent share link (URL hash with the ids). Must ask first |

Partners: the three node networks by URL, in `allowed_peers`.

## Origins (local dev)
aic `http://localhost:8091`, cma `http://127.0.0.1:8092`, met `http://[::1]:8093`, docent `http://localhost:8090`. Production: four separate Cloudflare Pages projects (decided by the manager).

## LLM (zero cost)
Default `llm_router` = Otari (as the reference runtime). BYOK presets: Otari, OpenRouter, Gemini (OpenAI-compatible endpoint), Groq, Ollama. Never a key in files. No paid API keys.
