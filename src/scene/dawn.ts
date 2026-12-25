import {
  cold,
  bottom,
  height,
  fade,
  gold,
  random,
  sat,
  TAU,
  warm,
  type makeLights,
} from "./lights";

type Light = { x: number; y: number; start: number; seed: number };
const indigo = [0.28, 0.53, 1];
const palette = [indigo, cold, cold, warm, gold];

// Points drift inward, then follow a lifted arc to the growing tip.
// Tap positions live in screen space so the camera can travel through them.
export function createDawn(gpu: ReturnType<typeof makeLights>) {
  const lights: Light[] = [];
  let serial = 0;
  return {
    clear() {
      lights.length = 0;
    },
    gather(x: number, y: number, now: number) {
      if (lights.length === 5) lights.shift();
      lights.push({ x, y, start: now, seed: ++serial });
    },
    draw(
      now: number,
      growth: number,
      camera: [number, number, number],
      width: number,
      viewHeight: number,
    ) {
      const unit = camera[2] / gpu.distance;
      const targetX = -camera[0] / unit;
      const targetY = (bottom + height * sat(growth) - camera[1]) / unit;
      for (const light of lights) {
        const age = now - light.start;
        if (age < 0 || age > 2.65) continue;
        const rng = random(light.seed * 6211);
        const x = light.x * width,
          y = light.y * viewHeight;
        const carry = Math.min(
          164,
          Math.hypot(x - targetX, y - targetY) * 0.35 + 36,
        );
        const worldX = (px: number) => camera[0] + px * unit;
        const worldY = (py: number) => camera[1] + py * unit;
        const pulse = fade(0, 0.49, age) * (1 - fade(0.51, 0.97, age));
        gpu.spark(
          worldX(x),
          worldY(y),
          0,
          warm,
          24 + 56 * pulse,
          0.4 + 1.7 * pulse,
          true,
        );
        for (let i = 0; i < 146; i++) {
          const theta = rng() * TAU,
            radius = 36 + rng() * 168;
          const delay = rng() * 0.33,
            speed = 0.73 + 0.38 * rng(),
            spread = rng() * 2 - 1;
          const t = age - delay;
          if (t <= 0) continue;
          const color = palette[i % palette.length];
          const duration = 1.42 * speed;
          const opacity =
            fade(0, 0.17, t) *
            (1 - fade(0.58 + duration * 0.55, 0.58 + duration, t));
          if (opacity < 0.005) continue;
          function point(s: number) {
            const a = fade(0, 0.62, s);
            const u = fade(0.43, 0.58 + duration, s);
            const arc = Math.sin(u * Math.PI);
            const phase = theta + a * 1.85 + u * 7;
            const r = radius * (1 - a) + arc * (7 + 12 * spread);
            return [
              worldX(
                x + (targetX - x) * u + Math.cos(phase) * r + arc * spread * 36,
              ),
              worldY(
                y +
                  (targetY - y) * u +
                  Math.sin(phase) * r +
                  arc * (carry + spread * 33),
              ),
            ];
          }
          const [px, py] = point(t);
          const [bx, by] = point(t - 0.041);
          gpu.segment(bx, by, 0, px, py, 0, color, 1.35, 0, opacity * 0.78);
          gpu.spark(
            px,
            py,
            0,
            color,
            2.8 + 4 * (i % 9 === 0 ? 1 : 0.3),
            opacity * 1.42,
            i % 29 === 0,
          );
        }
      }
    },
  };
}
