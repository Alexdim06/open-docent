# QA: redesigned Docent landing (short check)

Scope: landing only, no document audit. Build served from `build/docent` (`npm run serve`), no model calls, no push or deploy.
Viewports: 375x812 (mobile, touch) and 1440x900 (desktop). Themes: light and dark (via `colorScheme`).

## Results

| Check | Result |
|---|---|
| `npm test` (selftests + docent node tests) | PASS, 10/10 docent tests, selftests OK for aic, cma, met |
| `qa/starter_wall_mix.mjs` | PASS, 16/16 starter walls use all 3 museums |
| `check_site.mjs --local-site --scripted-only` on localhost:8090, localhost:8091, 127.0.0.1:8092, [::1]:8093 | PASS on all 4 (P3 grounded, P4 asks, P5 partner, P6 key all pass; real-model request skipped by design) |
| `qa/local/walk.mjs` (shots mode) | PASS, all checks. No element was renamed, so `walk.mjs` is unchanged. Its run overwrote tracked `docs/screenshots/*.png`; those were restored with `git checkout`. |
| Horizontal scroll | PASS. scrollWidth = clientWidth at 375 and 1440, both themes. |
| Primary action in first screen | PASS. "Plan an exhibition" bottom edge at 378px of 812 (mobile) and 467px of 900 (desktop). |
| Console errors and failed requests | PASS. None in any run. |
| Reduced motion | PASS. Fly animation: 5 animations without the preference, 0 with `prefers-reduced-motion: reduce`. Final transforms are `none`. |
| Connect AI keyboard and focus return | PASS. Reached by Tab at both sizes (desktop after 16 Tabs, mobile after 11). Enter opens the panel and moves focus to the key field. "Done" closes it and focus returns to `#ai-open`. |
| Contrast of text in both themes | PASS. No measured text below 4.5:1 (see below). |

## Tab order (desktop, same hero order on mobile)

1 Skip to content, 2 Open Docent (brand), 3 Docent, 4 Wall, 5 Find works, 6 Handout, 7 About the data, 8 Theme toggle, then in the hero: 9 `#plan-input` (textarea), 10 Plan an exhibition, 11 Water, 12 Animals, 13 Night, 14 Flowers, 15 Connect AI (optional). Mobile skips the nav links 3-7 (they are hidden in the topbar at that width), so the hero starts at stop 4 after the theme toggle.

Focus is visible on every stop: 3px `--focus` outline. The textarea has no outline of its own; the visible ring comes from `.plan-row:focus-within`, which is present in both themes.

## Contrast

The hero is always dark: `.hero` forces the dark tokens and a dark background (`#0f0c0a` with gradients and an overlay), in both themes. Light text there measures about 8:1 or higher (for example, the lede `#b3a998` on `#0f0c0a` is about 8.4:1). A first automated pass reported 1.06 to 2.08 for hero text. That was a measurement error: the script used the light page background and ignored the hero's own background. It is not a finding.

Outside the hero, the measured minimums were:
- light: `.muted` 7.1:1, footer text 6.5:1, handout kicker 7.5:1, handout label 4.9:1 (taken from a dark element, not a light one)
- dark: `.muted` 7.5:1, handout note label 6.9:1, About text 14.7:1

No failures below 4.5:1.

## Tap targets on mobile (44px rule)

50 elements are under 44px in one dimension. Most are 32 to 39px tall: AI panel inputs and buttons, the wall and handout form controls, the finder select, "Add to wall" and "Make handout". Hero controls pass: the CTA is 48px tall and the topic chips have `min-height: 44px`.

Worst offenders, all below 24px (the WCAG 2.2 AA minimum):
- "Find works" nav link: 78x18
- "Museum page" links on wall cards: 84x19
- "10 website actions" summary: 283x18
- Brand link "Open Docent": 130x29

Severity: medium. Only the header and card links fall below 24px. The 44px rule is a stricter (AAA) target, and the main hero controls already meet it.

## Mobile network graphic (empty circles)

Confirmed. At 640px and below, CSS hides `.node text` and `.node .sub`, so the three museum circles and the agent circle show no labels. The legend under the graph still reads "Chicago 4 works", "Cleveland 1 work", "The Met 1 work", so the information is not lost, but the diagram reads as anonymous dots.
Severity: low (cosmetic and comprehension; the legend carries the data).
Possible fix: show short labels (AIC, CMA, Met) at mobile sizes, or hide the graph on mobile.

## "Handout ready" toast on mobile

Confirmed overlap. The toast is `position: fixed`, bottom 20px, 68px tall on mobile. It has `role="status"` and disappears after 6 seconds. While the wall is on screen it covers the image of the 4th wall card. While the handout form is on screen it covers the Teacher and School fields.
- It does not cover any buttons on the wall (the arrows and "Take off" stay visible).
- It is not dismissible, and it is a link to the handout.

Severity: low. Transient, non-blocking, and no controls are hidden. Possible fix: move it to the top below the sticky topbar, or add a close button.

## Other notes (not blocking)

- Escape does not close the Connect AI panel. It is a `<details>` element and has no Escape handler. Focus stays inside it. The "Done" button works. Severity: low.
- "Connect AI (optional)" appears twice in the accessibility tree (the button in the hero and the summary title of the panel). Both are labelled the same, so screen-reader users hear the name twice. Severity: low.

## Method and artefacts

Playwright (chromium, from `qa/local/node_modules`) with scripted checks. Scratch scripts and screenshots are outside the repo, in the session scratchpad. The servers were stopped at the end (ports 8090 to 8093 are free). No files were changed except this report.
