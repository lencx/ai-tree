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
