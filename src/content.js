(() => {
  "use strict";
  const key = "__enCroissantContentScript";
  if (globalThis[key]) return;
  const { getContext, deepLink } = globalThis.EnCroissantExtension;
  const label = "Analyze in En Croissant";
  const buttons = new Map();
  let timer = null;
  let interval = null;
  let observer = null;
  let running = false;

  function removeAll() {
    for (const button of buttons.values()) button.remove();
    buttons.clear();
  }

  function ownsNode(node) {
    for (const button of buttons.values()) if (button.contains(node)) return true;
    return false;
  }

  function activate(event) {
    const button = event.currentTarget;
    const current = getContext(document, location.href);
    if (!current || !event.isTrusted) {
      event.preventDefault();
      if (!current) reconcile();
      return;
    }
    button.href = deepLink(current.gameUrl);
    event.stopPropagation();
  }

  function createButton(kind) {
    const button = document.createElement("a");
    button.dataset.enCroissant = "analyze";
    const logo = document.createElement("span");
    logo.className = "ec-analyze__logo";
    logo.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.className = "ec-analyze__label";
    text.textContent = label;
    button.append(logo, text);
    button.className =
      kind === "lichess"
        ? "ec-analyze ec-analyze--lichess button button-metal"
        : "ec-analyze ec-analyze--chess cc-button-component cc-button-secondary";
    button.title = "Open this game in the En Croissant desktop app (installation required)";
    button.setAttribute("aria-label", label);
    button.addEventListener("click", activate);
    button.addEventListener("auxclick", activate);
    return button;
  }

  function place(button, { element, insert }) {
    if (insert === "afterFirstChild") {
      const first = Array.from(element.children).find((child) => child !== button);
      if (!first) {
        if (button.parentElement !== element) element.append(button);
      } else if (first.nextElementSibling !== button) {
        first.after(button);
      }
    } else if (button.parentElement !== element) {
      element.append(button);
    }
  }

  function reconcile() {
    timer = null;
    const context = getContext(document, location.href);
    if (!context) {
      removeAll();
      return;
    }
    const href = deepLink(context.gameUrl);
    const live = new Set(context.targets.map((target) => target.element));
    for (const [element, button] of buttons) {
      if (!live.has(element)) {
        button.remove();
        buttons.delete(element);
      }
    }
    for (const target of context.targets) {
      let button = buttons.get(target.element);
      if (!button || button.dataset.kind !== target.kind) {
        button?.remove();
        button = createButton(target.kind);
        button.dataset.kind = target.kind;
        buttons.set(target.element, button);
      }
      if (button.getAttribute("href") !== href) button.setAttribute("href", href);
      place(button, target);
    }
  }

  function schedule() {
    if (running && timer === null) timer = setTimeout(reconcile, 100);
  }

  function start() {
    if (running) return;
    running = true;
    observer = new MutationObserver((records) => {
      if (records.some((record) => !ownsNode(record.target))) schedule();
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class", "hidden", "aria-hidden", "href", "style"],
    });
    interval = setInterval(() => {
      if (!document.hidden) schedule();
    }, 1000);
    reconcile();
  }

  function stop() {
    running = false;
    observer?.disconnect();
    clearInterval(interval);
    clearTimeout(timer);
    timer = null;
    removeAll();
  }

  addEventListener("popstate", schedule);
  addEventListener("hashchange", schedule);
  addEventListener("pagehide", stop);
  addEventListener("pageshow", start);
  document.addEventListener("visibilitychange", schedule);
  globalThis[key] = { stop };
  start();
})();
