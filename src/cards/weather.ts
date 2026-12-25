import { sampleFlight, traceFlight } from "../scene/flight";
import { fade, random, TAU } from "../scene/lights";
import { shapeBurst, shuffledPatterns } from "../scene/patterns";
import type { Hero, Style } from "./art";

export const effects = ["stars", "mist", "rain", "lightning", "snow"] as const;
export type Effect = (typeof effects)[number];
export const defaultEffect: Record<Style["id"], Effect | "none"> = {
  aurora: "stars",
  gala: "mist",
  orbit: "lightning",
  frost: "snow",
  midnight: "stars",
  nova: "none",
  globe: "snow",
};
export function otherEffect(current: Effect | "none") {
  const next = effects.filter((value) => value !== current);
  return next[Math.floor(next.length * Math.random())];
}

type Context = CanvasRenderingContext2D;
type Draw = (ctx: Context, seconds: number) => void;
type Rand = () => number;
type Ink = { color: string; glow: string; ice: boolean };
const cycle = (a: number) => a - Math.floor(a);

function fireworks(rnd: Rand, ink: Ink): Draw {
  const kinds = shuffledPatterns(rnd).filter((p) =>
    ["chrysanthemum", "peony", "willow", "brocade", "dahlia"].includes(p),
  );
  const shells = [
    [-336, -185, 165],
    [296, -251, 139],
    [376, 40, 106],
  ].map(([x, y, r], i) => {
    const stars = shapeBurst(kinds[i], 220, rnd).map((kick) => {
      const { vx, vy, vz, drag, tail, tone } = kick;
      const p = { x: 0, y: 0, z: 0, vx, vy, vz };
      const hue =
        tone === "warm" || tone === "gold"
          ? 42
          : [300, 22, 167][i] + rnd() * 24 + (tone === "secondary" ? 65 : 0);
      return {
        p,
        path: traceFlight(p, drag, 1.14, 6),
        tail,
        color: "hsl(" + hue + " 97% " + (ink.ice ? 39 : 58 + rnd() * 23) + "%)",
        intensity: 0.58 + 0.4 * rnd(),
        spark: rnd() < 0.09,
      };
    });
    return {
      x,
      y,
      r,
      stars,
      phase: [0.43, 0.29, 0.61][i],
      period: 3.4 + rnd() * 0.65,
    };
  });
  return (c, t) => {
    for (const { x, y, r, stars, phase, period } of shells) {
      const u = cycle(phase + t / period),
        age = 0.07 + u * 1.05;
      const alpha = fade(0, 0.1, u) * (1 - fade(0.67, 0.99, u));
      if (alpha < 0.01) continue;
      for (const { p, path, tail, color, intensity, spark } of stars) {
        c.fillStyle = color;
        const steps = 18;
        for (let j = 0; j <= steps; j++) {
          const f = j / steps;
          sampleFlight(path, Math.max(0, age - tail * (1 - f) * 0.65), p);
          const k = r / (220 - 0.13 * p.z);
          const px = x + p.x * k,
            py = y - (p.y + 24) * k;
          const head = j === steps;
          c.globalAlpha = alpha * (head ? 1 : f * intensity * 0.84);
          const radius = ((head ? 3.5 : 1.8) * r) / 150;
          c.fillRect(px - radius * 0.5, py - radius * 0.5, radius, radius);
          if (head && spark) {
            c.fillRect(px - 0.6, py - 6, 1.2, 12);
            c.fillRect(px - 6, py - 0.6, 12, 1.2);
          }
        }
      }
    }
  };
}

