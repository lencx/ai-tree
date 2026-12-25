// World units and seconds. Integrate dv/dt = -k v - g ŷ exactly, so
// pausing, scrubbing and movie capture all use the same trajectory.
export const gravity = 295;
export function travel(t: number, k: number) {
  return -Math.expm1(-k * t) / k;
}
export function drop(t: number, k: number) {
  return (gravity * (t - travel(t, k))) / k;
}
export function apexTime(height: number, k = 1.25) {
  // Solve h = g (exp(kT)-1-kT)/k² for the time to zero vertical velocity.
  let lo = 0,
    hi = 4;
  for (let i = 0; i < 28; i++) {
    const t = (lo + hi) * 0.5;
    if ((gravity * (Math.expm1(k * t) - k * t)) / (k * k) < height) lo = t;
    else hi = t;
  }
  return (lo + hi) * 0.5;
}
export function launchVelocity(dx: number, dy: number, fuse: number, k = 1.25) {
  const length = travel(fuse, k);
  const vx = dx / length,
    vy = (dy + drop(fuse, k)) / length;
  return {
    vx,
    vy,
    exitX: vx * Math.exp(-k * fuse),
    exitY: vy * Math.exp(-k * fuse) - gravity * length,
  };
}

// After ignition each fragment follows gravity and quadratic drag relative
// to the local wind. Use a fixed-step midpoint integrator, independent of RAF.
export type Body = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
};
const hz = 72;
export function traceFlight(
  initial: Body,
  drag: number,
  seconds: number,
  wind = 14,
) {
  const frames = Math.ceil(seconds * hz) + 1;
  const buffer = new Float32Array(frames * 6);
  let { x, y, z, vx, vy, vz } = initial;
  const dt = 1 / hz;
  for (let i = 0; i < frames; i++) {
    const offset = 6 * i;
    buffer[offset] = x;
    buffer[offset + 1] = y;
    buffer[offset + 2] = z;
    buffer[offset + 3] = vx;
    buffer[offset + 4] = vy;
    buffer[offset + 5] = vz;
    const air = wind * (1 + 0.35 * Math.sin(0.004 * y));
    const k = drag * Math.sqrt((vx - air) ** 2 + vy * vy + vz * vz);
    const ux = vx - 0.5 * dt * k * (vx - air);
    const uy = vy - 0.5 * dt * (k * vy + gravity);
    const uz = vz - 0.5 * dt * k * vz;
    const midAir = wind * (1 + 0.35 * Math.sin(0.004 * (y + 0.5 * dt * uy)));
    const rate = drag * Math.sqrt((ux - midAir) ** 2 + uy * uy + uz * uz);
    x += dt * ux;
    y += dt * uy;
    z += dt * uz;
    vx -= dt * rate * (ux - midAir);
    vy -= dt * (rate * uy + gravity);
    vz -= dt * rate * uz;
  }
  return buffer;
}
export function sampleFlight(buffer: Float32Array, t: number, out: Body) {
  const frame = Math.max(0, Math.min(t * hz, buffer.length / 6 - 1));
  const base = Math.min(Math.floor(frame), buffer.length / 6 - 2);
  const u = frame - base,
    i = base * 6;
  out.x = buffer[i] + (buffer[i + 6] - buffer[i]) * u;
  out.y = buffer[i + 1] + (buffer[i + 7] - buffer[i + 1]) * u;
  out.z = buffer[i + 2] + (buffer[i + 8] - buffer[i + 2]) * u;
  out.vx = buffer[i + 3] + (buffer[i + 9] - buffer[i + 3]) * u;
  out.vy = buffer[i + 4] + (buffer[i + 10] - buffer[i + 4]) * u;
  out.vz = buffer[i + 5] + (buffer[i + 11] - buffer[i + 5]) * u;
  return out;
}
