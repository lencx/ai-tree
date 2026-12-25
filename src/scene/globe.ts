import { random, TAU } from "./lights";

type Context = CanvasRenderingContext2D;
type Stops = [number, string][];
function shade(g: CanvasGradient, stops: Stops) {
  for (const [p, color] of stops) g.addColorStop(p, color);
  return g;
}

// A front half-turn of each strand. Widening the foot and varying the pitch
// lets the same light as the helix appear to pool below the sphere.
const rim = [264, 300, 40] as const;
function strand(a: number, v: number) {
  const r = rim[0] - 33 * Math.sin(v * Math.PI) + 78 * v * v;
  const height =
    v * 111 +
    Math.sin(Math.PI * v) * (8 * Math.sin(a * 2.5 + v * 5) + 9 * Math.cos(a));
  return [
    Math.cos(a) * r,
    rim[1] + height + Math.sin(a) * (rim[2] - v * 6),
  ] as const;
}

// Cache the optical layer and the fine grains once per mode.
function crystal(floating: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1800;
  const c = canvas.getContext("2d")!;
  c.setTransform(1.8, 0, 0, 1.8, 900, 900);
  const rand = random(1225);
  function oval(
    x: number,
    y: number,
    rx: number,
    ry: number,
    color: string | CanvasGradient,
  ) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fill();
  }
  function pool(x: number, y: number, rx: number, ry: number, color: string) {
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    oval(
      0,
      0,
      1,
      1,
      shade(c.createRadialGradient(0, 0, 0, 0, 0, 1), [
        [0, color],
        [1, color.slice(0, 7) + "00"],
      ]),
    );
    c.restore();
  }
  c.save();
  if (!floating) {
    pool(0, 431, 488, 60, "#548fff56");
    pool(0, 435, 392, 35, "#78eaff60");
    // Let the upper strand of luminous dust wrap over the glass.
    c.beginPath();
    c.moveTo(-420, -420);
    c.lineTo(420, -420);
    c.lineTo(420, rim[1] + 2);
    c.ellipse(0, rim[1] + 2, rim[0], rim[2], 0, 0, Math.PI);
    c.lineTo(-420, rim[1] + 2);
    c.clip();
  }
  pool(0, 0, 473, 463, "#387bcb25");
  oval(
    0,
    0,
    415,
    415,
    shade(c.createRadialGradient(0, 0, 0, 0, 0, 415), [
      [0, "#34538700"],
      [0.54, "#215fa60a"],
      [0.81, "#2a91cd1d"],
      [0.9, "#7cbff137"],
      [0.926, "#b6ecff54"],
      [0.939, "#283b6380"],
      [0.952, "#abecff83"],
      [0.959, "#edffffdd"],
      [0.963, "#7bc9f589"],
      [0.97, "#619bff1c"],
      [1, "#72bafe00"],
    ]),
  );
  c.save();
  c.beginPath();
  c.arc(0, 0, 398, 0, TAU);
  c.clip();
  pool(-245, -266, 237, 204, "#a8ecff34");
  pool(266, 129, 205, 260, "#6d6dff2e");
  pool(0, 325, 398, 94, "#80dfffac");
  pool(0, 293, 359, 41, "#c7f6ffae");
  // Snow reflects the lower edge of the tree in the curved glass.
  oval(
    0,
    324,
    294,
    68,
    shade(c.createLinearGradient(0, 256, 0, 367), [
      [0, "#abebff00"],
      [0.2, "#94cdf63f"],
      [0.34, "#dcfaffac"],
      [0.43, "#fafdfed9"],
      [0.59, "#6faad3ce"],
      [0.83, "#143352ec"],
      [1, floating ? "#6fb0e700" : "#6fb0e7bf"],
    ]),
  );
  pool(0, 295, 208, 46, "#ffe9b671");
  pool(0, 335, 268, 28, "#103b6bcd");
  for (let i = 0; i < 3400; i++) {
    const x = (rand() - 0.5) * 555;
    const y =
      296 +
      Math.sin(x * 0.033) * 4 +
      Math.cos(x * 0.01) * 2 +
      (rand() + rand() - 1) * 34;
    const r = rand() ** 3 * 1.7 + 0.35;
    oval(x, y, r, r, i % 6 ? "#f3ffff9a" : "#ffdf9bb3");
  }
  c.restore();

  // Tapered highlights follow curved meridians, leaving the labels clear.
  function reflection(
    a: number,
    b: number,
    r: number,
    width: number,
    color: string | CanvasGradient,
  ) {
    c.beginPath();
    for (const sign of [-1, 1]) {
      for (let i = 0; i <= 96; i++) {
        const t = sign < 0 ? i / 96 : 1 - i / 96;
        const angle = a + (b - a) * t;
        const v = r + sign * width * Math.pow(Math.sin(t * Math.PI), 1.35);
        c.lineTo(v * Math.cos(angle), v * Math.sin(angle));
      }
    }
    c.fillStyle = color;
    c.fill();
  }
  reflection(
    3.3,
    4.82,
    344,
    28,
    shade(c.createLinearGradient(-300, -170, -70, -355), [
      [0, "#acdcff00"],
      [0.28, "#c6efff24"],
      [0.65, "#e6fbff70"],
      [1, "#c9eaff00"],
    ]),
  );
  reflection(3.72, 4.55, 362, 7, "#f3ffffa1");
  reflection(3.0, 3.67, 372, 4, "#d2fdffab");
  reflection(4.1, 4.94, 388, 1.8, "#fffdeaed");
  reflection(4.82, 5.97, 380, 7, "#8fdcff54");
  reflection(5.53, 6.65, 364, 14, "#bacbff40");
  reflection(5.88, 6.54, 372, 3.7, "#fff5edda");
  reflection(0.17, 1.16, 390, 2, "#ffe7b8f5");
  reflection(2.21, 3.05, 388, 3, "#a1e7ffcd");
  reflection(2.42, 3.2, 371, 5, "#97ceff7a");
  for (const [a, radius] of [
    [3.94, 390],
    [5.92, 371],
    [2.49, 389],
  ]) {
    const x = Math.cos(a) * radius,
      y = Math.sin(a) * radius;
    pool(x, y, 44, 44, "#d9f6ffe7");
    pool(x, y, 3, 37, "#ffffff");
    pool(x, y, 34, 3, "#ffffff");
    oval(x, y, 3.5, 3.5, "#ffffff");
  }

  c.restore();
  if (floating) {
    reflection(0.91, 2.2, 376, 6, "#9edeff60");
    reflection(1.15, 2.23, 392, 2.1, "#e8fffef2");
    pool(0, 384, 210, 43, "#91f5ff52");
    return canvas;
  }
  pool(0, 343, 291, 39, "#ffe7aa62");
  pool(0, 369, 296, 57, "#68879e6b");
  pool(0, 389, 292, 46, "#ffb33b2c");
  pool(0, 412, 391, 49, "#e1b66a55");
  pool(0, 442, 343, 15, "#ffcb7057");

  // Soft caustics and individual grains share the same continuous profile.
  // Avoid hard contours where the glass meets the light.
  const ice = ["#ecffff", "#87edff", "#c9e4ff"];
  const gold = ["#fff7ce", "#ffd880", "#ffa944"];
  c.save();
  c.globalCompositeOperation = "lighter";
  for (const [v, n, width] of [
    [0, 3050, 3.4],
    [0.09, 1350, 5.4],
    [0.39, 870, 8],
    [0.64, 990, 7],
    [0.89, 1600, 4.5],
    [1, 3500, 3.4],
    [-1, 5500, 12],
  ]) {
    const warm = v === 0 || v === 0.64 || v === 1;
    if (v >= 0) {
      for (let i = 0; i < 220; i++) {
        const [x, y] = strand((i * Math.PI) / 219, v);
        const p = Math.sin((i * Math.PI) / 219);
        c.globalAlpha = 0.12 * p;
        pool(x, y, 20, 8, warm ? "#ffb636a3" : "#97e1ff66");
      }
    }
    for (let i = 0; i < n; i++) {
      const a = Math.PI * rand();
      const [px, py] = strand(a, v < 0 ? rand() : v);
      const spread = 1 + rand() ** 6 * 5;
      const x = px + (rand() - 0.5) * spread * (v > 0.8 ? 23 : 9);
      const y = py + (rand() + rand() - 1) * width * spread;
      const palette = rand() < (warm ? 0.78 : 0.33) ? gold : ice;
      c.fillStyle = palette[i % 3];
      const r = 0.28 + rand() ** 4 * 1.68;
      c.globalAlpha =
        (0.18 + 0.82 * rand()) *
        (v < 0 ? 0.59 : 1) *
        (0.56 + 0.44 * Math.sin(a));
      c.fillRect(x - r / 2, y - r / 2, r, r);
    }
  }
  c.restore();
  return canvas;
}

