import { wallpaperPreference } from "./database.js?v=storage4";
import { storageMessage } from "./errors.js";

import { blendHex, surfaceTokens, tones } from "./theme.js?v=organizer1";
import { selectField } from "./ui.js?v=organizer1";

const modes = {
  neutral: "wpNeutral",
  original: "wpOriginal",
  oshi: "wpOshi",
  custom: "wpCustom",
};
const limit = 2400;
const clamp = (n) => Math.min(1, Math.max(0, n));
let current = null;

export function moveCrop(start, dx, dy, width, height, iw, ih, zoom = 1) {
  const scale = Math.max(width / iw, height / ih) * zoom;
  const x = iw * scale - width,
    y = ih * scale - height;
  return {
    x: x > 1 ? clamp(start.x - dx / x) : start.x,
    y: y > 1 ? clamp(start.y - dy / y) : start.y,
  };
}

export async function decode(blob) {
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  try {
    await image.decode();
    return image;
  } catch (error) {
    URL.revokeObjectURL(image.src);
    throw error;
  }
}

export async function prepare(file) {
  if (!/^image\/(jpeg|png|webp|avif|heic|heif|gif)$/i.test(file.type))
    throw Error("image");
  const source = await decode(file);
  try {
    const canvas = document.createElement("canvas");
    const ratio = Math.min(
      1,
      limit / Math.max(source.naturalWidth, source.naturalHeight),
    );
    canvas.width = Math.max(1, Math.round(source.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(source.naturalHeight * ratio));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.87),
    );
    if (!blob) throw Error("image");
    return { blob, image: await decode(blob), x: 0.5, y: 0.5, shade: 0.62 };
  } finally {
    URL.revokeObjectURL(source.src);
  }
}

let observing = false;
export async function loadWallpaper() {
  if (!observing && typeof window.MutationObserver !== "undefined") {
    observing = true;
    new window.MutationObserver(refreshWallpaper).observe(
      document.documentElement,
      {
        attributes: true,
        attributeFilter: ["data-app-theme", "data-accent", "style"],
      },
    );
    window.addEventListener("resize", refreshWallpaper);
  }
  try {
    const saved = await wallpaperPreference();
    if (saved?.blob?.type === "image/jpeg")
      current = { ...saved, image: await decode(saved.blob) };
  } catch {
    current = null;
  }
}

// Previous wallpapers stored only a shade. Keep their appearance until edited.
export function filterSettings(value) {
  return {
    mode: Object.hasOwn(modes, value.mode) ? value.mode : "neutral",
    tint: /^#[a-f0-9]{6}$/i.test(value.tint) ? value.tint : "#a18ad6",
    shade: Number.isFinite(value.shade) ? clamp(value.shade) : 0.62,
  };
}

export function cardSettings(value) {
  return {
    frosted: value.frosted !== false,
    cardMode: value.cardMode === "custom" ? "custom" : "auto",
    cardColor: /^#[a-f0-9]{6}$/i.test(value.cardColor)
      ? value.cardColor
      : "#ffffff",
    transparency: Number.isFinite(value.transparency)
      ? clamp(value.transparency)
      : 0.5,
  };
}

