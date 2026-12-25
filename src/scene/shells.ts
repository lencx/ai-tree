import { fade, random, TAU, warm, gold } from "./lights";
import { sampleFlight, traceFlight, type Body } from "./flight";
import {
  shapeBurst,
  splitCross,
  shuffledPatterns,
  type Kick,
  type Pattern,
} from "./patterns";
import type { Segment } from "./trails";

type Spark = (
  x: number,
  y: number,
  z: number,
  color: number[],
  size: number,
  alpha: number,
  flare?: boolean,
) => void;
type Glow = (
  x: number,
  y: number,
  r: number,
  c: string,
  a: number,
  ry?: number,
) => void;
interface Star {
  path: Float32Array;
  start: number;
  life: number;
  tail: number;
  phase: number;
  width: number;
  color: number[];
  effect: Kick["effect"];
}

export const burnTime = 4.8;

function createStars(
  kind: Pattern,
  seed: number,
  origin: Body,
  r: number,
  primary: number[],
  secondary: number[],
) {
  const rng = random(seed);
  const colors = { warm, gold, primary, secondary };
  const out: Star[] = [];
  const wind = 5 + 18 * rng();
  function emit(from: Body, kick: Kick, start: number) {
    const path = traceFlight(
      {
        ...from,
        vx: from.vx + kick.vx,
        vy: from.vy + kick.vy,
        vz: from.vz + kick.vz,
      },
      kick.drag,
      kick.life,
      wind,
    );
    out.push({
      path,
      start,
      life: kick.life,
      tail: kick.tail,
      width: kick.width,
      color: colors[kick.tone],
      effect: kick.effect,
      phase: rng() * TAU,
    });
    return path;
  }
  for (const kick of shapeBurst(kind, r, rng)) {
    const path = emit(origin, kick, 0);
    if (kick.effect !== "split") continue;
    const center = sampleFlight(path, kick.life, { ...origin });
    for (const child of splitCross(r, rng)) {
      emit(
        center,
        {
          ...child,
          drag: 2.1 / r,
          life: 0.86 + 0.32 * rng(),
          tail: 0.64,
          width: 2.35,
          tone: rng() < 0.25 ? "warm" : "primary",
          effect: "glitter",
        },
        kick.life,
      );
    }
  }
  return out;
}