let mounted: HTMLCanvasElement | undefined,
  suspended: HTMLCanvasElement | undefined;
export function drawGlobe(
  c: Context,
  x: number,
  y: number,
  unit: number,
  floating = false,
) {
  const plate = floating
    ? (suspended ??= crystal(true))
    : (mounted ??= crystal(false));
  c.drawImage(plate, x - 500 * unit, y - 500 * unit, 1000 * unit, 1000 * unit);
}

function flare(color: string) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 64;
  const c = tile.getContext("2d")!;
  c.fillStyle = shade(c.createRadialGradient(32, 32, 0, 32, 32, 32), [
    [0, "#ffffff"],
    [0.08, "#fffff7"],
    [0.18, color + "c7"],
    [0.48, color + "35"],
    [1, color + "00"],
  ]);
  c.fillRect(0, 0, 64, 64);
  c.fillStyle = "#fffeeeed";
  c.translate(32, 32);
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI * 0.5);
    c.beginPath();
    c.moveTo(-2, 0);
    c.lineTo(0, 31);
    c.lineTo(2, 0);
    c.fill();
  }
  return tile;
}

const lightSeed = random(2291);
const sparks = Array.from({ length: 720 }, (_, i) => ({
  layer: [0, 0.09, 0.39, 0.64, 0.89, 1, lightSeed()][i % 7],
  phase: lightSeed() * TAU,
  speed: 0.1 + lightSeed() * 0.26,
  size: i % 41 === 0 ? 28 + lightSeed() * 28 : 2.5 + lightSeed() ** 3 * 14,
  lift: (lightSeed() - 0.5) * 13,
  warm: i % 3 !== 1,
}));
let ice: HTMLCanvasElement, gold: HTMLCanvasElement;

