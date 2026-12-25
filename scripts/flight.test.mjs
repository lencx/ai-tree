import { test } from "node:test";
import assert from "node:assert/strict";
import {
  apexTime,
  travel,
  drop,
  gravity,
  launchVelocity,
} from "../src/scene/flight.ts";

const close = (n, e) =>
  assert(Math.abs(n - e) < 0.0001, n + " differs from " + e);
test("rockets reach their intended height at zero vertical speed", () => {
  for (const height of [84, 220, 655, 970]) {
    const k = 1.25,
      t = apexTime(height, k);
    const v = launchVelocity(-218, height, t, k);
    close(v.vx * travel(t, k), -218);
    close(v.vy * travel(t, k) - drop(t, k), height);
    close(v.exitY, 0);
    assert(v.exitX < 0);
  }
});
test("free flight is independent of the step length", () => {
  for (const k of [0.85, 1.25, 2.6]) {
    const t = 0.67,
      s = 1.32;
    const v = 481;
    const p = v * travel(t, k) - drop(t, k);
    const v1 = v * Math.exp(-t * k) - gravity * travel(t, k);
    close(
      p + v1 * travel(s, k) - drop(s, k),
      v * travel(t + s, k) - drop(t + s, k),
    );
  }
});
