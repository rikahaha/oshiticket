import {
  appPicture,
  decode,
  prepare,
  filterSettings,
  moveCrop,
} from "./wallpaper.js";
import { recapPreference } from "./database.js?v=storage4";
import { validTheme } from "./paper.js?v=ink1";
import { storageMessage } from "./errors.js";

const defaults = () => ({
  source: "solid",
  tab: "layout",
  opacity: 55,
  gap: 4,
  fill: true,
  dates: true,
  ink: "",
  adjust: false,
});
const imageSettings = (picture) => ({
  ...filterSettings(picture),
  x: picture.x,
  y: picture.y,
  zoom: picture.zoom ?? 1,
  blur: picture.blur ?? 0,
});
export function recapDesign({
  root,
  t,
  select,
  btn,
  repaint,
  draw,
  getTheme,
  setTheme,
}) {
  let state = defaults(),
    photo,
    app,
    version = 0;
  const background = () =>
    state.source === "app" ? app : state.source === "photo" ? photo : null;
  const release = () => {
    if (photo) URL.revokeObjectURL(photo.image.src);
    photo = null;
  };
  function clear() {
    version++;
    release();
    state = defaults();
    const current = appPicture();
    app = current ? { ...current } : null;
  }
  function feedback(message) {
    const target = root.querySelector("[data-design-feedback]");
    if (target) target.textContent = message;
  }
  async function load() {
    clear();
    const id = version;
    try {
      const saved = await recapPreference();
      if (!saved || version !== id) return;
      if (saved.source === "photo" && saved.blob) {
        const image = await decode(saved.blob);
        if (version !== id) {
          URL.revokeObjectURL(image.src);
          return;
        }
        photo = { image, blob: saved.blob };
      }
      if (validTheme(saved.paper)) setTheme(saved.paper);
      state.source =
        saved.source === "app" && app ? "app" : photo ? "photo" : "solid";
      if (background()) Object.assign(background(), saved.style);
      if (/^#[\da-f]{6}$/i.test(saved.ink)) state.ink = saved.ink;
      if (Number.isFinite(saved.opacity))
        state.opacity = Math.min(100, Math.max(0, saved.opacity));
    } catch {
      feedback(t("wallpaperInvalid"));
    }
  }
  async function remember(reset) {
    const bg = background();
    const id = version;
    try {
      await recapPreference(
        reset
          ? null
          : {
              source: state.source,
              paper: getTheme(),
              ink: state.ink,
              opacity: state.opacity,
              style: bg ? imageSettings(bg) : null,
              blob: bg === photo && photo ? photo.blob : null,
            },
      );
      if (id !== version) return;
      if (reset) {
        const { gap, fill, dates } = state;
        clear();
        Object.assign(state, { gap, fill, dates, tab: "design" });
        setTheme(null);
        repaint();
      }
      feedback(t(reset ? "rdCleared" : "rdSaved"));
    } catch (error) {
      feedback(storageMessage(error, t));
    }
  }
  const check = (key, label) =>
    `<label class="memory-check"><input type="checkbox" data-rd="${key}" ${state[key] ? "checked" : ""}> ${t(label)}</label>`;
  const slider = (key, label, n, max = 100, min = 0, unit = "%") =>
    `<label class="rd-slider">${t(label)} <output>${n}${unit}</output><input data-rd="${key}" type="range" min="${min}" max="${max}" value="${n}" data-unit="${unit}"></label>`;
  function controls(layout, paper, ink) {
    const bg = background(),
      settings = filterSettings(bg || {});
    const segment = (keys, selected, action) =>
      `<div class="seg live-switch rd-seg">${keys.map((k) => btn("rd_" + k, action, k, k === selected ? "chosen" : "", `aria-pressed="${k === selected}" ${k === "app" && !app ? "disabled" : ""}`)).join("")}</div>`;
    return `${segment(["layout", "background", "design"], state.tab, "rd-tab")}
    <div ${state.tab === "layout" ? "" : "hidden"}>
      ${layout}
      <div class="recap-switches">${check("fill", "rdFill")}${check("dates", "rdDates")}</div>
      ${select("rd-gap", ["0", "4", "8"], String(state.gap), "rdGap", (v) => v + " px")}
    </div>
    <div ${state.tab === "background" ? "" : "hidden"}>
      ${segment(["solid", "app", "photo"], state.source, "rd-source")}
      <input type="file" hidden accept="image/*" id="rd-file">
      ${!app ? "<small>" + t("rdNoApp") + "</small>" : ""}
      <div ${bg ? "hidden" : ""}>${paper}</div>
      ${
        bg
          ? `${state.source === "photo" ? btn("wallpaperPick", "rd-pick") : ""}
        ${btn(state.adjust ? "doneCover" : "rdCrop", "rd-adjust", "", "soft wide", `aria-pressed="${state.adjust}"`)}
        ${state.adjust ? "<small>" + t("wallpaperDrag") + "</small>" : ""}
        ${slider("zoom", "rdZoom", Math.round((bg.zoom || 1) * 100), 300, 100)}
        ${select("rd-mode", ["original", "neutral", "oshi", "custom"], settings.mode, "wallpaperFilter", (k) => t("wp" + k[0].toUpperCase() + k.slice(1)))}
        ${settings.mode === "custom" ? `<label>${t("wpCustom")} <input data-rd="tint" type="color" value="${settings.tint}"></label>` : ""}
        ${settings.mode === "original" ? "" : slider("shade", "wallpaperShade", Math.round(settings.shade * 100))}
        ${slider("blur", "rdBlur", bg.blur || 0, 40, 0, " px")}`
          : ""
      }
    </div>
    <div ${state.tab === "design" ? "" : "hidden"}>
      ${bg ? slider("opacity", "rdOpacity", state.opacity) + select("rd-paper", ["light", "dark"], getTheme() === "ink" ? "dark" : "light", "rdTiles", (k) => t(k === "dark" ? "themeDark" : "themeLight")) : ""}
      ${ink}
    </div>
    <div class="actions" ${state.tab === "layout" ? "hidden" : ""}>${btn("rdRemember", "rd-save")}${btn("rdReset", "rd-reset", "", "text")}</div>
    <small role="status" data-design-feedback></small>`;
  }
  function action(key, value) {
    if (key === "rd-save" || key === "rd-reset") {
      remember(key === "rd-reset");
      return;
    }
    if (
      key === "rd-pick" ||
      (key === "rd-source" && value === "photo" && !photo)
    ) {
      root.querySelector("#rd-file").click();
      return;
    }
    if (key === "rd-tab") state.tab = value;
    if (key === "rd-source") state.source = value;
    state.adjust = key === "rd-adjust" && !state.adjust;
    repaint();
    if (state.adjust)
      root.querySelector(".recap-sheet").scrollIntoView({ block: "center" });
  }
  async function change(input) {
    const bg = background();
    if (input.id === "rd-file" && input.files[0]) {
      const id = ++version;
      try {
        const next = await prepare(input.files[0]);
        if (id !== version || !root.querySelector("#memory-canvas")) {
          URL.revokeObjectURL(next.image.src);
          return;
        }
        release();
        photo = { ...next, mode: "oshi", shade: 0.45, zoom: 1, blur: 0 };
        state.source = "photo";
        state.adjust = true;
      } catch {
        feedback(t("wallpaperInvalid"));
        input.value = "";
        return;
      }
    } else if (input.name === "rd-mode" && bg) bg.mode = input.value;
    else if (input.name === "rd-gap") state.gap = Number(input.value);
    else if (input.name === "rd-paper")
      setTheme(input.value === "dark" ? "ink" : "#FFFFFF");
    else return;
    repaint();
    if (input.id === "rd-file")
      root.querySelector(".recap-sheet").scrollIntoView({ block: "center" });
  }
  function update(input) {
    const key = input.dataset.rd,
      bg = background();
    if (input.type === "checkbox") state[key] = input.checked;
    else if (key === "tint") bg.tint = input.value;
    else {
      const n = Number(input.value);
      input.previousElementSibling.textContent = n + input.dataset.unit;
      if (key === "opacity") state.opacity = n;
      else if (bg) bg[key] = key === "blur" ? n : n / 100;
    }
    draw();
  }
  function attach(canvas) {
    const bg = background();
    if (!state.adjust || !bg || canvas.onpointerdown) return;
    let drag;
    canvas.onpointerdown = (e) => {
      if (!e.isPrimary) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { left: e.clientX, top: e.clientY, x: bg.x, y: bg.y };
    };
    canvas.onpointermove = (e) => {
      if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
      const zoom = bg.zoom || 1;
      const cw = canvas.clientWidth,
        ch = canvas.clientHeight;
      Object.assign(
        bg,
        moveCrop(
          drag,
          e.clientX - drag.left,
          e.clientY - drag.top,
          cw,
          ch,
          bg.image.naturalWidth,
          bg.image.naturalHeight,
          zoom,
        ),
      );
      draw();
    };
    canvas.onlostpointercapture = () => {
      drag = null;
    };
  }
  return {
    get options() {
      return state;
    },
    background,
    controls,
    load,
    clear,
    action,
    change,
    update,
    attach,
  };
}
