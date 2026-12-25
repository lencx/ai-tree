import { fade, random, TAU } from "../scene/lights";
import type { Hero, Style } from "./art";

type Context = CanvasRenderingContext2D;
const colors = {
  aurora: ["#8c5dff", "#13efed", "#6effab", "#ff79b8", "#ffe7ad"],
  gala: ["#ff5a65", "#ff9b70", "#ffcd82", "#ffd6b9", "#fff6db"],
  orbit: ["#f24fae", "#866dff", "#76deff", "#ffb399", "#fff4e9"],
  frost: ["#448edf", "#38759b", "#a370ff", "#ffffff", "#ffffff"],
  midnight: ["#dd8135", "#edc682", "#ffce89", "#f3aa52", "#fff0bb"],
  nova: ["#ff598e", "#8566ff", "#f88e43", "#42fff0", "#ffe8b7"],
  globe: ["#9fe7ff", "#7ab9ff", "#99ffef", "#ffde95", "#ffffff"],
};

// Soft edges, a hot core and occasional diffraction spikes. Draw these once
// per palette, then project the sprites instead of blurring every point.
function sprite(color: string, flare: boolean) {
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 48;
  const c = stamp.getContext("2d")!;
  c.translate(24, 24);
  const light = c.createRadialGradient(0, 0, 0, 0, 0, 24);
  light.addColorStop(0, "#fffef8");
  light.addColorStop(0.1, color);
  light.addColorStop(0.25, color + "78");
  light.addColorStop(0.58, color + "22");
  light.addColorStop(1, color + "00");
  c.fillStyle = light;
  c.fillRect(-24, -24, 48, 48);
  if (flare) {
    c.fillStyle = "#fffef8";
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      c.beginPath();
      c.moveTo(-1.4, 0);
      c.lineTo(0, -24);
      c.lineTo(1.4, 0);
      c.fill();
    }
  }
  return stamp;
}
const atlas = new Map<string, HTMLCanvasElement[]>();

export function makeField(seed: number, style: Style, hero: Hero, w: number) {
  const rand = random(Math.floor(seed * 1e7));
  const light = style.id === "frost";
  const { size, x, y } = hero;
  const tilt = (rand() - 0.5) * 1.12;
  const direction = rand() > 0.5 ? 1 : -1;
  const depth = 0.12 + rand() * 0.24;
  const rings = Array.from({ length: 3 }, (_, i) => ({
    angle: tilt + (i - 1) * (0.35 + rand() * 0.5),
    height: (i - 1) * 0.22,
    phase: rand() * TAU,
    rate: direction * (0.14 + 0.1 * rand()) * (i === 1 ? -1 : 1),
    radius: 0.4 + 0.15 * rand(),
  }));
  const palette = colors[style.id];
  const sprites =
    atlas.get(style.id) ??
    [false, true].flatMap((flare) =>
      palette.map((tone) => sprite(tone, flare)),
    );
  atlas.set(style.id, sprites);
  const motes = Array.from({ length: 2100 }, (_, i) => {
    const band = rings[i % 3];
    const flare = i % 63 === 0;
    const phase = TAU * rand();
    const mist = rand() ** 3;
    return {
      band,
      phase,
      longitude: TAU * rand(),
      radius: band.radius + (0.05 + 0.48 * mist) * (rand() - 0.5),
      height: band.height + (0.05 + 0.49 * mist) * (rand() - 0.5),
      speed: band.rate * (0.87 + 0.23 * rand()),
      diameter: flare ? 13 + rand() * 23 : 2.4 + rand() ** 3 * 10,
      stamp:
        sprites[
          (flare ? palette.length : 0) + Math.floor(rand() * palette.length)
        ],
      intensity: 0.34 + 0.65 * rand(),
    };
  });
  return function draw(c: Context, seconds: number) {
    c.save();
    const k = c.canvas.height / 1000;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.globalCompositeOperation = light ? "source-over" : "lighter";
    for (const s of motes) {
      const { band, phase } = s;
      const a = s.longitude + seconds * s.speed;
      const z = Math.sin(a) * s.radius;
      const zoom = 1 / (1 - z * 0.36);
      const dx = Math.cos(a) * s.radius * zoom;
      const dy =
        (s.height +
          z * depth +
          dx * band.angle +
          0.065 * Math.sin(3 * a + band.phase + seconds * 0.22)) *
        zoom;
      const px = x + dx * size,
        py = y + dy * size;
      if (px < 24 || px > w - 24 || py < 30 || py > 961) continue;
      // Keep streams behind the tree and inside the illustration's margins.
      const mask =
        fade(0.09 + dy * 0.38, 0.25 + dy * 0.4, Math.abs(dx)) *
        (1 - fade(0.39, 0.55, Math.abs(dy))) *
        (1 - fade(0.48, 0.67, Math.abs(dx)));
      if (mask < 0.015) continue;
      const pulse = 0.5 + 0.5 * Math.sin(phase + seconds * 2.8 + a * 3);
      c.globalAlpha =
        mask * s.intensity * (0.24 + 0.76 * pulse) * (light ? 0.76 : 1);
      const d = s.diameter * zoom * (0.8 + 0.42 * pulse);
      c.drawImage(s.stamp, px - d / 2, py - d / 2, d, d);
    }
    c.restore();
  };
}