export function textSettings(value) {
  return {
    textMode: ["light", "dark", "custom"].includes(value.textMode)
      ? value.textMode
      : "auto",
    textColor: /^#[a-f0-9]{6}$/i.test(value.textColor)
      ? value.textColor
      : tones.light,
  };
}
export function appPicture() {
  return current;
}
export function photoTint(picture, neutral) {
  const { mode, tint, shade } = filterSettings(picture);
  const css = window.getComputedStyle(document.documentElement);
  const accent =
    css.getPropertyValue("--oshi-base").trim() ||
    css.getPropertyValue("--purple").trim();
  return {
    color: mode === "oshi" ? accent : mode === "custom" ? tint : neutral,
    alpha: mode === "original" ? 0 : shade,
  };
}
const thumbnails = new WeakMap();
function backdropSamples(picture, fill, alpha) {
  const img = picture.image;
  const css = window.getComputedStyle(document.documentElement);
  const tint = photoTint(picture, css.getPropertyValue("--background").trim());
  const ratio =
    Math.min(
      window.innerWidth,
      parseFloat(css.getPropertyValue("--shell-width")) || window.innerWidth,
    ) / window.innerHeight;
  const w = Math.min(img.naturalWidth, img.naturalHeight * ratio),
    h = w / ratio;
  const key = [picture.x, picture.y, ratio].join();
  let cache = thumbnails.get(img);
  if (cache?.key !== key) {
    const c = document.createElement("canvas");
    c.width = 6;
    c.height = 10;
    const ctx = c.getContext("2d");
    ctx.drawImage(
      img,
      (img.naturalWidth - w) * picture.x,
      (img.naturalHeight - h) * picture.y,
      w,
      h,
      0,
      0,
      c.width,
      c.height,
    );
    const pixels = ctx.getImageData(0, 0, c.width, c.height).data;
    const colors = [];
    for (let i = 0; i < pixels.length; i += 4)
      colors.push(
        "#" +
          Array.from(pixels.slice(i, i + 3), (v) =>
            v.toString(16).padStart(2, "0"),
          ).join(""),
      );
    cache = { key, colors };
    thumbnails.set(img, cache);
  }
  return cache.colors.map((bg) =>
    blendHex(fill, blendHex(tint.color, bg, tint.alpha), alpha),
  );
}

function paintCards(target, picture) {
  const { cardMode, cardColor, transparency, frosted } = cardSettings(picture);
  target.toggleAttribute("data-no-frost", !frosted);
  target.style.setProperty(
    "--card-alpha",
    Math.round(100 - transparency * 100) + "%",
  );
  const fill =
    cardMode === "custom"
      ? cardColor
      : window
          .getComputedStyle(document.documentElement)
          .getPropertyValue("--paper")
          .trim();
  if (cardMode === "custom") target.style.setProperty("--card-fill", fill);
  else target.style.removeProperty("--card-fill");
  const { textMode, textColor } = textSettings(picture);
  const opaque = window.matchMedia(
    "(prefers-contrast:more),(prefers-reduced-transparency:reduce)",
  ).matches;
  const palette = surfaceTokens(
    backdropSamples(picture, fill, opaque ? 1 : 1 - transparency),
    textMode,
    textColor,
  );
  const accent = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue("--action")
    .trim();
  const secondary = blendHex(accent, fill, 0.16);
  target.style.setProperty("--card-secondary", secondary);
  target.style.setProperty(
    "--on-card-secondary",
    surfaceTokens([secondary]).ink,
  );
  target.style.setProperty("--card-text", palette.ink);
  target.style.setProperty("--card-muted", palette.muted);
  target.style.setProperty(
    "--card-shadow",
    palette.low
      ? "0 0 3px " + palette.halo + ",0 0 1px " + palette.halo
      : "none",
  );
  return palette.low && textMode !== "auto";
}

function paint(frame, picture) {
  const img = frame.querySelector("img");
  frame.hidden = !picture;
  if (!picture) {
    img.removeAttribute("src");
    return;
  }
  if (img.src !== picture.image.src) img.src = picture.image.src;
  img.style.objectPosition = picture.x * 100 + "% " + picture.y * 100 + "%";
  const { mode, tint, shade } = filterSettings(picture);
  frame.dataset.filter = mode;
  frame.style.setProperty("--wp-custom", tint);
  frame.style.setProperty("--shade", mode === "original" ? 0 : shade);
}

const canvasMarkup =
  '<div class="wallpaper-layer" aria-hidden="true"><img alt=""></div>';
export function wallpaperLayer() {
  return current ? canvasMarkup : "";
}
export function wallpaperButton(t) {
  return (
    '<button type="button" class="wallpaper-button soft wide" data-act="wallpaper"><span>' +
    t("wallpaper") +
    '</span><img alt="" hidden><span aria-hidden="true">›</span></button>'
  );
}
export function refreshWallpaper() {
  const frame = document.querySelector("#app .wallpaper-layer");
  if (frame) {
    paint(frame, current);
    if (current) paintCards(frame.parentElement.querySelector("main"), current);
  }
  document.querySelectorAll?.(".wallpaper-button img").forEach((img) => {
    img.hidden = !current;
    if (current) {
      img.src = current.image.src;
      img.style.objectPosition = current.x * 100 + "% " + current.y * 100 + "%";
    } else img.removeAttribute("src");
  });
}

