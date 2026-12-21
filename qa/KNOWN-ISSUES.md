# Known issues

## BYOK settings panel accessibility (vendored runtime)
Checked with Playwright on Docent and a node (qa/local/a11y-byok.mjs). The panel ("AI model settings", ids ns-*) is rendered by `third_party/agentify-website/runtime` (ui.js), not by our code, so it is not modified. Every control has a non-empty accessible name: the summary, the saved-setup select, the key input, "Save and start", the two connect buttons, "Advanced settings", and in the closed details "Save setup" and "Delete setup" (text only, no aria-label; they say what they do but not which setup). Provider links carry a decorative arrow glyph and the "Manage this key on ..." links have no extra context. Upstream fix, if wanted: add aria-labels there.
