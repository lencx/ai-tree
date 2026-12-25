import { defaultEffect, makeWeather, type Effect } from "./weather";
import { random, TAU } from "../scene/lights";
import type { Language } from "../data";
import { makeField } from "./particles";
import { drawGlobeLights, drawGlobe, floatOffset } from "../scene/globe";
import type { GlobeMode } from "../scene/controller";

export type Art = { tree: HTMLCanvasElement; particles: HTMLCanvasElement };
export const formats = {
  portrait: [1200, 1500],
  square: [1440, 1440],
  landscape: [1920, 1080],
} as const;
export type Format = keyof typeof formats;
export const styles = [
  {
    id: "aurora",
    en: "Aurora",
    zh: "极光",
    bg: "#041424",
    ink: "#fff8e8",
    accent: "#94ffe5",
  },
  {
    id: "gala",
    en: "Gala",
    zh: "绯夜",
    bg: "#420719",
    ink: "#fff1ca",
    accent: "#ffd48a",
  },
  {
    id: "orbit",
    en: "Orbit",
    zh: "星环",
    bg: "#110936",
    ink: "#fff8ff",
    accent: "#ffb0d2",
  },
  {
    id: "frost",
    en: "Frost",
    zh: "霜蓝",
    bg: "#eef9ff",
    ink: "#102c60",
    accent: "#155a96",
  },
  {
    id: "midnight",
    en: "Midnight",
    zh: "鎏金",
    bg: "#090b0f",
    ink: "#ffedc2",
    accent: "#eec279",
  },
  {
    id: "nova",
    en: "Nova",
    zh: "焰火",
    bg: "#0f0921",
    ink: "#fff9f0",
    accent: "#ffcc90",
  },
  {
    id: "globe",
    en: "Globe",
    zh: "水晶球",
    bg: "#030c1e",
    ink: "#fff8ea",
    accent: "#a4ecff",
  },
] as const;
export type Style = (typeof styles)[number];
export interface Card {
  globeMode: GlobeMode;
  font: keyof typeof fonts;
  effect?: Effect | "none";
  fireworks?: boolean;
  nickname: string;
  address: string;
  description: string;
  format: Format;
  style: Style;
  names: boolean;
  github: boolean;
  lang: Language;
}
type Context = CanvasRenderingContext2D;
export type Hero = { x: number; y: number; size: number };
const sans =
  '"Space Grotesk Variable", "PingFang SC", "Microsoft YaHei", sans-serif';
const serif = '"Fraunces Variable", "Songti SC", "Noto Serif CJK SC", serif';