export const floatOffset = (t: number) => 11 * Math.sin(t * 1.14);

// In floating mode the pool stays on the ground and broadens as the
// sphere rises. The globe and Three.js camera share the same displacement.
export function drawGlobeLights(
  c: Context,
  x: number,
  y: number,
  unit: number,
  t: number,
  floating: boolean,
  rotation = 0,
) {
  ice ??= flare("#66dcff");
  gold ??= flare("#ffbe56");
  c.save();
  c.translate(x, y);
  c.scale(unit, unit);
  c.globalCompositeOperation = "lighter";
  const lift = floating ? floatOffset(t) : 0;
  if (floating) {
    const r = 310 - 2 * lift;
    c.save();
    c.translate(0, 462);
    c.scale(r, 24);
    c.globalAlpha = 0.81 + lift * 0.013;
    c.fillStyle = shade(c.createRadialGradient(0, 0, 0, 0, 0, 1), [
      [0, "#e1fffeae"],
      [0.16, "#80e6ff91"],
      [0.61, "#439fff55"],
      [0.75, "#82ddff63"],
      [1, "#65aeff00"],
    ]);
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  for (const s of sparks) {
    const a =
      s.phase + (s.layer < 0.4 ? 1 : -1) * t * s.speed + rotation * 0.36;
    const front = Math.sin(a);
    if (!floating && front <= 0) continue;
    const pulse = 0.5 + 0.5 * Math.sin(6 * a + 2.1 * t + s.phase);
    const [px, py] = floating
      ? [
          Math.cos(a) * (166 + s.layer * 92 - lift * 1.4),
          462 + front * (10 + s.layer * 6),
        ]
      : strand(a, s.layer);
    const d = s.size * (0.43 + 0.62 * pulse) * (floating ? 0.62 : 1);
    const dy = s.lift + Math.sin(3 * a + t) * 2;
    c.globalAlpha =
      (floating ? 0.52 : Math.min(1, front * 3)) * (0.21 + 0.79 * pulse ** 2);
    c.drawImage(
      s.warm && (!floating || s.layer === 1) ? gold : ice,
      px - d / 2,
      py + dy - d / 2,
      d,
      d,
    );
  }
  c.restore();
}

const rand = random(2512);
const flakes = Array.from({ length: 235 }, () => ({
  phase: rand(),
  angle: rand() * TAU,
  radius: Math.sqrt(rand()),
  speed: 0.054 + rand() * 0.096,
  size: 0.65 + rand() ** 2 * 2.8,
}));
export function drawSnow(
  c: Context,
  x: number,
  y: number,
  unit: number,
  t: number,
  rotation: number,
) {
  c.save();
  c.translate(x, y);
  c.scale(unit, unit);
  c.fillStyle = "#dcf6ff";
  for (const s of flakes) {
    const v = (s.phase + t * s.speed) % 1;
    const py = v * 662 - 385;
    const a = s.angle + t * 0.24 + rotation;
    const z = Math.sin(a) * s.radius;
    const px = Math.cos(a) * s.radius * Math.sqrt(385 ** 2 - py ** 2);
    c.globalAlpha = (0.56 + z * 0.38) * Math.min(1, v * 10, (1 - v) * 12);
    c.beginPath();
    c.arc(px, py, s.size * (1 + z * 0.42), 0, TAU);
    c.fill();
  }
  c.restore();
}
