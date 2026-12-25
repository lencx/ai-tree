import type { Language, Milestone } from "../data";
import {
  apexTime,
  launchVelocity,
  travel as flight,
  drop,
  gravity,
} from "./flight";
import { burnTime, createShells } from "./shells";
import { dateAt, endTime } from "../timeline/scale";
import { createDawn } from "./dawn";
import { drawGlobeLights, drawGlobe, drawSnow, floatOffset } from "./globe";
import type { Item, Burst, Frame } from "./types";
import {
  makeLights,
  random,
  TAU,
  fade,
  sat,
  radius,
  rows,
  height,
  bottom,
  lean,
  gold,
  warm,
  cold,
  jade,
  pink,
} from "./lights";
export const mature = 34,
  finale = 48,
  duration = 62.4;
const regroup = 58.7;
const dissolve = (t: number) => (t - finale - 0.22) / 7.28;
export function dateInShow(t: number) {
  if (t < finale) return Math.min(endTime, t);
  if (t >= regroup) return endTime * fade(regroup, duration, t);
  const remaining = 1 - sat(dissolve(t));
  if (remaining <= 0) return 0;
  if (remaining >= 1) return endTime;
  // Find the date at the moving edge of the tree as the lights lift off.
  let lo = 0,
    hi = endTime;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (frontier(mid) < remaining) lo = mid;
    else hi = mid;
  }
  return lo;
}
// Three broad turns at the foot, then one turn every four months.
const highlights = [
  [506, 507, 0, 508, 510, 1, 4, 6, 517],
  [10, 13, 17, 19, 472, 519, 520],
  [20, 23, 24, 28, 31, 41, 42, 44],
  [46, 50, 51, 52, 60, 479, 481],
  [76, 78, 80, 82, 83],
  [88, 91, 97, 101, 107],
  [121, 123, 127, 131, 139],
  [143, 145, 150, 154, 163],
  [170, 178, 187, 192],
  [193, 201, 222, 223, 224],
  [228, 243, 255],
  [269, 279, 535, 289],
  [311, 321, 337],
  [341, 354],
  [405],
];
const headliners = [
  508, 19, 20, 50, 83, 107, 121, 143, 192, 193, 255, 269, 311, 341, 405,
];
function levelAt(day: string) {
  if (day < "2012") return 0;
  if (day < "2017") return 1;
  if (day < "2023") return 2;
  return Math.min(
    rows - 1,
    3 +
      (Number(day.slice(0, 4)) - 2023) * 3 +
      Math.floor((Number(day.slice(5, 7)) - 1) / 4),
  );
}
function frontier(t: number) {
  if (t < 3.15) return -0.235 + 0.235 * fade(0, 3.15, t);
  if (t < 6.1) return (t - 3.15) / 2.95 / rows;
  if (t < 9) return (1 + (t - 6.1) / 2.9) / rows;
  if (t < 15.6) return (2 + (t - 9) / 6.6) / rows;
  if (t >= endTime) return 1.065;
  const date = dateAt(t);
  const fraction =
    ((Number(date.slice(5, 7)) - 1 + (Number(date.slice(8, 10)) - 1) / 31) %
      4) /
    4;
  return (levelAt(date) + fraction) / rows + 0.065 * fade(32, endTime, t);
}
const palette = [
  "#ffdfa0",
  "#55f7c4",
  "#fff9ed",
  "#ff7381",
  "#ffda72",
  "#8fedf2",
];
const sparkColors = [gold, jade, warm, pink, gold, cold];
const mod = (a: number, b: number) => ((a % b) + b) % b;
const F = 'Arial, "PingFang SC", "Microsoft YaHei", sans-serif';
const skyBursts: [number, number, number, number, number][] = [
  [31.6, -300, 280, 128, 1],
  [33.1, 273, 351, 132, 0],
  [35.25, -231, 404, 132, 0],
  [35.49, 248, 344, 123, 1],
  [36.8, 370, 136, 117, 2],
  [39, -329, 265, 121, 0],
  [41.2, 247, 417, 95, 1],
  [43, -256, 357, 138, 5],
  [45, 394, 145, 112, 3],
  [47, -326, 290, 120, 1],
];
export function createScene(
  data: Record<number, Milestone>,
  web: HTMLCanvasElement,
  ink: HTMLCanvasElement,
  record = false,
) {
  const g = ink.getContext("2d")!;
  const gpu = makeLights(web),
    dawn = createDawn(gpu),
    cache = new Map<string, number[][]>();
  let k = 1,
    globeUnit = 1,
    globeCenter = -36,
    w = 1000,
    h = 1250,
    lang: Language = "en";
  const randomGen = random(706);
  const cos = Math.cos(lean),
    sin = Math.sin(lean);
  const records = Object.values(data);
  const levels = highlights.map((priority, j) => {
    const items: Item[] = [],
      links: Milestone[] = [];
    const events = records
      .filter((e) => levelAt(e.date) === j)
      .sort((a, b) => a.date.localeCompare(b.date));
    for (const event of events) {
      if (
        ["Concepts", "Frameworks & agents", "Tools & protocols"].includes(
          event.en.type,
        ) &&
        !priority.includes(event.id)
      )
        links.push(event);
      else event.en.labels.forEach((_, part) => items.push({ event, part }));
    }
    return { priority, items, links };
  });
  const bursts: Burst[] = [];
  for (let j = 0; j < rows; j++) {
    const t = finale + (7.28 / rows) * (rows - 1 - j);
    const ids = levels[j].items
      .map((x) => [x.event.id, x.part])
      .concat(levels[j].links.map((e) => [e.id, 0]));
    const hero = headliners[j];
    for (const [id, z] of ids) {
      if ((headliners.includes(id) || id === 44) && z === 0) continue;
      const phi = (randomGen() - 0.5) * 2.8,
        rad = radius((j + 0.5) / rows);
      const x = Math.sin(phi) * rad,
        y = bottom + (height * (j + 0.5)) / rows - Math.cos(phi) * rad * sin;
      bursts.push({
        id,
        z,
        x,
        y,
        t: t + randomGen() * 0.68,
        tx: (randomGen() - 0.5) * 850,
        ty: Math.min(566, y + 103 + randomGen() * (405 - y) * 0.84),
        fuse: 0.6 + randomGen() * 0.6,
        c: id % 6,
        r: 27 + randomGen() * 58,
      });
    }
    const tx = (j % 2 ? 1 : -1) * (j < 10 ? 209 : 216);
    const sourceY =
      bottom + (height * (j + 0.5)) / rows - radius((j + 0.5) / rows) * sin;
    const ty = Math.max(
      sourceY + 84,
      Math.min(348, 112 + (j % 3) * 88 + j * 17),
    );
    bursts.push({
      id: hero,
      z: 0,
      x: radius((j + 0.5) / rows) * Math.sin(j * 1.7) * 0.6,
      y: sourceY,
      t: t + 0.18,
      tx,
      ty,
      fuse: apexTime(ty - sourceY),
      c: [0, 2, 1, 0, 5, 3][j % 6],
      r: 146,
      hero: true,
    });
  }
  bursts.push({
    id: 44,
    z: 0,
    x: 0,
    y: -451,
    t: 57.04 - apexTime(655),
    tx: 0,
    ty: 204,
    fuse: apexTime(655),
    c: 0,
    r: 365,
    hero: true,
  });
  function resize(
    width = innerWidth,
    hh = innerHeight,
    dpr = Math.min(2, devicePixelRatio || 1),
  ) {
    w = ink.width = Math.floor(width * dpr);
    h = ink.height = Math.floor(hh * dpr);
    k = Math.min(w / 997, h / (record ? 1210 : 1400));
    // Leave the light pool clear of the temporary view selector. On tall
    // phones the globe is width-limited and stays vertically centered.
    const controls = Math.min(68, hh * 0.19) * dpr;
    globeUnit = Math.min(w / 893, (h - controls) / 944) / k;
    globeCenter = Math.min(-36, (h / 2 - controls) / (globeUnit * k) - 486);
    gpu.resize(w, h, k);
  }
  function text(
    str: string,
    x: number,
    y: number,
    size: number,
    color: string,
    alpha = 1,
    weight = 600,
    style = F,
    tilt = 0,
    glow = 0,
    tracking = 0,
  ) {
    if (alpha < 0.01) return;
    g.save();
    g.translate(x, -y);
    g.rotate(tilt);
    g.globalAlpha = sat(alpha);
    g.font = weight + " " + size + "px " + style;
    g.fillStyle = color;
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (tracking) g.letterSpacing = tracking + "px";
    if (glow) {
      g.shadowBlur = glow * k;
      g.shadowColor = color;
    }
    g.fillText(str, 0, 0);
    g.restore();
  }
  function glow(x: number, y: number, r: number, c: string, a: number, ry = r) {
    if (a < 0.002) return;
    g.save();
    g.translate(x, -y);
    g.scale(r, ry);
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = sat(a);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    f.addColorStop(0, c);
    f.addColorStop(0.26, c + "68");
    f.addColorStop(1, c + "00");
    g.fillStyle = f;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  function star(x: number, y: number, size: number, t: number, a: number) {
    glow(x, y, size * 2.6, "#ffae40", 0.36 * a);
    glow(x, y, size * 2.2, "#ffdc89", 0.7 * a, 3.8);
    g.save();
    g.translate(x, -y);
    g.globalAlpha = sat(a);
    g.rotate(0.08 * Math.sin(0.75 * t));
    g.shadowColor = "#ffb741";
    g.shadowBlur = 14 * k;
    for (let j = 0; j < 16; j++) {
      const ray = (i: number): [number, number] => {
        let theta = (i * Math.PI) / 8;
        let r = size * (i % 2 ? 0.22 : i % 4 ? 0.52 : i % 8 ? 0.86 : 1.12);
        return [r * Math.sin(theta), -r * Math.cos(theta)];
      };
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(...ray(j));
      g.lineTo(...ray(j + 1));
      g.closePath();
      g.fillStyle = ["#fffde3", "#ffe29c", "#fffff0", "#e7a54a"][j % 4];
      g.fill();
    }
    g.restore();
    glow(x, y, size * 0.76, "#fff8d5", a);
  }
  function labelSpot(
    name: string,
    x: number,
    y: number,
    size: number,
    angle: number,
    color: string,
    alpha: number,
  ) {
    if (alpha < 0.05) return;
    g.save();
    g.translate(x, -y);
    g.rotate(angle);
    g.globalAlpha = sat(alpha);
    g.font = "bold " + size + "px " + F;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = 4;
    g.strokeStyle = "rgba(1,10,13,.87)";
    g.strokeText(name, 0, 0);
    g.fillStyle = color;
    g.shadowColor = color + "70";
    g.shadowBlur = 8 * k;
    g.fillText(name, 0, 0);
    g.restore();
  }
  function glyph(str: string, big: boolean) {
    const key = str + big;
    if (cache.has(key)) return cache.get(key)!;
    const sheet = document.createElement("canvas");
    sheet.width = 670;
    sheet.height = 64;
    const c = sheet.getContext("2d", { willReadFrequently: true })!;
    c.font = "bold 44px " + F;
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.fillStyle = "#fff";
    c.fillText(str, 335, 32);
    const pixels = c.getImageData(0, 0, 670, 64).data;
    const dots = [],
      rng = random(str.charCodeAt(0) + str.length * 111);
    const jump = big ? 2 : 4;
    for (let y = 4; y < 61; y += jump)
      for (let x = 0; x < 670; x += jump) {
        if (pixels[(x + y * 670) * 4 + 3] < 76) continue;
        if (!big && rng() > 0.21) continue;
        let p = rng() * TAU,
          z = rng() * 2 - 1,
          r = (0.16 + 0.92 * rng()) * Math.sqrt(1 - z * z);
        dots.push([
          x - 335,
          32 - y,
          Math.sin(p) * r,
          Math.cos(p) * r,
          z,
          rng(),
        ]);
      }
    cache.set(key, dots);
    return dots;
  }
  const { shell, shuffle } = createShells(
    gpu.spark,
    gpu.segment,
    glow,
    sparkColors,
    palette,
    record,
  );
  function exhaust(
    x: number,
    y: number,
    vx: number,
    vy: number,
    k: number,
    age: number,
    fuse: number,
    color: number[],
    big: boolean,
  ) {
    const tail = big ? 1.16 : 0.42;
    const start = Math.max(0, age - tail),
      end = Math.min(age, fuse);
    if (end <= start) return;
    const steps = Math.ceil((end - start) * (big ? 26 : 15));
    let ax = 0,
      ay = 0,
      power = 0;
    for (let j = 0; j <= steps; j++) {
      const sec = end - ((end - start) * j) / steps;
      const d = flight(sec, k);
      const bx = x + vx * d,
        by = y + vy * d - drop(sec, k);
      const heat = Math.max(0, 1 - (age - sec) / tail);
      const alpha = (big ? 1.43 : 0.38) * heat ** 1.7;
      if (j)
        gpu.segment(
          ax,
          ay,
          0,
          bx,
          by,
          0,
          color,
          (big ? 4.8 : 1.8) * (0.6 + 0.4 * heat),
          power,
          alpha,
        );
      ax = bx;
      ay = by;
      power = alpha;
    }
  }
  function launch(
    b: Burst,
    t: number,
    stage: Array<() => void>,
    firework: typeof shell,
  ) {
    const age = t - b.t;
    if (age < 0 || age > b.fuse + (b.hero ? burnTime : 1.4)) return;
    const name = data[b.id][lang].labels[b.z],
      big = !!b.hero;
    const f = sat(age / b.fuse),
      dt = age - b.fuse;
    const { vx, vy, exitX, exitY } = launchVelocity(
      b.tx - b.x,
      b.ty - b.y,
      b.fuse,
    );
    const px = (u: number) => b.x + vx * flight(u * b.fuse, 1.25);
    const py = (u: number) =>
      b.y + vy * flight(u * b.fuse, 1.25) - drop(u * b.fuse, 1.25);
    const c = sparkColors[b.c],
      size = b.id === 44 ? 51 : big ? Math.min(34, 395 / name.length) : 10.8;
    exhaust(b.x, b.y, vx, vy, 1.25, age, b.fuse, big ? warm : c, big);
    if (big && dt < 0) {
      const nearApex = fade(0.56, 0.94, f);
      glow(px(f), py(f), 54 + nearApex * 35, "#ffe9a1", 0.1 + 0.25 * nearApex);
      for (let i = 0; i < 68; i++) {
        const sec = i * 0.0048,
          u = (age - sec) / b.fuse;
        if (u < 0) break;
        gpu.spark(
          px(u) + Math.sin(i * 5.3 + b.id) * sec * 22,
          py(u) - sec * sec * 90,
          0,
          i % 3 ? warm : c,
          8 - i * 0.075,
          2.1 * (1 - i / 68),
        );
      }
    }
    if (dt < 0.32) {
      for (let u = 0; u < 18; u++) {
        let v = (age - 0.015 * u) / b.fuse;
        if (v < 0 || v > 1) continue;
        gpu.spark(
          px(v),
          py(v),
          20,
          c,
          (big ? 17 : 6) * (1 - u / 24),
          0.95 * (1 - u / 18),
        );
      }
      if (dt < 0.06) {
        const x = px(f),
          y = py(f);
        glow(x, y, big ? 44 : 13, palette[b.c], big ? 0.4 : 0.16);
        if (!big)
          text(
            name,
            x,
            y,
            size,
            palette[b.c],
            0.54 * fade(0, 0.17, f) * (1 - fade(-0.09, 0.06, dt)),
          );
        else
          stage.push(() =>
            labelSpot(
              name,
              x,
              y,
              size,
              0,
              palette[b.c],
              fade(0.0, 0.27, f) * (1 - fade(0, 0.08, dt)),
            ),
          );
      }
    }
    if (dt < 0) return;
    if (big)
      firework(
        b.tx,
        b.ty,
        b.id === 44 ? 391 : 196 + 24 * Math.sin(b.id),
        dt,
        b.c,
        b.id === 44 ? 1.32 : 1,
        exitX,
        exitY,
        b.id === 44
          ? 72
          : Math.round(((b.t - finale - 0.18) * rows) / 7.28) + 18,
        b.id === 44 ? "chrysanthemum" : undefined,
      );
    const dots = glyph(name, big);
    const alpha = (1 - fade(0.21, big ? 2.18 : 1.38, dt)) * (big ? 1.73 : 1.13);
    if (alpha < 0.01) return;
    for (const [x, y, nx, ny, nz, l] of dots) {
      const k = 1.36 + l * 1.67;
      const dtDrag = flight(dt, k);
      const ox = (x * size) / 44,
        oy = (y * size) / 44;
      const speed = b.r * (2.1 + 0.95 * l);
      const xx = b.tx + ox + (exitX + nx * speed + ox * 0.42) * dtDrag;
      const yy =
        b.ty +
        oy +
        (exitY + ny * speed + oy * 0.42) * dtDrag -
        (gravity * (dt - dtDrag)) / k;
      gpu.spark(
        xx,
        yy,
        nz * speed * dtDrag,
        l > 0.84 ? warm : c,
        (big ? 4.3 : 3.15) * (1.06 - 0.25 * dt),
        alpha * (0.55 + 0.45 * Math.sin(12 * dt + 17 * l) ** 2),
      );
    }
  }
  // Keep pointer-launched shells independent of the automatic finale.
  const extras: { x: number; y: number; start: number; index: number }[] = [];
  let serial = 0,
    currentUnit = 1,
    currentY = 0;
  function lightSky(
    t: number,
    clientX: number,
    clientY: number,
    sound?: Frame["sound"],
  ) {
    if (extras.length >= 6) extras.shift();
    const x = (((clientX / innerWidth - 0.5) * w) / k) * currentUnit;
    const y =
      (((0.5 - clientY / innerHeight) * h) / k) * currentUnit + currentY;
    sound?.launch(x, apexTime(Math.max(135, y + 510), 2.6));
    extras.push({
      x,
      y,
      start: t,
      index: serial++,
    });
  }
  let previous = 0,
    previousCue = 0,
    previousEffect = 0;
  function draw({
    t,
    lang: locale,
    rotation = 0,
    ambient = null,
    warp = 0,
    voyage = 0,
    highlightId = -1,
    orbit = null,
    travel = 0,
    motion,
    sound,
    treeOnly,
    effectTime,
    variant = 0,
  }: Frame) {
    lang = locale;
    const cn = lang === "zh",
      et = ambient ?? t;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.setTransform(k, 0, 0, k, w / 2, h / 2);
    const returning = !record && t >= regroup;
    const growth = frontier(returning ? dateInShow(t) : t);
    const fall = t < finale || returning ? -0.1 : dissolve(t);
    const finish = record ? fade(57.5, 59.97, t) : 0;
    const time = ambient == null ? t : ambient + 36;
    const spots = gpu.setBands(levels, lang);
    const baseTurn =
      orbit ?? (ambient !== null ? et * 0.2 : (t - 35.7) * 0.245);
    const turn = rotation + baseTurn;
    const D = gpu.distance;
    const near = travel * fade(0.2, 4.1, t) * (1 - fade(30, 34, t));
    const floating = treeOnly === "floating";
    const globe = treeOnly === "globe" || floating;
    const lift = floating ? floatOffset(et) : 0;
    const unit = globeUnit;
    const center = globeCenter + lift;
    const position: [number, number, number] = [
      38 * near * Math.sin(t * 0.63),
      globe
        ? -64 + (center + 36) / 0.64
        : treeOnly
          ? 19
          : near * (bottom + height * Math.min(1, growth) - 25),
      globe
        ? D / (0.64 * unit)
        : treeOnly
          ? D / Math.min(1.2, w / k / 986)
          : D * (1 - 0.38 * near),
    ];
    currentUnit = position[2] / D;
    currentY = position[1];
    const proj = (x: number, y: number, z: number) => {
      const s = D / (position[2] - z);
      return [(x - position[0]) * s, (y - position[1]) * s, s];
    };
    const shine = fade(0.91, 1.04, growth) * (1 - fade(-0.025, 0.06, fall));
    if (shine > 0) {
      const [topX, topY, mag] = proj(0, 472, 0);
      star(topX, topY, (52 + 3 * Math.sin(time * 3)) * mag, time, shine);
    }
    const [, ground] = proj(0, -482, 0);
    if (!treeOnly && ground > (-h / k) * 0.56) {
      const alpha = fade(-0.02, 0.08, growth) * (1 - fade(0.95, 1.05, fall));
      glow(0, ground, 462, "#e5984e", 0.37 * alpha, 29);
      glow(0, ground, 230, "#ffc47d", 0.49 * alpha, 7);
    }
    const cue = ambient == null || t < mature ? t : 31.6 + mod(et + 4.1, 15.8);
    // Use the same clocks as the visible shells. Don't replay skipped
    // explosions when jumping to another point in the timeline.
    const elapsed = t - previous;
    const step = t < finale ? cue - previousCue : elapsed;
    previous = t;
    previousCue = cue;
    const firework: typeof shell = (...args) => {
      const [x, , radius, age] = args;
      if (sound && step < 0.5 && age >= 0 && age < step) sound.burst(x, radius);
      shell(...args);
    };
    if (t < 5.2 || returning) {
      const clock = returning ? dateInShow(t) : t;
      const bloom = fade(0.7, 2.85, clock) * (1 - fade(2.95, 5.2, clock));
      const [centerX, centerY] = proj(0, bottom * fade(0, 2.9, clock), 0);
      glow(centerX, centerY, 350, "#ffbf65", 0.52 * bloom);
      star(centerX, centerY, 18 + 36 * bloom, time, bloom);
    }
    for (const spot of spots) {
      if (spot.event.id !== highlightId || growth <= 0) continue;
      const theta =
        spot.angle +
        turn +
        (spot.kind === 2 ? Math.PI : spot.kind === 1 ? 0.21 : 0);
      const c = Math.cos(theta),
        s = Math.sin(theta);
      if (c < 0.36 || spot.ratio > 1 - fall) continue;
      const y0 = bottom + spot.ratio * height + (spot.kind === 1 ? 19 : 0);
      const [x, y] = proj(
        spot.r * s,
        y0 * cos - spot.r * c * sin,
        spot.r * c * cos + y0 * sin,
      );
      glow(x, y, 90, "#ffd57a", 0.24, 25);
    }
    if (!treeOnly && motion && t < finale) {
      // Short-lived sparks peel away from a stroke. Reproject the contact
      // point onto the active camera plane, including while zooming.
      const unit = position[2] / D;
      for (const trace of motion.traces) {
        const age = trace.age;
        const sx = (trace.x * w) / k,
          sy = (trace.y * h) / k;
        const fadeOut = 1 - fade(0.02, trace.impact ? 0.83 : 0.52, age);
        if (!fadeOut) continue;
        if (trace.impact)
          glow(sx, sy, 84 + age * 124, "#ffc376", 0.37 * fadeOut);
        const spread = flight(age, 3.3);
        const count = trace.impact ? 92 : 15;
        for (let i = 0; i < count; i++) {
          const a = i * 2.39996 + trace.x * 21;
          const radial =
            (trace.impact ? 440 : 172) *
            (0.28 + (0.72 * ((i * 73) % 127)) / 127);
          const dx = (radial * Math.cos(a) - trace.vx * 500) * spread;
          const dy =
            (radial * Math.sin(a) - trace.vy * 500) * spread - drop(age, 3.3);
          gpu.spark(
            position[0] + (sx + dx) * unit,
            position[1] + (sy + dy) * unit,
            0,
            i % 4 ? gold : jade,
            2.5 + (4.4 * (i % 5)) / 4,
            fadeOut * (0.64 + 0.78 * Math.sin(age * 16 + i) ** 2),
          );
        }
      }
    }
    if (!treeOnly && growth >= 1)
      for (const [i, [st, x, y, r, c]] of skyBursts.entries())
        firework(x, y, r, cue - st, c, 0.92, 0, 0, i);
    if (t >= finale) {
      const stage: Array<() => void> = [];
      for (const b of bursts) {
        if (sound && b.hero && t >= b.t && t - b.t < elapsed)
          sound.launch(b.x, b.fuse);
        launch(b, t, stage, firework);
      }
      for (const fun of stage) fun();
      // Stagger the side shells around the last launch, leaving the core readable.
      const span = Math.min(1.7, w / k / 1100);
      for (const side of [-1, 1]) {
        const slot = side === 1 ? 43 : 42;
        const lag = side === 1 ? 0.14 : 0;
        firework(
          side * 323 * span,
          174,
          236,
          t - 48.14 - lag,
          side === 1 ? 1 : 0,
          0.96,
          0,
          0,
          slot + 0,
        );
        firework(
          side * 315 * span,
          32,
          247,
          t - 52.54 - lag,
          side === 1 ? 5 : 3,
          0.89,
          0,
          0,
          slot + 2,
        );
        firework(
          side * 269 * span,
          92,
          231,
          t - 55.04 - lag,
          side === 1 ? 1 : 0,
          0.95,
          0,
          0,
          slot + 4,
        );
        firework(
          side * 314 * span,
          303,
          245,
          t - 57.24 - lag,
          side === 1 ? 3 : 1,
          1.15,
          0,
          0,
          slot + 6,
        );
        firework(
          side * 212 * span,
          -70,
          221,
          t - 57.62 - lag,
          side === 1 ? 5 : 3,
          1.08,
          0,
          0,
          slot + 8,
        );
      }
    }
    if (effectTime !== undefined) {
      const delta = effectTime - previousEffect;
      previousEffect = effectTime;
      dawn.draw(effectTime, growth, position, w / k, h / k);
      for (const b of extras) {
        const age = effectTime - b.start;
        if (age < 0 || age > burnTime + 2) continue;
        const startY = Math.min(-510, b.y - 135);
        const fuse = apexTime(b.y - startY, 2.6);
        const v = launchVelocity(b.x * 0.28, b.y - startY, fuse, 2.6);
        exhaust(b.x * 0.72, startY, v.vx, v.vy, 2.6, age, fuse, warm, true);
        for (let i = 0; i < 44; i++) {
          const sec = age - i * 0.005;
          if (sec < 0 || sec > fuse) continue;
          const d = flight(sec, 2.6);
          gpu.spark(
            b.x * 0.72 + v.vx * d,
            startY + v.vy * d - drop(sec, 2.6),
            0,
            warm,
            13 - i * 0.21,
            2.4 * (1 - i / 44),
          );
        }
        const size = 207 + (b.index % 4) * 23;
        if (age >= fuse && age - fuse < delta) sound?.burst(b.x, size);
        shell(
          b.x,
          b.y,
          size,
          age - fuse,
          b.index % 6,
          1.18,
          v.exitX,
          v.exitY,
          90 + b.index,
        );
      }
    }
    gpu.render(
      {
        t: time,
        growth,
        turn,
        fall,
        sky: treeOnly ? 0 : 1,
        variant,
        finish,
        highlightId,
        flow: motion?.seconds ?? t,
        twist: motion?.twist ?? 0,
        pointerX: ((motion?.x ?? 0) * w) / k,
        pointerY: ((motion?.y ?? 0) * h) / k,
        strength: motion?.strength ?? 0,
        rippleX: ((motion?.waveX ?? 0) * w) / k,
        rippleY: ((motion?.waveY ?? 0) * h) / k,
        rippleAge: motion?.waveAge ?? 10,
        voyage: record ? t * 0.24 : voyage,
        thrust: Math.max(
          1 - fade(0.7, 3.2, t),
          record ? fade(0.4, 1.6, t) * (1 - fade(30, 34, t)) * 0.3 : warp,
        ),
      },
      position,
      treeOnly !== "particles",
    );
    if (globe) {
      const cy = center * unit;
      drawSnow(g, 0, cy, unit, et, rotation);
      drawGlobe(g, 0, cy, unit, floating);
      drawGlobeLights(g, 0, globeCenter * unit, unit, et, floating, rotation);
    }
    if (record && t > 59.05) {
      g.save();
      g.resetTransform();
      g.globalAlpha = fade(59.05, 60, t);
      g.fillStyle = "#000";
      g.fillRect(0, 0, w, h);
      g.restore();
    }
    if (record && t < finale) {
      const a = 1 - fade(finale - 0.7, finale, t);
      if (t < 34) {
        const stamp = data[highlightId] ?? data[0];
        const name = stamp[lang].labels[0];
        const shade = g.createLinearGradient(0, 415, 0, 585);
        shade.addColorStop(0, "rgba(1,6,14,0)");
        shade.addColorStop(0.39, "rgba(1,6,14,.88)");
        shade.addColorStop(0.83, "rgba(1,6,14,.96)");
        shade.addColorStop(1, "rgba(1,6,14,0)");
        g.fillStyle = shade;
        g.fillRect(-w / k / 2, 415, w / k, 170);
        text(stamp.date, 0, -479, 21, "#fdd394", a, 500, F, 0, 8, 3);
        text(
          name,
          0,
          -529,
          Math.min(42, 1050 / name.length),
          "#fff8e2",
          a,
          600,
          F,
          0,
          8,
        );
      } else
        text(
          cn ? "智慧树" : "AI Tree",
          0,
          -547,
          17,
          "#e2c897",
          a * 0.88,
          500,
          F,
          0,
          0,
          4,
        );
    }
  }
  return {
    draw,
    gather: dawn.gather,
    clearEffects() {
      extras.length = 0;
      dawn.clear();
    },
    lightSky,
    clearSky: () => {
      dawn.clear();
      extras.length = 0;
      shuffle();
    },
    resize,
    dispose: gpu.dispose,
    angle: (e: Milestone, l: Language) => {
      const b = gpu.setBands(levels, l).find((o) => o.event.id === e.id);
      return b
        ? -b.angle - (b.kind === 2 ? Math.PI : b.kind === 1 ? 0.21 : 0)
        : 0;
    },
  };
}