function glint(c: Context, x: number, y: number, r: number, color: string) {
  c.save();
  c.translate(x, y);
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    c.moveTo(0, -r);
    c.quadraticCurveTo(r * 0.06, -r * 0.06, r, 0);
    c.lineTo(0, 0);
  }
  c.fill();
  c.restore();
}
function glow(
  c: Context,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

// Paint in a 1,000-unit-high coordinate system shared by the preview and PNG.
function sky(c: Context, w: number, h: Hero, style: Style, seed: number) {
  const { id, bg, accent } = style;
  const { x, y, size: d } = h;
  const rand = random(Math.floor(seed * 1e7) + id.length);
  const offset = ((seed % 1) - 0.5) * 2.6;
  c.fillStyle = bg;
  c.fillRect(0, 0, w, 1000);
  c.save();
  if (id === "aurora") {
    glow(c, x, y, d, d * 0.8, "#166485a0");
    glow(c, w * 0.06, 60, w * 0.84, 550, "#461ab59a");
    c.save();
    c.globalCompositeOperation = "screen";
    // A curtain of light with a sharp lower edge and a long, soft falloff.
    for (let band = 0; band < 3; band++) {
      for (let i = -300; i < w + 340; i += 1.75) {
        const u = i / w;
        const edge =
          y -
          d * 0.17 +
          Math.sin(5 * u + band * 0.58 + offset) * d * 0.145 +
          Math.sin(u * 14 + band + offset) * 25 +
          band * 66;
        const rise = 155 + rand() * 100 + 80 * Math.sin(u * 33);
        const hue = band === 0 ? "#9662ff" : band === 1 ? "#20eeed" : "#24ff99";
        const beam = c.createLinearGradient(i, edge + 14, i - 112, edge - rise);
        beam.addColorStop(0, hue + "00");
        beam.addColorStop(0.12, hue + "aa");
        beam.addColorStop(1, hue + "00");
        c.strokeStyle = beam;
        c.lineWidth = 2.1;
        c.globalAlpha = 0.19 + rand() * 0.46;
        c.beginPath();
        c.moveTo(i + 15, edge + 65);
        c.lineTo(i - 128, edge - rise);
        c.stroke();
      }
    }
    c.restore();
    glow(c, x, y, d * 0.48, d * 0.57, "#00142ee6");
    if (w > 1100) glow(c, w * 0.2, 490, w * 0.46, 550, "#010f23f4");
  } else if (id === "globe") {
    glow(c, x, y, d * 0.81, d * 0.75, "#143875b0");
    glow(c, x - d * 0.24, y - d * 0.24, d * 0.42, d * 0.45, "#107aac64");
    glow(c, x + d * 0.35, y + d * 0.09, d * 0.43, d * 0.39, "#6466bb66");
    glow(c, x, y + d * 0.395, d * 0.54, d * 0.083, "#93caff64");
    glow(c, x, y, d * 0.47, d * 0.47, "#000316f8");
  } else if (id === "nova") {
    glow(c, x - d * 0.36, y - d * 0.15, d * 0.65, d * 0.57, "#7024de9c");
    glow(c, x + d * 0.45, y + d * 0.04, d * 0.7, d * 0.55, "#cc246f76");
  } else if (id === "orbit") {
    const cy = y - d * 0.056,
      r = d * 0.358;
    glow(c, x, cy, d * 0.76, d * 0.76, "#5930f1c8");
    glow(c, x + r * 0.78, cy - r * 0.65, r, r, "#ff4393cb");
    const disk = c.createLinearGradient(x, cy - r, x, cy + r);
    disk.addColorStop(0, "#ffc095");
    disk.addColorStop(0.23, "#ef407f");
    disk.addColorStop(0.7, "#5b0d85");
    disk.addColorStop(1, "#200b46");
    c.fillStyle = disk;
    c.beginPath();
    c.arc(x, cy, r, 0, TAU);
    c.fill();
    for (let i = 0; i < 3; i++) {
      c.strokeStyle = ["#ffd4e6a0", "#a4a0ff7e", "#ffd4e640"][i];
      c.lineWidth = i === 0 ? 1.6 : 0.85;
      c.beginPath();
      c.ellipse(
        x,
        cy,
        d * (0.59 + i * 0.023),
        d * (0.131 + i * 0.016),
        -0.34,
        0,
        TAU,
      );
      c.stroke();
    }
    glint(c, x - 0.48 * d, cy + 0.256 * d, 13, "#ffe8c8");
    glow(c, x, cy, d * 0.32, d * 0.41, "#240634a5");
  } else if (id === "frost") {
    glow(c, w * 0.12, 20, w * 0.9, 750, "#f8e5ff");
    glow(c, x, y, d * 0.74, d * 0.74, "#38bfe7a0");
    for (let i = 0; i < 36; i++) {
      c.strokeStyle = "#1372c936";
      c.lineWidth = 0.9;
      c.beginPath();
      c.ellipse(
        x,
        y,
        d * (0.45 + 0.002 * i),
        d * (0.32 + 0.005 * i),
        -0.55 + 0.017 * i,
        0,
        TAU,
      );
      c.stroke();
    }
  } else {
    const gala = id === "gala";
    glow(c, x, y, d * 0.91, d * 0.91, gala ? "#db203dce" : "#92602b54");
    const r = d * 0.438;
    if (gala) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 30; i++) {
          c.lineWidth = 0.78;
          c.strokeStyle = "#ffbb8542";
          c.beginPath();
          c.moveTo(x + side * (r + i * 5), -10);
          c.bezierCurveTo(
            x + side * (r + i * 3),
            y,
            x + side * (r * 0.2 + i * 12),
            y + r * 0.9,
            x + side * (r + i * 20),
            1160,
          );
          c.stroke();
        }
      }
    } else {
      for (let i = 0; i < 180; i++) {
        const a = (TAU * i) / 180;
        const l = r * (i % 5 ? 0.99 : 1.035);
        c.beginPath();
        c.moveTo(x + Math.cos(a) * r * 0.956, y + Math.sin(a) * r * 0.956);
        c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        c.stroke();
      }
    }
    for (const scale of [1, 1.026]) {
      c.strokeStyle = accent + "90";
      c.lineWidth = 0.9;
      c.beginPath();
      c.arc(x, y, r * scale, 0, TAU);
      c.stroke();
    }
    for (const a of [Math.PI, 0]) glint(c, x + r * Math.cos(a), y, 13, accent);
  }

  for (let i = 0; i < 1550; i++) {
    const px = rand() * w,
      py = rand() * 1000;
    const dist = Math.hypot(px - x, py - y) / d;
    const scale = dist > 0.72 ? 0.22 : 1;
    const col = i % 3 ? accent : style.ink;
    c.globalAlpha = rand() * 0.68 * scale;
    if (i % 57 === 0) glint(c, px, py, 2 + rand() * 4.5, col);
    else {
      c.fillStyle = col;
      const s = 0.25 + rand() ** 3 * 2.25;
      c.fillRect(px, py, s, s);
    }
  }
  c.restore();
}

