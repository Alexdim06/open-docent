// Mounts the assistant inside the existing page. Load it with:
//   <script type="module" src="site.js"></script>
// The page needs the mount markup from assistant-section.html.
import { App } from "./js/docent.js";
import { withLocalFallback, withAfter, backoffMs } from "./js/core.js";

/**
 * Boots the browser runtime in the page's assistant section.
 *
 * It points the runtime at this folder, so the manifest, network and actions load from
 * the same place as the page. Before each irreversible action, it shows its own
 * confirmation dialog, written for the visitor.
 */
/**
 * Free provider tiers answer 429/503 often. Wrap fetch for chat-completion calls only:
 * up to 3 tries with exponential backoff + jitter (honors Retry-After), and identical
 * successful requests are answered from sessionStorage for the rest of the session.
 */
function hardenProviderFetch() {
  if (window.__docentFetch) return;
  window.__docentFetch = true;
  const real = window.fetch.bind(window);
  const hash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + t.length; };
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input?.url || String(input);
    if (!/\/chat\/completions(\?|$)/.test(url) || init?.method !== "POST" || typeof init.body !== "string") return real(input, init);
    const key = "docent:llm:" + hash(url + init.body);
    try {
      const hit = sessionStorage.getItem(key);
      if (hit) return new Response(hit, { status: 200, headers: { "Content-Type": "text/event-stream" } });
    } catch { /* storage unavailable: no cache */ }
    let resp;
    for (let attempt = 0; attempt < 3; attempt++) {
      try { resp = await real(input, init); } catch (e) { if (attempt === 2 || init.signal?.aborted) throw e; resp = null; }
      if (resp && resp.status !== 429 && resp.status !== 503) break;
      if (attempt === 2) break;
      await new Promise((r) => setTimeout(r, backoffMs(attempt, resp?.headers.get("Retry-After"))));
    }
    if (resp?.ok) {
      try { sessionStorage.setItem(key, await resp.clone().text()); } catch { /* too big or full: skip */ }
    }
    return resp;
  };
}

export class AssistantMount {
  /**
   * The first chat message once the visitor has a key: what the assistant can do here.
   */
  static GREETING = "Tell me who you teach, for how long and on what theme. I will ask the three open museum nodes (you approve each one; if one is unavailable or declined I use the bundled copy), build the exhibition wall and write a printable class handout.";

  /**
   * The confirmation dialog's words for each irreversible action. Name each button after
   * what it does, so that "Cancel" never has two meanings. With no irreversible action,
   * leave this empty.
   */
  static DIALOGS = {
    publish_exhibition: {
      title: "Publish this exhibition?",
      sentence: "This creates a permanent public link to this version of the wall. Anyone with the link can open it, and it cannot be unpublished.",
      confirm: "Publish the link",
      decline: "Keep editing",
    },
  };

