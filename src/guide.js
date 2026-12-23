import { button } from "./controls.js";
import { esc } from "./ui.js?v=organizer1";

const key = "oshi-welcome-v1";
const steps = ["Import", "Dates", "Ticket"];
export function createGuide(t) {
  let step = 0,
    visible = false;
  function start(empty) {
    if (!empty) {
      finish();
      return;
    }
    try {
      visible = !localStorage.getItem(key);
      if (visible) localStorage.setItem(key, "seen");
    } catch {
      visible = true;
    }
  }
  function finish() {
    visible = false;
    try {
      localStorage.setItem(key, "done");
    } catch {}
  }
  function panel() {
    const last = step === steps.length - 1;
    const title = t("guide" + steps[step]);
    return `<section class="welcome" aria-labelledby="guide-title">
      <div class="guide-head"><strong>${esc(t("guideTitle"))} · ${step + 1} / ${steps.length}</strong>
      ${button(t("guideSkip"), "guide-close", "text")}</div>
      <div class="guide-track" aria-hidden="true">${steps.map((_, i) => `<i class="${i <= step ? "filled" : ""}"></i>`).join("")}</div>
      <h2 id="guide-title" tabindex="-1">${esc(title)}</h2>
      <p>${esc(t("guide" + steps[step] + "Body"))}</p>
      <div class="guide-actions">${step ? button(t("guidePrev"), "guide-prev", "soft") : ""}
      ${button(t(last ? "guideDone" : "guideNext"), last ? "guide-close" : "guide-next", "primary")}</div>
    </section>`;
  }
  function action(act, root) {
    const host = root.querySelector("#guide");
    if (!host) return;
    if (act === "guide-close") {
      finish();
      host.replaceChildren();
      (
        root.querySelector("[data-act=add]") ||
        root.querySelector("[data-act=guide-open]")
      )?.focus();
      return;
    }
    step = act === "guide-open" ? 0 : step + (act === "guide-next" ? 1 : -1);
    host.innerHTML = panel();
    host.querySelector("h2").focus();
  }
  return {
    start,
    finish,
    action,
    home: () => `<div id="guide">${visible ? panel() : ""}</div>`,
    settings: () =>
      button(t("guideTitle"), "guide-open", "soft") + '<div id="guide"></div>',
  };
}
