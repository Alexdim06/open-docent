# Architecture

Open Docent is five static sites and one data snapshot. There is no server.

| Piece | Where | Role |
|---|---|---|
| Open Docent | `src/docent/` to `build/docent` | Chat, exhibition wall, handout, publish. Agents: `docent`, `exhibition_planner`, `handout_writer`. Bundles `collection.json` (1004 works) for the no-key mode and as fallback. |
| Collection Nodes | `src/nodes/{aic,cma,met}` to `build/{aic,cma,met}` | One open agentic site per museum, built by the Collection Node Kit. Network `<node>_collection`, front agent `<node>_curator`. |
| Bridge | `build/<node>/bridge/` | Shares `search_collection`, `get_artwork`, `collection_facts` (reads only) with other origins. |
| Docent bridge | `src/docent/bridge/` | Shares `suggest_exhibition` and `check_work` (reads only) with any origin. |
| Data snapshot | `src/data/out/` | CC0 / public-domain records and thumbnails, schema in `src/contracts/artwork.schema.json`. |
| Runtime | `third_party/agentify-website/runtime/` | Cognizant AI Lab runtime, copied unchanged into each build. |

Flow: the visitor's browser loads the Docent, runs its agent network with the visitor's own model key, and asks each node's network through the bridge after a consent card. Results are placed on the wall by the same functions the buttons use. See the diagrams in the root README, and `src/contracts/README.md` for the exact actions and arguments.
