import { photoTint } from "./wallpaper.js";
import { surfaceTokens, tones } from "./theme.js?v=organizer1";
import { firstOf, shiftMonth } from "./memories.js?v=organizer1";
import { paperFor } from "./paper.js?v=ink1";
export function monthGrid(month) {
  const first = firstOf(month),
    offset = (first.getUTCDay() + 6) % 7;
  const count = (firstOf(shiftMonth(month, 1)) - first) / 86400000;
  const rows = Math.ceil((offset + count) / 7);
  return {
    rows,
    days: Array.from({ length: count }, (_, i) => ({
      date: month + "-" + String(i + 1).padStart(2, "0"),
      number: i + 1,
      cell: offset + i,
    })),
  };
}
export function recapLayout(month, ratio, gap = 4) {
  const { rows, days } = monthGrid(month);
  const width = 1080,
    height = ratio === "square" ? 1080 : 1350;
  const padding = gap,
    left = padding,
    top = width / 7;
  const cellWidth = (width - padding * 2 - gap * 6) / 7,
    cellHeight = (height - top - padding - gap * (rows - 1)) / rows;
  const cell = (i) => ({
    x: left + (i % 7) * (cellWidth + gap),
    y: top + Math.floor(i / 7) * (cellHeight + gap),
    w: cellWidth,
    h: cellHeight,
  });
  return {
    width,
    height,
    padding,
    top,
    days: days.map((d) => ({ ...d, ...cell(d.cell) })),
    rows,
    cell,
  };
}
function shorten(c, s, width) {
  if (c.measureText(s).width <= width) return s;
  const chars = [...s];
  while (chars.length && c.measureText(chars.join("") + "…").width > width)
    chars.pop();
  return chars.join("") + "…";
}
function backdrop(c, photo, paper) {
  const { width, height } = c.canvas;
  const { image, x, y, zoom = 1, blur = 0 } = photo;
  const scale =
    Math.max(width / image.naturalWidth, height / image.naturalHeight) * zoom;
  const w = image.naturalWidth * scale,
    h = image.naturalHeight * scale;
  const tint = photoTint(photo, paper);
  c.save();
  if (blur && !("filter" in c)) {
    // Downsample and interpolate on browsers without Canvas filters.
    const temp = document.createElement("canvas");
    temp.width = Math.round(width / (1 + blur));
    temp.height = Math.round(height / (1 + blur));
    temp
      .getContext("2d")
      .drawImage(
        image,
        ((w - width) * x) / scale,
        ((h - height) * y) / scale,
        width / scale,
        height / scale,
        0,
        0,
        temp.width,
        temp.height,
      );
    c.drawImage(temp, 0, 0, width, height);
  } else {
    if (blur) c.filter = "blur(" + blur + "px)";
    c.drawImage(image, (width - w) * x, (height - h) * y, w, h);
  }
  c.restore();
  c.save();
  c.globalAlpha = tint.alpha;
  c.fillStyle = tint.color;
  c.fillRect(0, 0, width, height);
  c.restore();
}
export function paintRecap(
  canvas,
  layout,
  {
    theme,
    title,
    subtitle,
    weekdays,
    entries,
    showNotes,
    showCredit,
    background,
    ink,
    dates = true,
    fill = true,
    opacity = 55,
  },
) {
  canvas.width = layout.width;
  canvas.height = layout.height;
  const c = canvas.getContext("2d"),
    p = paperFor(theme);
  const { width, height, padding, top, days, rows, cell } = layout;
  c.fillStyle = p.frame || p.white;
  c.fillRect(0, 0, width, height);
  c.fillStyle = p.white;
  c.fillRect(padding, padding, width - 2 * padding, height - 2 * padding);
  if (background) backdrop(c, background, p.white);
  const mainInk = ink || p.ink,
    secondary = ink || p.secondary;
  if (background) {
    c.fillStyle = p.white;
    c.globalAlpha = 0.65;
    c.fillRect(0, 0, width, top);
    c.globalAlpha = 1;
  }
  if (ink && surfaceTokens([p.white], "custom", ink).low) {
    c.shadowColor = surfaceTokens([p.white], "custom", ink).halo;
    c.shadowBlur = 5;
  }
  c.textAlign = "center";
  c.textBaseline = "middle";
  const label = (text, size, y, color, weight = 400) => {
    c.font = weight + " " + size + "px system-ui";
    c.fillStyle = color;
    c.fillText(shorten(c, text, width - cell(0).w), width / 2, y);
  };
  if (title) label(title, top * 0.22, top * 0.2, mainInk, 500);
  label(
    subtitle,
    top * (title ? 0.18 : 0.25),
    top * (title ? 0.48 : 0.32),
    secondary,
  );
  c.font = "400 " + top * 0.17 + "px system-ui";
  weekdays.forEach((s, i) => {
    const box = cell(i);
    c.fillText(s, box.x + box.w / 2, top * 0.8);
  });
  c.shadowBlur = 0;
  for (let i = 0; i < rows * 7; i++) {
    const { x, y, w, h } = cell(i);
    if (background) {
      c.fillStyle = p.paper;
      c.globalAlpha = opacity / 100;
      c.fillRect(x, y, w, h);
      c.globalAlpha = 1;
      continue;
    }
    c.fillStyle = p.paper;
    c.globalAlpha = 0.38;
    c.fillRect(x, y, w, h);
    c.fillStyle = p.ink;
    c.globalAlpha = 0.035;
    c.fillRect(x, y, w, h);
    c.globalAlpha = 1;
  }
  for (const { date, number, x, y, w, h } of days) {
    const entry = entries.get(date);
    c.save();
    if (entry) {
      const { image, photo } = entry;
      // Center-crop only the rendered thumbnail. Original attachments stay intact.
      const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
      const sw = w / scale,
        sh = h / scale;
      if (fill)
        c.drawImage(
          image,
          (image.naturalWidth - sw) / 2,
          (image.naturalHeight - sh) / 2,
          sw,
          sh,
          x,
          y,
          w,
          h,
        );
      else {
        const room = h * (dates ? 0.72 : 1),
          fit = Math.min(w / image.naturalWidth, room / image.naturalHeight);
        const iw = image.naturalWidth * fit,
          ih = image.naturalHeight * fit;
        c.drawImage(
          image,
          x + (w - iw) / 2,
          y + h - room + (room - ih) / 2,
          iw,
          ih,
        );
      }
      const notes = [
        showNotes && photo.note,
        showCredit && photo.credit,
      ].filter(Boolean);
      if (notes.length) {
        const line = w * 0.13,
          base = y + h - line * notes.length;
        c.fillStyle = "rgba(0,0,0,.62)";
        c.fillRect(x, base, w, h + y - base);
        c.fillStyle = "white";
        c.font = line * 0.78 + "px system-ui";
        notes.forEach((s, j) =>
          c.fillText(
            shorten(c, s.replace(/\s+/g, " "), w * 0.94),
            x + w / 2,
            base + line * (j + 0.5),
          ),
        );
      }
      c.shadowColor = "rgba(0,0,0,.95)";
      c.shadowBlur = w * 0.035;
      c.shadowOffsetY = 1;
    }
    if (!dates) {
      c.restore();
      continue;
    }
    c.font = "300 " + Math.min(w, h) * (fill ? 0.33 : 0.22) + "px system-ui";
    const text = String(number),
      cx = x + w / 2,
      cy = y + h * (fill ? 0.5 : 0.14);
    const dayInk = ink || (entry && fill ? tones.light : secondary);
    if (entry || background || ink) {
      c.strokeStyle = surfaceTokens([p.paper], "custom", dayInk).halo;
      c.lineWidth = w * 0.012;
      c.strokeText(text, cx, cy);
    }
    c.fillStyle = dayInk;
    c.fillText(text, cx, cy);
    c.restore();
  }
}
