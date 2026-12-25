export const figures = ["star", "snowflake"] as const;
// A shuffled set gives each shape a turn. Randomness belongs to the launch,
// never to the render loop, so seeking to a time reconstructs the same burst.
export const patterns = [
  "chrysanthemum",
  "willow",
  "rings",
  "palm",
  "crossette",
  "peony",
  "dahlia",
  "brocade",
  ...figures,
] as const;
export type Pattern = (typeof patterns)[number];
type Random = () => number;
type Figure = (typeof figures)[number];
const isFigure = (p: Pattern): p is Figure => figures.some((f) => f === p);

export function shuffledPatterns(rnd: Random) {
  const bag: Pattern[] = [...patterns];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor((i + 1) * rnd());
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  // Eight traditional shells per seasonal accent. Keep the opening shots
  // radial and preserve the same distribution on successive manual taps.
  const classics = bag.filter((p) => !isFigure(p));
  const set: Pattern[] = [];
  for (const accent of bag.filter(isFigure)) {
    if (set.length) classics.push(...classics.splice(0, 3));
    const run: Pattern[] = [...classics];
    run.splice(4 + Math.floor(3 * rnd()), 0, accent);
    set.push(...run);
  }
  return set;
}

export interface Kick {
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  life: number;
  tail: number;
  width: number;
  tone: "primary" | "secondary" | "warm" | "gold";
  effect: "silk" | "glitter" | "split" | "strobe" | "bead";
}

const tau = 2 * Math.PI;

// Pattern shells are packed in a shallow, tilted plane. Design their outlines
// in velocity space, then let the same drag, wind and gravity drive every star.
function figure(
  kind: Figure,
  r: number,
  rnd: Random,
  spin: number,
  scale: number,
) {
  const result: Kick[] = [];
  const angle = kind === "snowflake" ? spin : (rnd() - 0.5) * 0.33;
  const cs = Math.cos(angle),
    sn = Math.sin(angle);
  const tilt = (rnd() - 0.5) * 0.42;
  const speed = r * 1.94;
  function add(x: number, y: number, tone: Kick["tone"]) {
    x += (rnd() - 0.5) * 0.066;
    y += (rnd() - 0.5) * 0.066;
    // Give the slower, inner stars a little more drag so the outline expands
    // evenly at first, before the separate fragments drift and sag.
    const span = Math.hypot(x, y);
    result.push({
      vx: (x * cs - y * sn) * speed,
      vy: (y * cs + x * sn) * speed,
      vz: (x * tilt + (rnd() - 0.5) * 0.05) * speed,
      drag: (0.45 + 0.31 * rnd()) / (r * Math.max(0.42, span)),
      life: 0.98 + 0.88 * rnd(),
      tail: 0.42 + 0.32 * rnd(),
      tone,
      width: 1.5 + 0.8 * rnd(),
      effect: rnd() < 0.22 ? "silk" : "bead",
    });
  }
  const n = Math.round(132 * scale);
  if (kind === "snowflake") {
    for (let branch = 0; branch < 6; branch++) {
      const a = (branch * tau) / 6;
      const arm = (t: number, fork: number, tone: Kick["tone"]) =>
        add(
          t * Math.cos(a) - fork * Math.sin(a),
          t * Math.sin(a) + fork * Math.cos(a),
          tone,
        );
      const count = Math.round(15 * scale);
      for (let i = 1; i <= count; i++) arm(i / count, 0, "primary");
      for (const side of [-1, 1])
        for (const base of [0.44, 0.7]) {
          for (let i = 1; i <= Math.ceil(count / 3); i++) {
            const v = (0.2 * i) / Math.ceil(count / 3);
            arm(base + v, side * v, "warm");
          }
        }
    }
  } else {
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const j = Math.floor(t * 10),
        f = t * 10 - j;
      const b = (j * tau) / 10,
        d = b + tau / 10;
      const u = (j % 2 ? 0.44 : 1) * (1 - f),
        v = (j % 2 ? 1 : 0.44) * f;
      add(
        u * Math.sin(b) + v * Math.sin(d),
        u * Math.cos(b) + v * Math.cos(d),
        f < 0.25 ? "warm" : "primary",
      );
    }
  }
  // Asymmetric shapes (and manufacturing scatter) still conserve impulse.
  for (const axis of ["vx", "vy", "vz"] as const) {
    const mean = result.reduce((sum, k) => sum + k[axis], 0) / result.length;
    for (const k of result) k[axis] -= mean;
  }
  return result;
}

