import { button } from "./controls.js";
import { shadeFields, filterRows } from "./completeness.js";
// The detached draft owns its review state. Keep only one undo snapshot per editor.
const states = new WeakMap();
const list = (main) => [...main.querySelectorAll(".announcement-result")];
const single = (main) => main.querySelector("#live-form");
const edited = (row) =>
  !!row.querySelector("[data-manual]:not([name=include])");
const status = (main) => main.querySelector("#announcement-status");
const source = (main) => main.querySelector("#announcement-text");
const identity = (l) => [l.date, l.name, l.venue, l.time];
const rounds = (l) =>
  JSON.stringify(
    [l, ...l.extraRounds].map((r) => [r.roundName ?? r.name, r.method]),
  );
function match(old, rows) {
  const keys = identity(old);
  for (const indexes of [
    [0, 1, 2, 3],
    [0, 1],
    [0, 2, 3],
    [1, 2],
    ...(old.date ? [] : [[1]]),
  ]) {
    if (!indexes.every((i) => keys[i])) continue;
    const hits = rows.filter((l) =>
      indexes.every((i) => identity(l)[i] === keys[i]),
    );
    if (hits.length === 1) return hits[0];
  }
}
function choose(t, count, unchecked) {
  const dialog = document.createElement("dialog");
  dialog.className = "oshi-dialog merge-dialog";
  dialog.setAttribute("aria-labelledby", "merge-title");
  dialog.innerHTML = `<h2 id="merge-title">${t("reviewChanges")}</h2><p>${t("reviewStats").replace("{n}", count).replace("{u}", unchecked)}</p>
 <form method="dialog"><button value="keep" class="primary">${t("keepEdits")}</button><button value="reset" class="soft">${t("resetEdits")}</button><button value="cancel" class="text">${t("cancelReview")}</button></form>`;
  document.body.append(dialog);
  return new Promise((resolve) => {
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue || "cancel");
    };
    dialog.showModal();
  });
}
function copyForm(main) {
  const copy = main.cloneNode(true);
  const controls = "input,textarea,select";
  const originals = main.querySelectorAll(controls);
  copy.querySelectorAll(controls).forEach((el, i) => {
    el.value = originals[i].value;
    if (el.type === "checkbox") el.checked = originals[i].checked;
  });
  return copy;
}
function dirtySource(main, t) {
  const prev = states.get(main);
  if (!prev) return;
  const changed = prev.raw !== source(main).value;
  const batch = main.querySelector("#announcement-form");
  if (batch)
    batch.querySelector("[type=submit]").disabled =
      changed || !batch.querySelector("[name=include]:checked");
  status(main).textContent = changed ? t("refreshImport") : t("preserved");
}
export { dirtySource };
export function stale(main) {
  const prev = states.get(main);
  return !!prev && prev.raw !== source(main).value;
}
export function undoImport(main) {
  const prev = states.get(main)?.undo;
  if (!prev) return;
  main.replaceWith(prev.main);
  states.set(prev.main, prev.state);
  prev.main.querySelector("[data-act=parse-announcement]").focus();
  return prev.artists;
}
export async function review(main, t, raw, rows, artists, render) {
  const prev = states.get(main),
    form = single(main);
  if (prev?.raw === raw) {
    status(main).textContent = t("preserved");
    return;
  }
  if (!rows.length) {
    status(main).textContent = t("noShowsFound");
    return;
  }
  const old = list(main),
    sections = old.length ? old : [form];
  const count = sections.filter(edited).length;
  const unchecked = old.filter(
    (r) => !r.querySelector("[name=include]").checked,
  ).length;
  const selectedManually = old.some((r) =>
    r.querySelector("[name=include][data-manual]"),
  );
  const choice =
    prev && (count || unchecked || selectedManually)
      ? await choose(t, count, unchecked)
      : "keep";
  if (choice === "cancel" || !main.isConnected) return;
  const keep = choice === "keep";
  const pairs = [];
  if (prev && keep) {
    const matches = prev.rows.map((l) => match(l, rows));
    for (const [i, section] of sections.entries()) {
      const oldData = prev.rows[i],
        next = matches[i];
      if (
        !next ||
        matches.filter((l) => l === next).length > 1 ||
        (rounds(next) !== rounds(oldData) &&
          section.querySelector(
            ".pasted-round [data-manual],[data-manual]:is([name=method],[name=roundName],[name=payment],[name=result],[name=deadline],[name=lotteryStart],[name=sale],[name=saleEnd])",
          )) ||
        (section.querySelector(".appearance-fields [data-manual]") &&
          JSON.stringify(oldData.appearances.map((a) => a.artist)) !==
            JSON.stringify(next.appearances.map((a) => a.artist)))
      ) {
        if (
          edited(section) ||
          section.querySelector(
            "[name=include]:not(:checked),[name=include][data-manual]",
          )
        ) {
          status(main).textContent = t("uncertainMatch");
          return;
        }
        continue;
      }
      if (
        section === form &&
        rows.length > 1 &&
        section.querySelector(
          "[data-manual]:is([name=notes],[name=official],[name=platform],[name=status],[name=paymentUrl],[name=pickupUrl],[name=end])",
        )
      ) {
        status(main).textContent = t("uncertainMatch");
        return;
      }
      pairs.push([section, rows.indexOf(next)]);
    }
  }
  const undo = prev
    ? {
        main: copyForm(main),
        state: { raw: prev.raw, rows: prev.rows },
        artists,
      }
    : null;
  if (undo) {
    source(undo.main).value = prev.raw;
    dirtySourceForUndo(undo.main, t);
    undo.main.querySelector("[data-act=undo-import]")?.remove();
  }
  const wasBatch = old.length > 0,
    only = main.querySelector("#only-missing")?.checked;
  const manual = pairs.map(([section, i]) => ({
    i,
    open: section.querySelector("details")?.open,
    fields: [...section.querySelectorAll("[data-manual],[name=include]")].map(
      (e) => [e.name, e.value, e.checked, e.dataset.manual],
    ),
  }));
  if (prev && !wasBatch) {
    for (const el of form.querySelectorAll("[data-manual]")) {
      if (
        [
          "notes",
          "official",
          "status",
          "platform",
          "paymentUrl",
          "pickupUrl",
          "end",
        ].includes(el.name)
      )
        continue;
      delete el.dataset.manual;
    }
  }
  render(wasBatch && keep, keep);
  const fresh = list(main);
  if (fresh.length && only && keep)
    main.querySelector("#only-missing").checked = true;
  for (const { i, open, fields } of manual) {
    const row = fresh[i] || form;
    if (fresh.length) row.querySelector("details").open = open;
    for (const [name, value, checked, manual] of fields) {
      const el = row.querySelector('[name="' + name + '"]');
      if (!el) continue;
      if (name === "include") {
        el.checked = checked;
        if (manual) el.dataset.manual = "1";
        continue;
      } else el.value = value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
  if (fresh.length) {
    for (const row of fresh) shadeFields(row);
    filterRows(fresh[0].form);
  } else shadeFields(form);
  states.set(main, { raw, rows, undo });
  const oldUndo = main.querySelector("[data-act=undo-import]");
  oldUndo?.remove();
  if (undo)
    status(main).insertAdjacentHTML(
      "afterend",
      button(t("undoImport"), "undo-import", "soft"),
    );
}
function dirtySourceForUndo(main, t) {
  status(main).textContent = t("undoDone");
  const form = main.querySelector("#announcement-form");
  if (form)
    form.querySelector("[type=submit]").disabled = !form.querySelector(
      "[name=include]:checked",
    );
}
export function snapshotReview(main) {
  const state = states.get(main);
  return state ? { raw: state.raw, rows: state.rows } : null;
}
export function restoreReview(main, state) {
  if (state) states.set(main, state);
}
