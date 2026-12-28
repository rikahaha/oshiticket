// One temporary history entry belongs to the current detail stack. Both
// native Back and the visible header button use the same parent rules.
export function connectBack(root, locked) {
  const history = window.history;
  if (!history) return () => {};
  history.scrollRestoration = "manual";
  let leaving = false;
  const back = () => root.querySelector(".navigation-back");
  const sync = () => {
    if (leaving) return;
    if (back() && !history.state?.oshiDetail) {
      history.pushState({ oshiDetail: true }, "");
    } else if (!back() && history.state?.oshiDetail) {
      leaving = true;
      history.back();
    }
  };
  window.addEventListener("popstate", () => {
    if (leaving) {
      leaving = false;
      sync();
      return;
    }
    if (!history.state?.oshiDetail && !locked()) back()?.click();
    sync();
  });
  return sync;
}

// Only retain the originating control's identity, never a detached screen.
export function returnFocus(root) {
  const byRoute = new Map();
  return {
    remember(route, button) {
      const { act, id, value, round } = button.dataset;
      byRoute.set(route, { act, id, value, round });
      if (byRoute.size > 64) byRoute.delete(byRoute.keys().next().value);
    },
    restore(route) {
      const origin = byRoute.get(route);
      byRoute.delete(route);
      if (!origin) return false;
      const target = [...root.querySelectorAll("[data-act]")].find(
        (el) =>
          Object.keys(origin).every((k) => el.dataset[k] === origin[k]) &&
          el.getClientRects().length,
      );
      if (!target) return false;
      target.focus({ preventScroll: true });
      const r = target.getBoundingClientRect();
      const top =
        root.querySelector("header")?.getBoundingClientRect().bottom || 0;
      const bottom =
        root.querySelector("footer")?.getBoundingClientRect().top ||
        window.innerHeight;
      if (r.top < top || r.bottom > bottom)
        target.scrollIntoView({ block: "center" });
      return true;
    },
  };
}

// Keep the action floating over free space. If it would cover a control,
// use a compact header action until the space clears.
export function trackAddButton(root) {
  let pending = false;
  function position() {
    pending = false;
    const row = root.querySelector("footer .add-row");
    if (!row) return;
    const button = root.querySelector('[data-act="add"].primary');
    const header = root.querySelector(".header-end");
    if (!button || !header || button.matches(":focus-visible,:active")) return;
    const docked = button.parentElement === header;
    if (!docked) {
      row.style.setProperty("--button-width", button.offsetWidth + "px");
      row.style.setProperty("--button-height", button.offsetHeight + "px");
    }
    const box = row.getBoundingClientRect();
    const left =
      box.right - parseFloat(row.style.getPropertyValue("--button-width"));
    const blocked = Array.from(
      root.querySelectorAll(
        "main :is(button,a,summary,input,select,textarea,h2)",
      ),
    ).some((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.width &&
        r.bottom > box.top &&
        r.top < box.bottom &&
        r.right > left &&
        r.left < box.right
      );
    });
    if (blocked === docked) return;
    if (blocked) {
      button.setAttribute("aria-label", button.textContent);
      header.prepend(button);
    } else row.append(button);
  }
  function update() {
    if (!pending && window.requestAnimationFrame) {
      pending = true;
      window.requestAnimationFrame(position);
    }
  }
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  root.addEventListener("toggle", update, true);
  return update;
}
