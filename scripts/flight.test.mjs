import { test } from "node:test";
import assert from "node:assert/strict";
import {
  apexTime,
  travel,
  drop,
  gravity,
  launchVelocity,
  sampleFlight,
  traceFlight,
} from "../src/scene/flight.ts";
import {
  figures,
  patterns,
  shapeBurst,
  shuffledPatterns,
  splitCross,
} from "../src/scene/patterns.ts";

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

const start = { x: 10, y: 20, z: -15, vx: 330, vy: 230, vz: -110 };
test("without drag, positions match a parabola even after seeking backwards", () => {
  const path = traceFlight(start, 0, 3);
  for (const t of [0, 0.25, 1.5, 2.5, 3, 1, 0.5]) {
    const p = sampleFlight(path, t, {});
    close(p.x, start.x + t * start.vx);
    close(p.y, start.y + t * start.vy - (gravity * t * t) / 2);
    close(p.z, start.z + t * start.vz);
    close(p.vy, start.vy - gravity * t);
  }
});

test("quadratic drag approaches terminal speed, and wind carries the embers", () => {
  const k = 0.007;
  const path = traceFlight(start, k, 9, 0);
  const far = sampleFlight(path, 9, {});
  close(far.vy, -Math.sqrt(gravity / k));
  assert(Math.abs(far.vx) < 0.005);
  const drift = sampleFlight(traceFlight({ ...start, vx: 0 }, k, 3, 20), 3, {});
  assert(drift.x > start.x && drift.vx > 0);
});

function seeded() {
  let n = 123;
  return () => ((n = Math.imul(n, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}
test("traditional shells dominate the sequence and capture is repeatable", () => {
  const bag = shuffledPatterns(seeded());
  assert.deepEqual(new Set(bag), new Set(patterns));
  assert.deepEqual(bag, shuffledPatterns(seeded()));
  assert.notDeepEqual(bag, patterns);
  assert(bag.slice(0, 4).every((p) => !figures.includes(p)));
  assert.equal(bag.filter((p) => figures.includes(p)).length, bag.length / 9);
  for (let i = 1; i < bag.length; i++) assert.notEqual(bag[i], bag[i - 1]);
});
test("all shapes scatter in depth with balanced impulses and finite trajectories", () => {
  for (const mode of patterns)
    for (const r of [95, 207, 391]) {
      const kicks = shapeBurst(mode, r, seeded());
      for (const axis of ["vx", "vy", "vz"]) {
        close(
          kicks.reduce((total, k) => total + k[axis], 0),
          0,
        );
        assert(kicks.some((k) => k[axis] > 0));
      }
      for (const k of kicks) {
        const p = sampleFlight(
          traceFlight(
            { ...start, vx: k.vx, vy: k.vy, vz: k.vz },
            k.drag,
            k.life,
          ),
          k.life,
          {},
        );
        assert(k.life > 0 && k.tail > 0 && k.life + k.tail < 4.8);
        assert(Object.values(p).every(Number.isFinite));
      }
    }
});
test("a crossette inherits velocity and splits into four balanced rays", () => {
  const parent = sampleFlight(traceFlight(start, 0.005, 1), 0.649, {});
  const cross = splitCross(224, seeded());
  assert.equal(cross.length, 4);
  const children = cross.map((k) => {
    const path = traceFlight(
      {
        ...parent,
        vx: k.vx + parent.vx,
        vy: k.vy + parent.vy,
        vz: k.vz + parent.vz,
      },
      0.01,
      1,
    );
    return sampleFlight(path, 0, {});
  });
  for (const c of children)
    for (const axis of ["x", "y", "z"]) close(c[axis], parent[axis]);
  for (const axis of ["vx", "vy", "vz"])
    close(children.reduce((acc, k) => acc + k[axis], 0) / 4, parent[axis]);
  close(
    cross[0].vx * cross[1].vx +
      cross[0].vy * cross[1].vy +
      cross[0].vz * cross[1].vz,
    0,
  );
});
