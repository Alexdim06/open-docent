# Open Docent in two minutes

No key needed. Open the [live site](https://open-docent.open-docent.workers.dev). Or watch the [film, 1:56](https://youtu.be/NXydgJ1gbKI) first.

1. Press **Water**. The page asks the three museum sites live, without a key or an AI model: watch the questions leave in the brass pipes and the answers re-hang each gallery. Six works from three museums come down to the lesson hall, with a handout. Open **See each answer** under the building for every question, count and time.
2. Press **Leave out** next to Chicago. Its works go back upstairs, others arrive from Cleveland and The Met, and the works that were not from Chicago stay. Press **Undo** on the wall to get them back.
3. Step into **Chicago**, **Cleveland**, **The Met** or **Your lesson hall**: four different rooms you can walk through. Flat works hang at their real size. At a work, press **Take it off the wall**: drag to turn it right round, scroll or double-click to come closer, or use the magnifier. The architecture, the people and the backs of the works are invented; the label on the back is the museum's record.
4. Press **Watch the agents work (recorded)**. It replays one real run of the agents, step by step, with the times they took: three approvals, each museum's own search, the picks and the questions. The page then checks the recorded picks again: open **See the check, work by work** above the wall to read what the agent said next to what the open record says.
5. Press **Class** at the top. This is what the pupils get from a share link: the works, questions to look with and the same 3D walk. **Teacher** takes you back; nothing was published. The class page starts with one question a thumbnail cannot answer, *Which one is bigger in real life?*, with the sizes from the museums' own records ([`size.js`](src/docent/js/size.js)). After the guess, one button puts you in front of the big one in the 3D hall. Then press **Play: find the detail**: a small piece of one picture, and you walk the hall to find which work it is from ([`hunt.js`](src/docent/js/hunt.js)). The question appears only when two works on the wall differ enough in size.
6. Under "About the data" press **Try to fool it**. A made-up work, a false licence and a false museum are refused, with what the open record says.
7. Open the handout and look at the credits: museum, licence and a link for each work. Press **Ask Lingo Bridge**: an agent site by another team answers live which languages it speaks. With a key, pick one and the docent has that team's agent translate the sheet, after you approve its card.

| What to check | Where |
| --- | --- |
| Each museum is its own site and is asked only after your approval | [`open_docent.hocon`](src/docent/open_docent.hocon), [consent card](docs/screenshots/02-consent-card.png) |
| A museum you left out cannot get back on the wall, not even through an agent | [`core.js`](src/docent/js/core.js), [test](src/docent/tests/core.test.mjs) |
| Class, teacher and school names stay in the browser | [`site-actions.js`](src/docent/site-actions.js), [evidence](qa/evidence.json) |
| Licences and titles match the museums' own records | [`evidence.mjs`](qa/evidence.mjs), [results](qa/evidence.json) |
| The recorded run is a real one | [raw log](qa/recorded-run.json), [how it becomes steps](qa/make_recording.mjs), [test](src/docent/tests/core.test.mjs) |
| Another agent site can ask Open Docent for a whole lesson and get a link that opens it | [`lesson.js`](src/docent/js/lesson.js), [bridge](src/docent/bridge/bridge-actions.js), [test](src/docent/tests/lesson.test.mjs) |
| Another agent can find all four sites from one address | [`ai-catalog.json`](https://open-docent.open-docent.workers.dev/.well-known/ai-catalog.json), [test](src/docent/tests/catalog.test.mjs) |
| Another team's agent adds a second language, and the page checks it before printing | [`open_docent.hocon`](src/docent/open_docent.hocon) (`handout_translator`), [`core.js`](src/docent/js/core.js), [test](src/docent/tests/translate.test.mjs) |
| Anyone can make a node from an open data file | [`src/kit`](src/kit) |

With a real model on a free Gemini key a full plan took 14 to 32 s ([runs, including the failed ones](qa/REAL-MODEL-TEST.md)). Two plans within a minute can exceed the free limit; the page then uses its bundled copy and says so. No teacher has tested it yet.