export function shapeBurst(kind: Pattern, r: number, rnd: Random) {
  const kicks: Kick[] = [];
  const spin = rnd() * tau;
  const small = r < 165;
  const scale = small ? 0.62 : r > 300 ? 1.4 : 1;
  // Sample one hemisphere at equal area intervals and mirror every impulse.
  // Paired stars of equal mass add no net impulse in the shell's rest frame.
  function pair(
    a: number,
    z: number,
    speed: number,
    drag: number,
    life: number,
    tail: number,
    width: number,
    tone: Kick["tone"],
    effect: Kick["effect"],
  ) {
    const span = r * speed * Math.sqrt(Math.max(0, 1 - z * z));
    const x = Math.cos(a) * span,
      y = Math.sin(a) * span;
    for (const d of [1, -1])
      kicks.push({
        vx: d * x,
        vy: d * y,
        vz: d * r * speed * z,
        drag: drag / r,
        life: life * (0.87 + 0.13 * rnd()),
        tail,
        width: width * (small ? 0.83 : 1),
        tone,
        effect,
      });
  }
  if (kind === "rings") {
    // Two intersecting planes tilted in opposite directions.
    const tilt = 0.47 + 0.43 * rnd();
    for (let ring = 0; ring < 2; ring++) {
      const n = Math.round((ring ? 26 : 39) * scale);
      const plane = spin + ring * 1.45;
      for (let i = 0; i < n; i++) {
        const a = (Math.PI * (i + rnd() * 0.16)) / n;
        const x = Math.cos(a),
          y = Math.sin(a) * Math.cos(tilt);
        pair(
          plane + Math.atan2(y, x),
          Math.sin(a) * Math.sin(tilt),
          (ring ? 1.66 : 2.94) * (0.96 + 0.08 * rnd()),
          1.28,
          1.45 + 0.32 * rnd(),
          ring ? 0.46 : 0.65,
          2.4,
          ring ? "warm" : "primary",
          "strobe",
        );
      }
    }
  } else if (kind === "palm") {
    // Closely bunched stars leave ragged edges on each heavy frond.
    const arms = 4 + Math.floor(rnd() * 3);
    for (let i = 0; i < arms; i++) {
      const a = spin + (Math.PI * (i + 0.26 * rnd())) / arms,
        z = rnd() * 0.8 - 0.4;
      const speed = 2.05 + 0.64 * rnd();
      for (let j = 0; j < (small ? 3 : 6); j++) {
        pair(
          a + (rnd() - 0.5) * 0.09,
          z + 0.14 * rnd(),
          speed * (1 - 0.036 * j),
          0.92 + 0.095 * j,
          2.21 + 0.43 * rnd(),
          1.08 + 0.42 * rnd(),
          j ? 2.4 : 5.2,
          j % 3 ? "primary" : "warm",
          "glitter",
        );
      }
    }
  } else if (isFigure(kind)) {
    return figure(kind, r, rnd, spin, Math.max(0.74, scale));
  } else {
    const n = Math.floor(
      {
        willow: 41,
        peony: 86,
        crossette: 14,
        chrysanthemum: 65,
        brocade: 60,
        dahlia: 35,
      }[kind] * scale,
    );
    for (let i = 0; i < n; i++) {
      const z = (i + 0.5) / n;
      const a = spin + i * 2.39996323 + (rnd() - 0.5) * 0.11;
      if (kind === "brocade") {
        // Different masses give a tiered golden crown and a shorter inner pistil.
        const inner = i % 4 === 0;
        pair(
          a,
          z,
          inner ? 1.49 : 2.74 + 0.26 * rnd(),
          inner ? 1.61 : 0.96 + 0.26 * rnd(),
          inner ? 1.14 : 2.23 + 0.5 * rnd(),
          inner ? 0.47 : 1.52,
          inner ? 2.25 : 3.3,
          inner ? "primary" : "gold",
          inner ? "strobe" : "glitter",
        );
      } else if (kind === "dahlia") {
        // Chunkier, widely spaced stars and a short, clean burn.
        pair(
          a,
          z,
          2.94 + 0.36 * rnd(),
          1.32,
          1.25 + 0.46 * rnd(),
          0.52 + 0.21 * rnd(),
          4.4 + rnd(),
          i % 3 ? "primary" : "secondary",
          "silk",
        );
      } else if (kind === "willow") {
        pair(
          a,
          z,
          2.05 + 0.43 * rnd(),
          0.91 + 0.57 * rnd(),
          2.45 + 0.54 * rnd(),
          1.47 + 0.29 * rnd(),
          3.25 + 0.86 * rnd(),
          i % 5 ? "gold" : "primary",
          "glitter",
        );
      } else if (kind === "crossette") {
        pair(
          a,
          z,
          2.55 + 0.48 * rnd(),
          1.48,
          0.48 + 0.31 * rnd(),
          0.81,
          3.7,
          "primary",
          "split",
        );
      } else if (kind === "peony") {
        const core = i % 3 === 0;
        pair(
          a,
          z,
          (core ? 1.29 : 3.32) * (0.9 + 0.2 * rnd()),
          1.45,
          1.32 + 0.43 * rnd(),
          core ? 0.4 : 0.57,
          2.15,
          core ? "secondary" : "primary",
          "strobe",
        );
      } else {
        const core = i % 6 === 0;
        pair(
          a,
          z,
          core ? 1.24 : 2.64 + 0.56 * rnd(),
          1.23 + 0.39 * rnd(),
          1.55 + 0.61 * rnd(),
          0.93 + 0.29 * rnd(),
          2.65 + 0.58 * rnd(),
          core ? "warm" : "primary",
          i % 4 ? "silk" : "glitter",
        );
      }
    }
  }
  return kicks;
}

// The secondary cross has two orthogonal pairs in a tilted plane.
export function splitCross(r: number, rnd: Random) {
  const spin = tau * rnd(),
    tilt = 0.28 + 0.67 * rnd(),
    speed = r * (0.85 + 0.48 * rnd());
  return Array.from({ length: 4 }, (_, i) => {
    const a = spin + (i * Math.PI) / 2;
    return {
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed * Math.cos(tilt),
      vz: Math.sin(a) * speed * Math.sin(tilt),
    };
  });
}
