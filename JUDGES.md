# Open Docent in two minutes

No key needed. Open the [live site](https://open-docent.open-docent.workers.dev).

1. Press **Water**. Six works from three museums go on the wall, with a handout.
2. Press **Leave out** next to Chicago. Its four works go, four others arrive from Cleveland and The Met, and the two that were not from Chicago do not move. Press **Undo** on the wall to get them back.
3. Press **Walk it in 3D**. Flat works hang at their real size.
4. Under "About the data" press **Try to fool it**. A made-up work, a false licence and a false museum are refused, with what the open record says.
5. Open the handout and look at the credits: museum, licence and a link for each work.

| What to check | Where |
| --- | --- |
| Each museum is its own site and is asked only after your approval | [`open_docent.hocon`](src/docent/open_docent.hocon), [consent card](docs/screenshots/02-consent-card.png) |
| A museum you left out cannot get back on the wall, not even through an agent | [`core.js`](src/docent/js/core.js), [test](src/docent/tests/core.test.mjs) |
| Class, teacher and school names stay in the browser | [`site-actions.js`](src/docent/site-actions.js), [evidence](qa/evidence.json) |
| Licences and titles match the museums' own records | [`evidence.mjs`](qa/evidence.mjs), [results](qa/evidence.json) |
| Anyone can make a node from an open data file | [`src/kit`](src/kit) |

With a real model on a free Gemini key a full plan took 14 to 28 s ([runs, including the failed ones](qa/REAL-MODEL-TEST.md)). Two plans within a minute can exceed the free limit; the page then uses its bundled copy and says so. No teacher has tested it yet.
