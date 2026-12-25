import { fade, random, TAU, warm, gold } from "./lights";
import { gravity, travel } from "./flight";

type Spark = (
  x: number,
  y: number,
  z: number,
  color: number[],
  size: number,
  alpha: number,
) => void;
type Glow = (
  x: number,
  y: number,
  r: number,
  c: string,
  a: number,
  ry?: number,
) => void;
export function createShells(
  spark: Spark,
  glow: Glow,
  colors: number[][],
  palette: string[],
) {
  const rng = random(8791);
  // Opposing pairs give the fragments a zero net kick in the shell's rest frame.
  const pairs = Array.from({ length: 140 }, (_, i) => {
    const z = ((i + 0.5) / 140) * 2 - 1;
    const phi = i * 2.39996323 + (rng() - 0.5) * 0.12;
    const span = Math.sqrt(1 - z * z);
    return {
      x: Math.cos(phi) * span,
      y: Math.sin(phi) * span,
      z,
      k: 0.94 + rng() * 1.6,
      energy: 0.76 + 0.36 * rng(),
      life: 1.12 + rng() * 1.58,
      phase: rng() * TAU,
      split: 0.34 + 0.47 * rng(),
    };
  });
  return function shell(
    x: number,
    y: number,
    r: number,
    age: number,
    ci: number,
    mul = 1,
    vx = 0,
    vy = 0,
  ) {
    if (age < 0 || age > 2.88) return;
    const large = r >= 165;
    const count = large ? (r > 300 ? 140 : 94) : 56;
    const spin = ci * 1.72 + x * 0.041 + y * 0.014,
      cs = Math.cos(spin),
      sn = Math.sin(spin);
    const flash = 1 - fade(0.018, 0.17, age);
    const base = colors[ci];
    glow(
      x,
      y,
      r * 1.65,
      palette[ci],
      mul * (0.28 * Math.exp(-age * 2.4) + flash * 0.29),
    );
    if (flash > 0) {
      glow(x, y, r * (0.27 + age * 1.55), "#fff2bd", flash * 1.8);
      glow(x, y, r * 1.6, "#ffdfad", flash * 0.86, 7);
    }
    for (let i = 0; i < count; i++) {
      const p = pairs[(i * 47 + ci * 23) % pairs.length];
      const splits = large && i % 8 === 0;
      const willow = large && i % 4 === 1;
      const k = willow ? 0.82 + 0.26 * p.energy : p.k;
      const life = willow ? 2.78 : p.life;
      const tail = willow ? 0.39 : large ? 0.24 : 0.16;
      const alive = 1 - fade(life * 0.55, life, age);
      if (alive <= 0 && !splits) continue;
      const impulse = r * (willow ? 1.98 : 2.54) * p.energy;
      const dx = (p.x * cs - p.y * sn) * impulse,
        dy = (p.x * sn + p.y * cs) * impulse,
        dz = p.z * impulse;
      const color = willow ? gold : i % 5 ? base : warm;
      const points = willow ? 28 : large ? 18 : 11;
      const bright =
        mul *
        (large ? 1.45 : 1.15) *
        alive *
        (0.86 + 0.14 * Math.cos(29 * age + p.phase));
      for (let j = 0; j < points; j++) {
        const u = j / points,
          sec = age - u * tail;
        if (sec < 0 || !alive) break;
        if (splits && sec > p.split) continue;
        const dt = travel(sec, k);
        const cx = x + vx * dt,
          cy = y + vy * dt - (gravity * (sec - dt)) / k;
        const size =
          (large ? 1 : 0.78) *
          (j === 0 ? 13 : j < 3 ? 8 : 5.2) *
          (1 - u * 0.57);
        const power = bright * (1 - u) ** 1.65 * (j === 0 ? 2.4 : 1.23);
        for (const sign of [-1, 1]) {
          spark(
            cx + sign * dx * dt,
            cy + sign * dy * dt,
            sign * dz * dt,
            j === 0 && i % 4 === 0 ? warm : color,
            size,
            power,
          );
        }
      }
      const elapsed = age - p.split;
      if (!splits || elapsed < 0 || elapsed > 1.3) continue;
      // Split at the parent's actual 3D position, inheriting its velocity.
      const s = travel(p.split, k),
        remain = Math.exp(-k * p.split);
      const secondary = colors[(ci + 2 + (i % 3)) % 6];
      for (const sign of [-1, 1]) {
        const ax = vx + sign * dx,
          ay = vy + sign * dy,
          az = sign * dz;
        const ox = x + ax * s,
          oy = y + ay * s - (gravity * (p.split - s)) / k,
          oz = az * s;
        const ux = ax * remain,
          uy = ay * remain - gravity * s,
          uz = az * remain;
        for (let b = 0; b < 8; b++) {
          const child = pairs[(i + b * 17) % pairs.length];
          const drag = child.k + 1.4;
          for (let j = 0; j < 4; j++) {
            const sec = elapsed - 0.016 * j;
            if (sec < 0) break;
            const f = travel(sec, drag);
            const kick = r * child.energy * 0.95 * f;
            const light =
              mul *
              (1 - fade(0.26, 1.26, elapsed)) *
              (1 - j * 0.24) *
              (1.1 + 0.5 * Math.cos(36 * elapsed + child.phase));
            for (const d of [-1, 1])
              spark(
                ox + ux * f + d * child.x * kick,
                oy + uy * f - (gravity * (sec - f)) / drag + d * child.y * kick,
                oz + uz * f + d * child.z * kick,
                b % 3 ? secondary : warm,
                j ? 4.6 : 8,
                light,
              );
          }
        }
      }
    }
  };
}