  /**
   * Boot the runtime and report the result in the status line.
   *
   * :return: The runtime engine, or null when boot failed.
   */
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    hardenProviderFetch();
    try {
      // Load the runtime here, so a missing or broken runtime is reported too.
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      const streamTurn = booted.engine.streamTurn.bind(booted.engine);
      booted.engine.streamTurn = (text, opts) =>
        withAfter(withLocalFallback(streamTurn(text, opts), () => (/handout/i.test(text) && App.page.ex.state.works.length ? null : App.page.quickPlan(text))), () => App.page.ensureHandout(text));
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      const needsKey = AssistantMount.needsKey(booted.engine);
      status.textContent = needsKey
        ? "Assistant needs your AI provider key. Add it in AI model settings below."
        : "Assistant connected to this page.";
      if (!needsKey) {
        AssistantMount.greet();
      }
      document.querySelector("#ns-input")?.setAttribute("aria-label", "Message to the docent");
      AssistantMount.syncPrivateDetails();
      document.addEventListener("docent:private-details", AssistantMount.syncPrivateDetails);
      return booted.engine;
    } catch (error) {
      // The page must keep working without the assistant.
      status.textContent = "The assistant could not load. You can still use the page directly.";
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /**
   * Tell whether the chat needs the visitor's key before it can answer. This is the same
   * test as the runtime's "API key required" badge in runtime/ui.js.
   *
   * :param engine: The runtime's engine.
   * :return: True when the site uses a real model, does not pay for it, and has no key.
   */
  static needsKey(engine) {
    return !engine.mockLLM
      && !engine.publisherFundedLLM
      && (!engine.byokKey || engine.byokKey === "demo");
  }

  /**
   * Replace the runtime's general first chat message with GREETING. "New chat" keeps the
   * first message, so the greeting stays for the whole visit.
   */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  /**
   * Ask the visitor to confirm actions before they run. One of this page's actions listed
   * in DIALOGS gets this page's dialog. Anything else, such as a partner site's action,
   * gets the runtime's own dialog.
   *
   * :param items: The actions waiting for confirmation, each with action, origin, effect
   *   and arguments.
   * :return: True when the visitor confirms.
   * :raises Error: The site's reason, when its own check refuses the action, or when a
   *   chat form bundles one of this page's DIALOGS actions with other actions.
   */
  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    // This page's dialog shows one action with its details and runs the site's own check.
    // A chat form that bundles such an action with others would skip both, so nothing
    // runs.
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(`Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" needs its own confirmation, so ask the assistant to do that on its own.`);
        }
      }
    }
    // A partner's action can have the same name as one of this page's. It gets the
    // runtime's dialog, which names the partner's origin, and this page's check never runs.
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        // A dialog would offer a button that cannot work. The runtime runs nothing
        // and gives the agent this reason as an "Error from tool" message.
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  /**
   * Ask the visitor, with the runtime's consent card, whether to contact a partner site.
   * Focus the card while it waits, then put focus back in the chat.
   *
   * :param info: What the card shows, such as the partner's label and host and the request.
   * :return: The card's answer, unchanged: "allow", "always" or "decline". The runtime
   *   allows the call when this returns nothing.
   */
  static async consent(info) {
    // defaultConsent() adds the card at once. The card has no role, and the stylesheet
    // hides the status line while it waits, so name the card and focus its title.
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    // Answering the card removes its buttons, so focus may fall to the page body.
    AssistantMount.keepFocusInChat();
    return decision;
  }

  /**
   * Name the newest consent card after its title, for screen readers. Move focus to that
   * title when focus is in the chat or on the page body, not from the page's own form.
   */
  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) {
      return;
    }
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    // A visitor typing in the page's own form keeps focus, and their keystrokes.
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) {
      return;
    }
    // tabIndex -1 lets the title take focus. Enter cannot activate a title, so a stray
    // Enter answers nothing.
    title.tabIndex = -1;
    title.focus();
  }

  /**
   * Work out what the dialog says for one action: its words from DIALOGS, the readable
   * details and the exact call. This is plain data, so tests can check it.
   *
   * :param item: An action waiting for confirmation, with action, origin, effect and
   *   arguments.
   * :return: The title, sentence, button labels, details, exact call text and the
   *   site's refusal, if any.
   */
  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      // The dialog then opens the exact call, and the visitor decides.
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details: details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  /**
   * Give the readable details of one irreversible action, such as items, total, name,
   * email and what undoing it would cost, from the page's own read-only operations, so
   * no rule is copied here. When the operation's own check refuses the call, return
   * {refusal: reason}, and review() opens no dialog.
   *
   * :param action: The action name.
   * :param args: The action's arguments.
   * :return: Details by label, {refusal: reason}, or {} when the action has none.
   */
  static reviewDetails(action, args) {
    if (action === "publish_exhibition") {
      const check = App.page.checkPublish();
      // No refusal: the visitor still sees the question, with a clear warning.
      if (!check.ok) {
        return { "Warning": `Empty or unfinished exhibition. ${check.reason}` };
      }
      return { "Title": check.title, "Works": check.count, "Link": check.link };
    }
    return {};
  }

  /**
   * Open the confirmation dialog: a question, a plain sentence, the readable details,
   * the exact call under "Technical details", and two buttons.
   *
   * :param content: What the dialog says, from dialogContent().
   * :param resolve: Receives true when the visitor confirms, and false otherwise.
   */
  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    // Start on the heading, which Enter cannot activate, so a stray Enter confirms nothing.
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);
    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      // Without readable details, open the exact call, so the visitor still sees it.
      exact.open = true;
    }
    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", dialog.close.bind(dialog, "confirm"));
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", dialog.close.bind(dialog, "decline"));
    // Escape also closes the dialog, without "confirm".
    dialog.addEventListener("close", AssistantMount.finishDialog.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  /**
   * Remove the closed dialog and report the visitor's choice.
   *
   * :param dialog: The dialog that just closed.
   * :param resolve: Receives true when the visitor pressed the confirm button.
   */
  static finishDialog(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === "confirm");
  }

  /**
   * Put focus back in the chat input when a dialog or the consent card left it on the
   * page body. A chat form disables its controls when it is sent, so focus can fall to
   * the body, and the next Tab would start at the top of the page.
   */
  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

/**
 * The visitor's class details go to make_handout as sly_data: never into a model request,
 * and never to a partner (exhibition_planner's to_downstream passes no fields).
 */
AssistantMount.syncPrivateDetails = function syncPrivateDetails() {
  const engine = AssistantMount.engine;
  if (!engine) return;
  const d = App.page.privateDetails();
  for (const [k, v] of Object.entries(d)) {
    if (v) engine.slyData[k] = v; else delete engine.slyData[k];
  }
};

/** The landing prompt: to the docent when a key is set, otherwise the no-key quick plan. */
AssistantMount.plan = function plan(text) {
  const note = document.querySelector("#plan-note");
  const engine = AssistantMount.engine;
  const input = document.querySelector("#ns-input");
  if (engine && !AssistantMount.needsKey(engine) && input) {
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    document.querySelector("#ns-send")?.click();
    note.textContent = "Sent to the docent. Watch the wall fill as it works.";
    document.querySelector("#assistant").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  const r = App.page.quickPlan(text);
  note.textContent = r.added
    ? `No AI key yet, so I searched the bundled collections for “${r.theme}” and put ${r.added} works on the wall. Edit them, or add a key in ⚙ AI model settings to let the docent plan with the museum nodes.`
    : `No AI key yet. I searched the bundled collections for “${r.theme}”: ${r.found} matches below. Add works to the wall, or add a key in ⚙ AI model settings.`;
  const handoutLevel = document.querySelector("#handout-level");
  if (handoutLevel) handoutLevel.value = r.level;
  document.querySelector(r.added ? "#wall" : "#finder").scrollIntoView({ behavior: "smooth", block: "start" });
};

if (typeof document !== "undefined") {
  const form = document.querySelector("#plan-form");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = form.querySelector("textarea").value.trim() || form.querySelector("textarea").placeholder;
    AssistantMount.plan(text);
  });
  form?.querySelector("textarea").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
  });
  document.querySelector(".chips")?.addEventListener("click", (e) => {
    const chip = e.target.closest("button[data-prompt]");
    if (!chip) return;
    form.querySelector("textarea").value = chip.dataset.prompt;
    form.requestSubmit();
  });
}

// Boot only in a browser. Node tests import this file to check the dialog's words.
if (typeof window !== "undefined") {
  await AssistantMount.start();
}
