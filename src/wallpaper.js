import { wallpaperPreference } from "./database.js?v=storage4";
import { storageMessage } from "./errors.js";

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

export function moveCrop(start, dx, dy, width, height, iw, ih) {
  const scale = Math.max(width / iw, height / ih);
  const x = iw * scale - width,
    y = ih * scale - height;
  return {
    x: x > 1 ? clamp(start.x - dx / x) : start.x,
    y: y > 1 ? clamp(start.y - dy / y) : start.y,
  };
}

async function decode(blob) {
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

async function prepare(file) {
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

export async function loadWallpaper() {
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
  if (frame) paint(frame, current);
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
    <div class="wp-space"></div>
    <div class="wp-tools">
      <p data-hint>${t("wallpaperHint")}</p>
      <div data-adjust><p>${t("wallpaperDrag")}</p>
      <div class="wp-filter">
      ${selectField({ name: "wp-filter", label: t("wallpaperFilter"), keys: Object.keys(modes), localize: (k) => t(modes[k]) })}
      <input type="color" aria-label="${t("wpCustom")}"></div>
      <label data-strength>${t("wallpaperShade")} <output></output>
      <input type="range" min="0" max="100" step="1"></label></div>
      <input hidden type="file" accept="image/*">
      <button class="soft wide" data-pick>${t("wallpaperPick")}</button>
      <button class="text danger wide" data-remove>${t("wallpaperRemove")}</button>
      <div role="alert"></div>
    </div>`;
  const get = (s) => dialog.querySelector(s);
  const frame = get(".wallpaper-layer"),
    mode = get("select"),
    tint = get("[type=color]"),
    slider = get("[type=range]"),
    input = get("[type=file]");
  let draft = current ? { ...current } : null,
    drag = null,
    busy = false;
  function draw() {
    paint(frame, draft);
    get("[data-hint]").hidden = !!draft;
    get("[data-adjust]").hidden = get("[data-remove]").hidden = !draft;
    if (draft) {
      const settings = filterSettings(draft);
      mode.value = settings.mode;
      tint.hidden = mode.value !== "custom";
      if (tint.value !== settings.tint.toLowerCase())
        tint.value = settings.tint;
      get("[data-strength]").hidden = mode.value === "original";
      slider.value = Math.round(settings.shade * 100);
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
      draft = { ...next, ...filterSettings(draft || next) };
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
  mode.onchange = () => {
    draft.mode = mode.value;
    draw();
  };
  tint.oninput = () => {
    draft.tint = tint.value;
    draw();
  };
  slider.oninput = () => {
    draft.shade = Number(slider.value) / 100;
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
    paint(frame, draft);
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
  dialog.onclose = () => {
    release();
    dialog.remove();
  };
  document.body.append(dialog);
  draw();
  dialog.showModal();
}