export function createShells(
  spark: Spark,
  segment: Segment,
  glow: Glow,
  colors: number[][],
  palette: string[],
  record: boolean,
) {
  const cache = new Map<string, Star[]>();
  // The interactive show gets a new sequence each time. Both videos use
  // the same seed so the English and Chinese versions stay frame-aligned.
  let seed = 0,
    bag: Pattern[] = [];
  function shuffle() {
    seed = record ? 78171 : Math.floor(Math.random() * 0x7fffffff);
    bag = shuffledPatterns(random(seed));
    cache.clear();
  }
  shuffle();
  const scratch: Body = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  function drawStar(star: Star, age: number, mul: number) {
    const { life, tail, phase, effect, path, color, width } = star;
    const t = age - star.start;
    if (t < 0 || t >= life + tail) return;
    const head = Math.min(life, t),
      back = Math.max(0, t - tail);
    const strobe = effect === "strobe";
    const bead = effect === "bead";
    const glitter = effect === "glitter";
    const flicker = strobe
      ? 0.18 + 0.82 * Math.cos(phase + (8 + phase) * t) ** 6
      : 0.75 + 0.25 * Math.sin(phase + t * (14 + 2 * phase));
    const light =
      mul * (effect === "split" ? 1 : 1 - fade(life * 0.68, life, t));
    const p = sampleFlight(path, head, scratch);
    const variation = 0.8 + 0.44 * Math.sin(phase * 17) ** 2;
    if (t < life) {
      spark(
        p.x,
        p.y,
        p.z,
        color,
        ((strobe || bead ? 15 : 10) + width) * variation,
        light * flicker * 2.15,
      );
      spark(
        p.x,
        p.y,
        p.z,
        warm,
        5 + width * 0.55,
        light * flicker * (bead ? 1.2 : 2.25),
      );
      if (phase < 1.05 && flicker > 0.62)
        spark(
          p.x,
          p.y,
          p.z,
          warm,
          (24 + phase * 20) * variation,
          light * (flicker - 0.62) * 3.1,
          true,
        );
      spark(
        p.x,
        p.y,
        p.z,
        color,
        (strobe ? 46 : 40) * variation,
        light * flicker * (strobe ? 0.36 : 0.21),
      );
    }
    // Integrate brightness along past positions. After burnout the tail
    // recedes from the oldest end while the final point cools in place.
    const power =
      mul * variation * (bead ? 0.27 : strobe ? 0.42 : glitter ? 0.84 : 0.92);
    let x = p.x,
      y = p.y,
      z = p.z;
    let prev =
      power *
      (1 - (t - head) / tail) ** 1.5 *
      (effect === "split" ? 1 : 1 - fade(life * 0.68, life, head));
    const steps = Math.max(2, Math.ceil((head - back) * 13));
    for (let j = 1; j <= steps; j++) {
      const sec = head - ((head - back) * j) / steps;
      const lag = t - sec;
      const alpha =
        power *
        Math.max(0, 1 - lag / tail) ** 1.5 *
        (effect === "split" ? 1 : 1 - fade(life * 0.68, life, sec)) *
        (0.82 + 0.18 * Math.sin(phase * 23 + sec * 28));
      sampleFlight(path, sec, p);
      segment(
        x,
        y,
        z,
        p.x,
        p.y,
        p.z,
        color,
        variation * width * (1 - (0.36 * lag) / tail),
        prev,
        alpha,
      );
      x = p.x;
      y = p.y;
      z = p.z;
      prev = alpha;
    }
    if (!glitter && effect !== "silk") return;
    // Burning fragments shed smaller, short-lived embers. Use fixed emission
    // times so sparks do not teleport between frames at different frame rates.
    const dt = (glitter ? 0.024 : 0.044) * variation;
    const end = Math.min(t, life);
    for (
      let sec = dt * (Math.ceil(Math.max(0, t - 0.72) / dt - phase) + phase);
      sec < end;
      sec += dt
    ) {
      const lag = t - sec;
      const p = sampleFlight(path, sec, scratch);
      const drift = -Math.expm1(-lag * 9) / 9;
      const noise = Math.sin(phase + sec * 738);
      const a =
        mul *
        (1 - fade(0.02, 0.72, lag)) *
        (1 - fade(0.62 * life, life, sec)) *
        (0.36 + 1.35 * Math.sin(25 * lag + phase * 13 + sec * 127) ** 4);
      spark(
        p.x + 0.32 * p.vx * drift + lag * (14 + noise * 34),
        p.y +
          0.32 * p.vy * drift -
          59 * lag * lag +
          Math.cos(phase + sec * 462) * 24 * lag,
        p.z + 0.32 * p.vz * drift,
        noise > 0 ? warm : color,
        (6.3 + 3.25 * noise) * variation,
        a,
      );
    }
  }
  function shell(
    x: number,
    y: number,
    r: number,
    age: number,
    ci: number,
    mul = 1,
    vx = 0,
    vy = 0,
    slot = 0,
    pattern?: Pattern,
  ) {
    if (age < 0 || age > burnTime) return;
    const kind = pattern ?? bag[slot % bag.length];
    const key = [kind, slot, x, y, r, ci, vx, vy].join("/");
    let stars = cache.get(key);
    if (!stars) {
      const origin = { x, y, z: 0, vx, vy, vz: 0 };
      stars = createStars(
        kind,
        (seed + Math.imul(slot + 1, 0x9e3779b1)) | 0,
        origin,
        r,
        colors[ci],
        colors[(ci + 1) % colors.length],
      );
      if (cache.size >= 26) cache.delete(cache.keys().next().value!);
      cache.set(key, stars);
    }
    const flash = 1 - fade(0.018, 0.17, age);
    glow(
      x,
      y,
      r * 1.65,
      palette[ci],
      mul * (0.25 * Math.exp(-age * 2.5) + flash * 0.32),
    );
    if (flash > 0) {
      glow(x, y, r * (0.27 + age * 1.55), "#fff2bd", flash * 1.8);
      glow(x, y, r * 1.6, "#ffdfad", flash * 0.86, 7);
    }
    for (const star of stars) drawStar(star, age, mul);
  }
  return { shell, shuffle };
}