// Midpoint displacement gives each branch a different silhouette. Render
// the halo and core once, then gently pulse rather than strobing the card.
function lightning(rnd: Rand, ink: Ink): Draw {
  const bolts = [-1, 1].map((side) => {
    const stamp = document.createElement("canvas");
    stamp.width = 500;
    stamp.height = 790;
    const g = stamp.getContext("2d")!;
    const path = new Path2D(),
      forks = new Path2D();
    function arc(
      p: Path2D,
      x: number,
      y: number,
      tx: number,
      ty: number,
      depth: number,
    ) {
      if (!depth) {
        p.lineTo(tx, ty);
        return;
      }
      const midX = (tx + x) * 0.5 + (rnd() - 0.5) * (ty - y) * 0.62;
      const midY = (ty + y) * 0.5 + (rnd() - 0.5) * (ty - y) * 0.14;
      arc(p, x, y, midX, midY, depth - 1);
      if (p === path && depth === 4) {
        forks.moveTo(midX, midY);
        arc(
          forks,
          midX,
          midY,
          midX + (rnd() - 0.5) * 260,
          midY + 42 + rnd() * 106,
          5,
        );
      }
      arc(p, midX, midY, tx, ty, depth - 1);
    }
    path.moveTo(340, 40);
    arc(path, 340, 40, 160, 354, 6);
    path.lineTo(273, 307);
    arc(path, 273, 307, 90, 760, 6);
    g.lineJoin = "round";
    g.lineCap = "round";
    for (const [width, opacity] of [
      [40, 0.07],
      [18, 0.16],
      [8, 0.36],
      [3, 0.9],
      [1.4, 1],
    ]) {
      g.globalAlpha = opacity;
      g.strokeStyle = width < 4 ? ink.color : ink.glow;
      g.lineWidth = width;
      g.stroke(path);
      g.lineWidth = width * 0.42;
      g.stroke(forks);
    }
    return { stamp, side, phase: rnd() * TAU };
  });
  return (c, t) => {
    for (const { stamp, side, phase } of bolts) {
      c.save();
      c.scale(-side, 1);
      c.globalAlpha =
        0.46 + 0.48 * (0.5 + 0.5 * Math.cos(t * 2.9 + phase)) ** 3;
      c.drawImage(stamp, -500, side === 1 ? -423 : -334, 305, 484);
      c.restore();
    }
  };
}