export function iceTree(source: HTMLCanvasElement) {
  const frame = document.createElement("canvas");
  frame.width = source.width;
  frame.height = source.height;
  const ctx = frame.getContext("2d")!;
  ctx.drawImage(source, 0, 0);
  const pixels = ctx.getImageData(0, 0, frame.width, frame.height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const k = Math.min(
      1,
      Math.pow(Math.max(data[i], data[i + 1], data[i + 2]) / 255, 0.72) * 1.42,
    );
    data[i] = 14;
    data[i + 1] = 53;
    data[i + 2] = 132;
    data[i + 3] = 255 * k;
  }
  ctx.putImageData(pixels, 0, 0);
  return frame;
}
const words = new Intl.Segmenter(undefined, { granularity: "grapheme" });
function wrap(c: Context, text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const { segment: letter } of words.segment(text)) {
    if (letter === "\n") {
      lines.push(line);
      line = "";
      continue;
    }
    if (line && c.measureText(line + letter).width > width) {
      const space = line.lastIndexOf(" ");
      if (space > line.length * 0.48 && letter !== " ") {
        lines.push(line.slice(0, space));
        line = line.slice(space + 1);
      } else {
        lines.push(line);
        line = "";
      }
    }
    line = (line + letter).trimStart();
  }
  if (line) lines.push(line);
  return lines;
}
type Source = {
  seed: number;
  brand: Path2D;
  headline: string;
  tree: HTMLCanvasElement;
  frost: HTMLCanvasElement;
  mark: Path2D;
  markWidth: number;
};
export const fonts = {
  auto: { en: "Auto", zh: "默认", family: "" },
  script: {
    en: "Script",
    zh: "书法",
    family: '"Great Vibes", "Ma Shan Zheng", cursive',
  },
  classic: {
    en: "Roman",
    zh: "典雅",
    family: '"Cinzel", "ZCOOL XiaoWei", serif',
  },
  sketch: {
    en: "Sketch",
    zh: "手写",
    family: '"Caveat", "Long Cang", cursive',
  },
} as const;
export const greeting = (lang: Language) =>
  lang === "zh" ? "圣诞快乐" : "Merry Christmas";

