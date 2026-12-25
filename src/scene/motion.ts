// Pointer samples stay in viewport fractions, including on high DPI screens.
// Date navigation and secondary motion deliberately use independent clocks.
interface Trace {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  impact: boolean;
}
export interface Motion {
  traces: Trace[];
  seconds: number;
  x: number;
  y: number;
  strength: number;
  twist: number;
  waveX: number;
  waveY: number;
  waveAge: number;
}
export function createMotion(reduce: boolean) {
  const state: Motion = {
    seconds: 0,
    traces: [],
    x: 0,
    y: 0,
    strength: 0,
    twist: 0,
    waveX: 0,
    waveY: 0,
    waveAge: 10,
  };
  let targetX = 0,
    targetY = 0,
    energy = 0,
    spin = 0,
    visible = false;
  const sample = (e: PointerEvent) => {
    if (reduce) return;
    targetX = e.clientX / innerWidth - 0.5;
    targetY = 0.5 - e.clientY / innerHeight;
    if (!visible) {
      state.x = targetX;
      state.y = targetY;
    }
    visible = true;
    energy = Math.min(
      1.4,
      0.32 + Math.hypot(targetX - state.x, targetY - state.y) * 8,
    );
    const impact = e.type === "pointerdown";
    const previous = state.traces.at(-1);
    if (
      impact ||
      !previous ||
      Math.hypot(previous.x - targetX, previous.y - targetY) > 0.008
    ) {
      if (state.traces.length > 36) state.traces.shift();
      state.traces.push({
        x: targetX,
        y: targetY,
        vx: targetX - state.x,
        vy: targetY - state.y,
        impact,
        age: 0,
      });
    }
    if (impact) {
      state.waveX = targetX;
      state.waveY = targetY;
      state.waveAge = 0;
      energy = 1.45;
    }
  };
  function release() {
    visible = false;
    energy = 0;
  }
  function step(dt: number, velocity: number, live: boolean) {
    if (reduce) return false;
    if (live) state.seconds += dt;
    state.waveAge += dt;
    for (const trail of state.traces) trail.age += dt;
    while (state.traces.length && state.traces[0].age > 0.85)
      state.traces.shift();
    const follow = 1 - Math.exp(-23 * dt);
    state.x += (targetX - state.x) * follow;
    state.y += (targetY - state.y) * follow;
    energy *= Math.exp(-4.9 * dt);
    const target = visible ? 0.25 + energy : 0;
    state.strength += (target - state.strength) * (1 - Math.exp(-11 * dt));
    // Integrate a damped torsional spring in small steps on slower GPUs.
    const n = Math.ceil(dt * 120);
    for (let i = 0; i < n; i++) {
      const tick = dt / n;
      spin +=
        tick * (125 * (Math.tanh(velocity * 0.34) - state.twist) - 13 * spin);
      state.twist += spin * tick;
    }
    return (
      state.waveAge < 1.35 ||
      state.strength > 0.002 ||
      Math.abs(state.twist) > 0.001
    );
  }
  return { state, sample, release, step };
}