// Layer translucent, billowing banks at different depths. A pre-rendered
// cloud texture keeps all the gradient work out of the animation loop.
function mist(rnd: Rand, ink: Ink): Draw {
  const wisps = Array.from({ length: 4 }, (_, i) => {
    const stamp = document.createElement("canvas");
    stamp.width = 614;
    stamp.height = 278;
    const g = stamp.getContext("2d")!;
    for (let j = 0; j < 155; j++) {
      const u = rnd();
      const x = 84 + u * 448,
        y = 134 + Math.sin(u * 9 + i) * 31 + (rnd() - 0.5) * 85;
      const radius = 12 + 69 * rnd() ** 2;
      const fog = g.createRadialGradient(x, y, 0, x, y, radius);
      const shade = j % 3 ? ink.glow : ink.color;
      fog.addColorStop(0, shade + "39");
      fog.addColorStop(0.65, shade + "13");
      fog.addColorStop(1, shade + "00");
      g.fillStyle = fog;
      g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    return {
      stamp,
      offset: rnd() * TAU,
      side: i % 2 ? 1 : -1,
      y: [-150, -236, 177, 100][i],
    };
  });
  return (c, t) => {
    for (const { stamp, offset, side, y } of wisps) {
      const a = t * 0.42 + offset;
      c.globalAlpha = 0.34 + 0.14 * Math.sin(a);
      c.drawImage(
        stamp,
        side * (389 + Math.sin(a) * 70) - 287,
        y - 129 + Math.cos(a) * 44,
        574,
        258,
      );
    }
  };
}

function crystal(lobes: number, branches: number) {
  const path = new Path2D();
  for (let i = 0; i < lobes; i++) {
    const a = (TAU * i) / lobes,
      x = Math.cos(a),
      y = Math.sin(a);
    path.moveTo(0, 0);
    path.lineTo(x, y);
    for (let b = 0; b < branches; b++)
      for (const dir of [-1, 1]) {
        const d = 0.61 - b * 0.26;
        path.moveTo(d * x, d * y);
        path.lineTo(
          (d + 0.24) * x + dir * 0.23 * y,
          (d + 0.24) * y - dir * 0.23 * x,
        );
      }
  }
  return path;
}

function shower(kind: "stars" | "rain" | "snow", rnd: Rand, ink: Ink): Draw {
  const rain = kind === "rain",
    snow = kind === "snow";
  const shapes = [crystal(6, 1), crystal(6, 2)];
  const drift = rain ? -0.25 - rnd() * 0.24 : 0;
  const dots = Array.from({ length: rain ? 270 : 145 }, (_, i) => ({
    x: (i % 2 ? -1 : 1) * (92 + rnd() * 505),
    phase: rnd(),
    speed: 0.32 + 0.68 * rnd(),
    shape: shapes[i % 2],
    size: rnd() ** 3,
    twist: (rnd() - 0.5) * 0.9,
  }));
  return (c, t) => {
    c.lineCap = "round";
    for (const { x, phase, speed, size, shape, twist } of dots) {
      const u = cycle(phase + t * speed * (rain ? 0.94 : snow ? 0.11 : 0.034));
      const y = (u - 0.5) * 904,
        a = phase * TAU + t * speed;
      const px = x + (rain ? y * drift : 26 * Math.sin(a));
      const intensity =
        fade(72 + 0.39 * (y + 184), 170 + 0.38 * (y + 184), Math.abs(px)) *
        Math.sin(u * Math.PI);
      if (intensity < 0.035) continue;
      c.globalAlpha = intensity * (0.45 + 0.53 * speed);
      if (rain) {
        const len = 14 + size * 66;
        c.strokeStyle = ink.glow;
        c.lineWidth = 1 + size * 1.6;
        c.beginPath();
        c.moveTo(px, y);
        c.lineTo(px - len * drift, y - len);
        c.stroke();
        c.fillStyle = ink.color;
        c.beginPath();
        c.ellipse(px, y, 1.1 + size, 2 + size * 3, -drift, 0, TAU);
        c.fill();
      } else if (snow) {
        const r = 2.3 + size * 20;
        c.save();
        c.translate(px, y);
        c.rotate(t * twist + phase * TAU);
        c.scale(r, r);
        c.strokeStyle = size > 0.45 ? ink.color : ink.glow;
        c.lineWidth = 1.5 / r + 0.04;
        c.stroke(shape);
        c.restore();
      } else {
        const r = (3 + size * 21) * (0.68 + 0.32 * Math.cos(a * 3.8));
        c.fillStyle = ink.color;
        c.beginPath();
        c.moveTo(px, y - r * 1.4);
        c.quadraticCurveTo(px + r * 0.08, y - r * 0.08, px + r, y);
        c.quadraticCurveTo(px + r * 0.08, y + r * 0.08, px, y + r * 1.4);
        c.quadraticCurveTo(px - r * 0.08, y + r * 0.08, px - r, y);
        c.quadraticCurveTo(px - r * 0.08, y - r * 0.08, px, y - r * 1.4);
        c.fill();
      }
    }
  };
}

export function makeWeather(
  kind: Effect | "none",
  showFireworks: boolean,
  seed: number,
  style: Style,
  hero: Hero,
  w: number,
): Draw {
  const rnd = random(Math.floor(seed * 1e8));
  const ice = style.id === "frost";
  const ink = { ice, color: ice ? "#28589a" : "#fff9e3", glow: style.accent };
  const shells = showFireworks
    ? fireworks(random(Math.floor(seed * 1e8) + 37), ink)
    : null;
  const draw =
    kind === "none"
      ? null
      : kind === "mist"
        ? mist(rnd, ink)
        : kind === "lightning"
          ? lightning(rnd, ink)
          : shower(kind, rnd, ink);
  return (c, t) => {
    c.save();
    const k = c.canvas.height / 1000;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.beginPath();
    c.rect(22, 78, w - 44, 845);
    c.clip();
    c.translate(hero.x, hero.y);
    c.scale(hero.size / 1000, hero.size / 1000);
    c.globalCompositeOperation = ice ? "source-over" : "lighter";
    draw?.(c, t);
    shells?.(c, t);
    c.restore();
  };
}