export function editWallpaper(t) {
  if (document.querySelector(".wallpaper-editor")) return;
  const dialog = document.createElement("dialog");
  dialog.className = "wallpaper-editor";
  dialog.setAttribute("aria-labelledby", "wp-title");
  dialog.innerHTML = `${canvasMarkup}
    <header><button class="text" data-dismiss>${t("cancelReview")}</button>
    <strong id="wp-title">${t("wallpaper")}</strong>
    <button class="primary" data-apply>${t("saveChanges")}</button></header>
    <div class="wp-space"><div class="wp-sample" hidden>
      <strong>${t("todayShows")}</strong><small>${t("wpSample")}</small>
    </div></div>
    <div class="wp-tools">
      <p data-hint>${t("wallpaperHint")}</p>
      <div data-adjust><p>${t("wallpaperDrag")}</p>
      <div class="seg live-switch">
        <button type="button" data-panel="photo">${t("wallpaperFilter")}</button>
        <button type="button" data-panel="cards">${t("wpCards")}</button>
      </div>
      <div class="wp-filter">
      ${selectField({ name: "wp-filter", label: t("wallpaperFilter"), keys: Object.keys(modes), localize: (k) => t(modes[k]) })}
      ${selectField({ name: "wp-card", label: t("wpCardColor"), keys: ["auto", "custom"], localize: (k) => t(k === "auto" ? "wpCardAuto" : "wpCardFixed") })}
      <input type="color" aria-label="${t("wpCustom")}"></div>
      <label data-strength><span>${t("wallpaperShade")}</span> <output></output>
      <input type="range" min="0" max="100" step="1"></label>
      <div class="wp-filter" data-text-options>
      ${selectField({ name: "wp-ink", label: t("cardInk"), keys: ["auto", "light", "dark", "custom"], localize: (k) => t({ auto: "autoInk", light: "wpLight", dark: "wpDark", custom: "wpCustom" }[k]) })}
      <input type="color" data-text-color aria-label="${t("cardInk")}"></div>
      <small data-contrast>${t("wpContrast")}</small>
      <label class="wp-frost">${t("wpFrost")}<input type="checkbox" role="switch"></label></div>
      <input hidden type="file" accept="image/*">
      <button class="soft wide" data-pick>${t("wallpaperPick")}</button>
      <button class="text danger wide" data-remove>${t("wallpaperRemove")}</button>
      <div role="alert"></div>
    </div>`;
  const get = (s) => dialog.querySelector(s);
  const frame = get(".wallpaper-layer"),
    mode = get("[name=wp-filter]"),
    cardMode = get("[name=wp-card]"),
    ink = get("[name=wp-ink]"),
    inkPicker = get("[data-text-color]"),
    frost = get(".wp-frost input"),
    sample = get(".wp-sample"),
    panels = dialog.querySelectorAll("[data-panel]"),
    tint = get("[type=color]"),
    slider = get("[type=range]"),
    input = get("[type=file]");
  let cards = false,
    draft = current ? { ...current } : null,
    drag = null,
    busy = false;
  function draw() {
    paint(frame, draft);
    get("[data-hint]").hidden = !!draft;
    get("[data-adjust]").hidden = get("[data-remove]").hidden = !draft;
    sample.hidden = !draft;
    if (draft) {
      const warning = paintCards(sample, draft);
      const text = textSettings(draft);
      ink.value = text.textMode;
      inkPicker.value = text.textColor;
      inkPicker.hidden = ink.value !== "custom";
      get("[data-text-options]").hidden = !cards;
      get("[data-contrast]").hidden = !cards || !warning;
      const settings = filterSettings(draft);
      const card = cardSettings(draft);
      panels.forEach((button) => {
        const active = (button.dataset.panel === "cards") === cards;
        button.classList.toggle("chosen", active);
        button.setAttribute("aria-pressed", String(active));
      });
      mode.closest("label").hidden = cards;
      cardMode.closest("label").hidden = !cards;
      frost.closest("label").hidden = !cards;
      frost.checked = card.frosted;
      mode.value = settings.mode;
      cardMode.value = card.cardMode;
      tint.hidden = (cards ? cardMode : mode).value !== "custom";
      tint.setAttribute("aria-label", t(cards ? "wpCardColor" : "wpCustom"));
      const color = cards ? card.cardColor : settings.tint;
      if (tint.value !== color.toLowerCase()) tint.value = color;
      get("[data-strength]").hidden = !cards && mode.value === "original";
      get("[data-strength] span").textContent = t(
        cards ? "wpTransparency" : "wallpaperShade",
      );
      slider.value = Math.round(
        (cards ? card.transparency : settings.shade) * 100,
      );
      get("output").textContent = slider.value + "%";
    }
    get("[data-apply]").disabled = busy || (!current && !draft);
  }
  function lock(value) {
    busy = value;
    dialog.setAttribute("aria-busy", String(value));
    dialog
      .querySelectorAll("button,input,select")
      .forEach((el) => (el.disabled = value));
    if (value) get("[role=alert]").textContent = "";
    draw();
  }
  function release() {
    if (draft && draft.image !== current?.image)
      URL.revokeObjectURL(draft.image.src);
  }
  get("[data-pick]").onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    input.value = "";
    lock(true);
    try {
      const next = await prepare(file);
      release();
      draft = {
        ...next,
        ...filterSettings(draft || next),
        ...cardSettings(draft || next),
        ...textSettings(draft || next),
      };
    } catch {
      get("[role=alert]").textContent = t("wallpaperInvalid");
    } finally {
      lock(false);
    }
  };
  get("[data-remove]").onclick = () => {
    release();
    draft = null;
    draw();
  };
  panels.forEach(
    (button) =>
      (button.onclick = () => {
        cards = button.dataset.panel === "cards";
        draw();
      }),
  );
  ink.onchange = () => {
    draft.textMode = ink.value;
    draw();
  };
  inkPicker.oninput = () => {
    draft.textColor = inkPicker.value;
    draw();
  };
  frost.onchange = () => {
    draft.frosted = frost.checked;
    draw();
  };
  cardMode.onchange = () => {
    draft.cardMode = cardMode.value;
    draw();
  };
  mode.onchange = () => {
    draft.mode = mode.value;
    draw();
  };
  tint.oninput = () => {
    draft[cards ? "cardColor" : "tint"] = tint.value;
    draw();
  };
  slider.oninput = () => {
    draft[cards ? "transparency" : "shade"] = Number(slider.value) / 100;
    draw();
  };
  frame.onpointerdown = (e) => {
    if (busy || !draft || !e.isPrimary) return;
    frame.setPointerCapture(e.pointerId);
    drag = { x: draft.x, y: draft.y, left: e.clientX, top: e.clientY };
  };
  frame.onpointermove = (e) => {
    if (!drag || !draft || busy || !frame.hasPointerCapture(e.pointerId))
      return;
    Object.assign(
      draft,
      moveCrop(
        drag,
        e.clientX - drag.left,
        e.clientY - drag.top,
        frame.clientWidth,
        frame.clientHeight,
        draft.image.naturalWidth,
        draft.image.naturalHeight,
      ),
    );
    draw();
  };
  frame.onlostpointercapture = () => {
    drag = null;
  };
  get("[data-apply]").onclick = async () => {
    lock(true);
    try {
      const record = draft && {
        blob: draft.blob,
        x: draft.x,
        y: draft.y,
        ...filterSettings(draft),
        ...cardSettings(draft),
        ...textSettings(draft),
      };
      await wallpaperPreference(record);
      if (current && current.image !== draft?.image)
        URL.revokeObjectURL(current.image.src);
      current = draft;
      refreshWallpaper();
      dialog.close();
    } catch (error) {
      get("[role=alert]").textContent = storageMessage(error, t);
      lock(false);
    }
  };
  get("[data-dismiss]").onclick = () => dialog.close();
  dialog.oncancel = (e) => {
    if (busy) e.preventDefault();
  };
  const changes = new window.MutationObserver(draw);
  changes.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-app-theme"],
  });
  dialog.onclose = () => {
    changes.disconnect();
    release();
    dialog.remove();
  };
  document.body.append(dialog);
  draw();
  dialog.showModal();
}