function profile(c: Context, card: Card, width: number, wide: boolean) {
  const { style, nickname, description, address, lang } = card;
  const name = nickname.trim() || greeting(lang);
  const custom = fonts[card.font].family;
  const family =
    custom || (["nova", "orbit", "frost"].includes(style.id) ? sans : serif);
  const face = custom
    ? "400 "
    : (family === serif && style.id !== "aurora" ? "italic " : "") +
      (family === serif ? "500 " : "700 ");
  const lines: {
    text: string;
    font: string;
    y: number;
    color: string;
    spacing: string;
    left: number;
    right: number;
  }[] = [];
  c.save();
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  let y = 0;
  const add = (
    text: string,
    weight: string,
    font: string,
    size: number,
    min: number,
    limit: number,
    color: string,
    spacing = "0px",
  ) => {
    if (!text) return;
    c.letterSpacing = spacing;
    let rows: string[];
    do {
      c.font = weight + size + "px " + font;
      rows = wrap(c, text, width);
      if (rows.length <= limit || size <= min) break;
      size -= 2;
    } while (true);
    // Align the visible ink, including script swashes and CJK side bearings.
    for (const [i, row] of rows.entries()) {
      const metrics = c.measureText(row.trimEnd());
      const top = Math.max(0, metrics.actualBoundingBoxAscent);
      if (i) y += size * 0.38;
      lines.push({
        text: row.trimEnd(),
        font: c.font,
        y: y + top,
        color,
        spacing,
        left: -metrics.actualBoundingBoxLeft,
        right: metrics.actualBoundingBoxRight,
      });
      y += top + Math.max(0, metrics.actualBoundingBoxDescent);
    }
  };
  const display = card.font === "sketch" || card.font === "script";
  add(
    name,
    face,
    family,
    wide ? (display ? 104 : 86) : display ? 76 : 64,
    36,
    1,
    style.ink,
  );
  if (description.trim()) y += wide ? 40 : 26;
  add(
    description.trim().replace(/\s*\n\s*/g, " "),
    "400 ",
    sans,
    wide ? 30 : 24,
    17,
    3,
    style.ink + "e6",
    "0.7px",
  );
  if (address.trim()) y += wide ? 28 : 19;
  add(
    address.trim(),
    "400 ",
    sans,
    wide ? 23 : 18,
    15,
    1,
    style.ink + "bb",
    "0.6px",
  );
  c.restore();
  return {
    height: y,
    draw(x: number, top: number, alignment: "left" | "center" | "right") {
      c.save();
      c.textAlign = "left";
      c.textBaseline = "alphabetic";
      for (const line of lines) {
        c.font = line.font;
        c.fillStyle = line.color;
        c.letterSpacing = line.spacing;
        const edge =
          alignment === "center"
            ? (line.left + line.right) / 2
            : line[alignment];
        c.fillText(line.text, x - edge, top + line.y);
      }
      c.restore();
    },
  };
}

// The same beveled inlay holds the masthead and the small maker's mark.
function inlay(c: Context, w: number, pad: number, card: Card, art: Source) {
  const { style, lang, github } = card;
  const frost = style.id === "frost";
  const [shadow, metal, shine] = frost
    ? ["#517697", "#96afc8", "#ffffff"]
    : ["gala", "orbit", "nova"].includes(style.id)
      ? ["#924a47", "#eab292", "#fff1cb"]
      : ["#796039", "#d9af68", "#fff4c4"];
  const foil = c.createLinearGradient(0, 0, w, 910);
  [metal, shine, shadow, metal, shine, metal, shadow, shine, metal].forEach(
    (color, i) => foil.addColorStop(i / 8, color),
  );
  c.save();
  c.lineJoin = "round";
  c.strokeStyle = foil;
  c.lineWidth = 1.7;
  c.strokeRect(15, 15, w - 30, 970);
  c.lineWidth = 0.75;
  c.globalAlpha = 0.72;
  c.strokeRect(20, 20, w - 40, 960);
  c.globalAlpha = 1;
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      c.save();
      c.translate(sx > 0 ? 20 : w - 20, sy > 0 ? 20 : 980);
      c.scale(sx, sy);
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(0, 64);
      c.lineTo(4, 28);
      c.lineTo(28, 4);
      c.lineTo(64, 0);
      c.stroke();
      glint(c, 8, 8, 7, shine);
      c.restore();
    }
  c.textBaseline = "middle";
  c.textAlign = "left";
  c.save();
  c.translate(pad - 2, 48);
  c.scale(26 / 24, 26 / 24);
  c.lineWidth = 1.6;
  c.lineCap = "round";
  c.strokeStyle = frost ? style.accent : "#ffe1a0";
  c.stroke(art.brand);
  c.restore();
  c.fillStyle = frost ? style.ink : "#fff5dd";
  c.font = "400 30px " + art.headline;
  c.letterSpacing = "-.75px";
  const title = lang === "zh" ? "智慧树" : "AI Tree";
  c.fillText(title, pad + 34, 62);
  const after = pad + 55 + c.measureText(title).width;
  c.textAlign = "right";
  c.letterSpacing = "2px";
  c.font = "500 17px " + sans;
  const dates = "1928 — 2026";
  c.fillText(dates, w - pad, 62);
  const before = w - pad - 22 - c.measureText(dates).width;
  c.fillStyle = foil;
  c.globalAlpha = 0.52;
  c.fillRect(after, 61, before - after, 0.8);
  c.globalAlpha = 1;
  glint(c, w / 2, 61, 5.5, shine);
  c.letterSpacing = ".6px";
  c.fillStyle = style.ink;
  c.globalAlpha = 0.58;
  c.font = "400 15px " + sans;
  const credit = github ? "lencx/ai-tree" : "lencx.me/ai-tree";
  const start = (w - c.measureText(credit).width - (github ? 23 : 0)) * 0.5;
  if (github) {
    c.save();
    c.translate(start, 938);
    c.scale(16 / art.markWidth, 16 / art.markWidth);
    c.fill(art.mark);
    c.restore();
  }
  c.textAlign = "left";
  c.fillText(credit, start + (github ? 23 : 0), 947);
  c.fillStyle = foil;
  c.globalAlpha = 0.46;
  for (const x of [start - 64, w - start + 14]) c.fillRect(x, 946, 50, 0.8);
  c.restore();
}

export function paint(
  canvas: HTMLCanvasElement,
  card: Card,
  art: Source,
  thumb = false,
) {
  const { format, style } = card;
  const [width, height] = formats[format];
  const w = (1000 * width) / height;
  const wide = format === "landscape";
  const pad = wide ? 84 : 56;
  const globe = style.id === "globe";
  const floating = globe && card.globeMode === "floating";
  const reverse = style.id === "gala" || style.id === "orbit";
  const c = canvas.getContext("2d", { alpha: false })!;
  canvas.width = thumb ? 120 : width;
  canvas.height = thumb ? 150 : height;
  c.scale(canvas.height / 1000, canvas.height / 1000);
  c.imageSmoothingQuality = "high";
  const block = profile(c, card, w * (wide ? 0.44 : 0.78), wide);
  const space = 760 - block.height;
  const hero = wide
    ? { x: w * (reverse ? 0.275 : 0.725), y: 500, size: 926 }
    : {
        x: w / 2,
        y: reverse ? 888 - space / 2 : 100 + space / 2,
        size: Math.min(
          w * 1.035,
          space * (globe ? 1.09 : style.id === "frost" ? 0.995 : 1.045),
        ),
      };
  sky(c, w, hero, style, art.seed);
  const size = globe ? hero.size * 0.69 : hero.size;
  const cy = globe ? hero.y - hero.size * (floating ? 0.039 : 0.027) : hero.y;
  const unit = hero.size / 1000;
  function drawTree(ctx: Context, y: number) {
    ctx.save();
    ctx.globalCompositeOperation =
      style.id === "frost" ? "source-over" : "screen";
    ctx.drawImage(
      style.id === "frost" ? art.frost : art.tree,
      hero.x - size / 2,
      y - size / 2 - (globe ? hero.size * 0.018 : 0),
      size,
      size,
    );
    ctx.restore();
    if (globe) drawGlobe(ctx, hero.x, y, unit, floating);
  }
  if (!floating) drawTree(c, cy);
  if (wide)
    block.draw(
      reverse ? w - 108 : 108,
      490 - block.height / 2,
      reverse ? "right" : "left",
    );
  else block.draw(w / 2, reverse ? 108 : 882 - block.height, "center");

  inlay(c, w, pad, card, art);
  const field = globe ? { x: hero.x, y: cy, size: hero.size * 0.78 } : hero;
  const stars = makeField(art.seed, style, field, w);
  const weather = makeWeather(
    card.effect ?? defaultEffect[style.id],
    card.fireworks ?? style.id === "nova",
    art.seed,
    style,
    field,
    w,
  );
  const frame = (ctx: Context, seconds: number) => {
    if (globe) {
      ctx.save();
      const k = ctx.canvas.height / 1000;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      const y = cy + (floating ? floatOffset(seconds) * unit : 0);
      if (floating) drawTree(ctx, y);
      drawGlobeLights(ctx, hero.x, cy, unit, seconds, floating);
      ctx.beginPath();
      ctx.arc(hero.x, y, hero.size * 0.392, 0, TAU);
      ctx.clip();
      ctx.beginPath();
      ctx.rect(0, 0, w, y + hero.size * 0.29);
      ctx.clip();
    }
    stars(ctx, seconds);
    weather(ctx, seconds);
    if (globe) ctx.restore();
  };
  if (thumb) frame(c, 0);
  return frame;
}
