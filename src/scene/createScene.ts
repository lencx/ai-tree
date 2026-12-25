import type { Language, Milestone } from "../data";
import { dateAt, endTime } from "../timeline/scale";
import type { Item, Burst, Hit, Frame } from "./types";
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
  duration = 60;
// Two broad turns at the foot, then one turn every four months.
const highlights = [
  [0, 1, 4, 6, 10, 13, 19, 472],
  [20, 23, 24, 28, 31, 41, 42, 44],
  [46, 50, 51, 52, 60, 479, 481],
  [76, 78, 80, 82, 83],
  [88, 91, 97, 101, 107],
  [121, 123, 127, 131, 139],
  [143, 145, 150, 154, 163],
  [170, 178, 187, 192],
  [193, 201, 222, 224],
  [226, 228, 243, 255],
  [269, 279, 289],
  [311, 321, 337],
  [341, 354],
  [405],
];
const headliners = [
  19, 20, 50, 83, 107, 121, 143, 192, 193, 255, 269, 311, 341, 405,
];
function levelAt(day: string) {
  if (day < "2017") return 0;
  if (day < "2023") return 1;
  return Math.min(
    rows - 1,
    2 +
      (Number(day.slice(0, 4)) - 2023) * 3 +
      Math.floor((Number(day.slice(5, 7)) - 1) / 4),
  );
}
function frontier(t: number) {
  if (t < 3.15) return -0.235 + 0.235 * fade(0, 3.15, t);
  if (t < 9) return (t - 3.15) / 5.85 / rows;
  if (t < 15.6) return (1 + (t - 9) / 6.6) / rows;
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
  data: Milestone[],
  web: HTMLCanvasElement,
  ink: HTMLCanvasElement,
  record = false,
) {
  const g = ink.getContext("2d")!;
  const gpu = makeLights(web),
    hit: Hit[] = [],
    cache = new Map<string, number[][]>();
  let k = 1,
    w = 1000,
    h = 1250,
    lang: Language = "en";
  const randomGen = random(706);
  const cos = Math.cos(lean),
    sin = Math.sin(lean);
  const particles = Array.from({ length: 180 }, () => {
    const a = randomGen() * TAU,
      r = 0.48 + 0.52 * randomGen(),
      z = randomGen() * 2 - 1,
      rr = r * Math.sqrt(1 - z * z);
    return [rr * Math.cos(a), rr * Math.sin(a), z, randomGen()];
  });
  const levels = highlights.map((priority, j) => {
    const items: Item[] = [],
      links: Milestone[] = [];
    const events = data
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
    const t = finale + 0.52 * (rows - 1 - j);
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
        speed: 0.6 + randomGen() * 0.6,
        c: id % 6,
        r: 27 + randomGen() * 58,
        seed: randomGen() * TAU,
      });
    }
    const tx = (j % 2 ? 1 : -1) * (j < 10 ? 209 : 216);
    const ty = Math.min(409, 148 + (j % 3) * 95 + j * 19);
    bursts.push({
      id: hero,
      z: 0,
      x: radius((j + 0.5) / rows) * Math.sin(j * 1.7) * 0.6,
      y: bottom + (height * (j + 0.5)) / rows - radius((j + 0.5) / rows) * sin,
      t: t + 0.18,
      tx,
      ty,
      speed: 1.03,
      c: [0, 2, 1, 0, 5, 3][j % 6],
      r: 146,
      hero: true,
      seed: 0,
    });
  }
  bursts.push({
    id: 44,
    z: 0,
    x: 0,
    y: -451,
    t: 55.45,
    tx: 0,
    ty: 251,
    speed: 1.47,
    c: 0,
    r: 261,
    hero: true,
    seed: 1.57,
  });
  function resize(
    width = innerWidth,
    hh = innerHeight,
    dpr = Math.min(2, devicePixelRatio || 1),
  ) {
    w = ink.width = Math.floor(width * dpr);
    h = ink.height = Math.floor(hh * dpr);
    k = Math.min(w / 997, h / (record ? 1210 : 1400));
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
    e: Milestone,
  ) {
    if (alpha < 0.05) return;
    g.save();
    g.translate(x, -y);
    g.rotate(angle);
    g.globalAlpha = sat(alpha);
    g.font = "bold " + size + "px " + F;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const width = g.measureText(name).width;
    g.lineJoin = "round";
    g.lineWidth = 4;
    g.strokeStyle = "rgba(1,10,13,.87)";
    g.strokeText(name, 0, 0);
    g.fillStyle = color;
    g.shadowColor = color + "70";
    g.shadowBlur = 8 * k;
    g.fillText(name, 0, 0);
    g.restore();
    if (alpha > 0.47)
      hit.push({ x, y, width: width + 6, height: size * 1.45, e });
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
  function firework(
    x: number,
    y: number,
    r: number,
    age: number,
    ci: number,
    mul = 1,
  ) {
    if (age < 0 || age > 2.75) return;
    let a = (1 - fade(0.4, 2.62, age)) * mul * 1.35;
    const d = 1 - Math.exp(-2.2 * age);
    glow(x, y, 1.75 * r, palette[ci], 0.3 * a * (1 - d * 0.68));
    glow(x, y, 0.45 * r, "#fff4c8", 1.45 * a * (1 - fade(0, 0.28, age)));
    for (let n = 0; n < 108; n++) {
      const [vx, vy, vz, b] = particles[(n + ci * 11) % particles.length];
      const l = a * (0.64 + 0.76 * b) * (1 - fade(1.44 + b * 0.8, 2.68, age));
      for (let m = 0; m < 15; m++) {
        const t = age - m * 0.014 * (1 + age * 0.65);
        if (t < 0) break;
        const s = r * (1 - Math.exp(-2.2 * t));
        gpu.spark(
          x + vx * s,
          y + vy * s - 27 * t * t,
          vz * s,
          n % 6 ? sparkColors[ci] : warm,
          m === 0 ? 9 : 4.6,
          l * (m ? 0.83 : 1.66) * (1 - m / 16),
        );
      }
    }
  }
  function launch(b: Burst, t: number, stage: Array<() => void>) {
    const age = t - b.t;
    if (age < 0 || age > b.speed + 2.3) return;
    const name = data[b.id][lang].labels[b.z],
      big = !!b.hero;
    const f = sat(age / b.speed),
      dt = age - b.speed;
    const dx = b.tx - b.x,
      dy = b.ty - b.y;
    const px = (f: number) =>
      b.x + dx * f + Math.sin(f * Math.PI) * Math.cos(b.seed) * 40;
    const py = (f: number) => b.y + dy * f + 86 * f * (1 - f);
    const c = sparkColors[b.c],
      size = b.id === 44 ? 51 : big ? Math.min(34, 395 / name.length) : 10.8;
    if (dt < 0.32) {
      for (let u = 0; u < 18; u++) {
        let v = (age - 0.015 * u) / b.speed;
        if (v < 0 || v > 1) continue;
        gpu.spark(
          px(v),
          py(v),
          20,
          c,
          (big ? 9 : 5) * (1 - u / 24),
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
              data[b.id],
            ),
          );
      }
    }
    if (dt < 0) return;
    if (big) firework(b.tx, b.ty, 137, dt - 0.08, b.c, 0.8);
    const dots = glyph(name, big);
    const age2 = Math.max(0, dt - (big ? 0.11 : 0.015)),
      drag = 1 - Math.exp(-1.85 * age2);
    const alpha =
      (1 - fade(0.24, big ? 2.24 : 1.35, age2)) * (big ? 1.55 : 1.18);
    for (const [x, y, vx, vy, vz, l] of dots) {
      const s = b.r * drag;
      const xx = b.tx + ((x * size) / 44) * (1 + drag * 0.28) + vx * s;
      const yy = b.ty + (y * size) / 44 + vy * s - 47 * age2 * age2 + 9 * age2;
      gpu.spark(
        xx,
        yy,
        vz * s,
        l > 0.84 ? warm : c,
        (big ? 3.6 : 2.85) * (1.05 - 0.25 * age2),
        alpha * (0.55 + 0.45 * Math.sin(12 * dt + 17 * l) ** 2),
      );
    }
  }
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
  }: Frame) {
    lang = locale;
    hit.length = 0;
    const cn = lang === "zh",
      et = ambient ?? t;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.setTransform(k, 0, 0, k, w / 2, h / 2);
    const growth = frontier(t);
    const fall = t < finale ? -0.1 : (t - finale - 0.22) / (rows * 0.52);
    const finish = fade(56.5, 59.7, t);
    const time = ambient == null ? t : ambient + 36;
    const spots = gpu.setBands(levels, lang);
    const baseTurn =
      orbit ?? (ambient !== null ? et * 0.2 : (t - 35.7) * 0.245);
    const turn = rotation + baseTurn;
    const D = gpu.distance;
    const near = travel * fade(0.2, 4.1, t) * (1 - fade(30, 34, t));
    const position: [number, number, number] = [
      38 * near * Math.sin(t * 0.63),
      near * (bottom + height * Math.min(1, growth) - 25),
      D * (1 - 0.38 * near),
    ];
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
    if (ground > (-h / k) * 0.56) {
      const alpha = fade(-0.02, 0.08, growth) * (1 - fade(0.95, 1.05, fall));
      glow(0, ground, 462, "#e5984e", 0.37 * alpha, 29);
      glow(0, ground, 230, "#ffc47d", 0.49 * alpha, 7);
    }
    const cue = ambient == null || t < mature ? t : 31.6 + mod(et + 4.1, 15.8);
    if (t < 5.2) {
      const bloom = fade(0.7, 2.85, t) * (1 - fade(2.95, 5.2, t));
      const [centerX, centerY] = proj(0, bottom * fade(0, 2.9, t), 0);
      glow(centerX, centerY, 350, "#ffbf65", 0.52 * bloom);
      star(centerX, centerY, 18 + 36 * bloom, time, bloom);
    }
    for (const spot of spots) {
      const theta =
        spot.angle +
        turn +
        (spot.kind === 2 ? Math.PI : spot.kind === 1 ? 0.21 : 0);
      const c = Math.cos(theta),
        s = Math.sin(theta);
      if (
        c < 0.36 ||
        spot.ratio > 1 - fall ||
        (spot.ratio > growth && spot.event.id !== highlightId)
      )
        continue;
      const y0 = bottom + spot.ratio * height + (spot.kind === 1 ? 19 : 0);
      const [x, y, scale] = proj(
        spot.r * s,
        y0 * cos - spot.r * c * sin,
        spot.r * c * cos + y0 * sin,
      );
      if (spot.kind !== 1 || (growth > 0 && spot.event.id === highlightId))
        hit.push({
          x,
          y,
          width: scale * spot.r * spot.width * c,
          height: scale * spot.size * 1.43,
          e: spot.event,
        });
      if (growth > 0 && spot.event.id === highlightId)
        glow(x, y, 90, "#ffd57a", 0.24, 25);
    }
    for (const [st, x, y, r, c] of skyBursts)
      firework(x, y, r, cue - st, c, 0.94);
    if (t >= finale) {
      const stage: Array<() => void> = [];
      for (const b of bursts) launch(b, t, stage);
      for (const fun of stage) fun();
      firework(0, 248, 292, t - 57.11, 0, 1.13);
      firework(-235, 189, 185, t - 57.35, 1, 1.1);
      firework(235, 191, 190, t - 57.5, 3, 0.93);
    }
    gpu.render(
      {
        t: time,
        growth,
        turn,
        fall,
        sky: 1,
        finish,
        highlightId,
        voyage: record ? t * 0.24 : voyage,
        thrust: Math.max(
          1 - fade(0.7, 3.2, t),
          record ? fade(0.4, 1.6, t) * (1 - fade(30, 34, t)) * 0.3 : warp,
        ),
      },
      position,
    );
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
          cn ? "智能之树" : "A TREE OF INTELLIGENCE",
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
  function pick(clientX: number, clientY: number) {
    const x = ((clientX / innerWidth - 0.5) * w) / k,
      y = ((0.5 - clientY / innerHeight) * h) / k;
    return hit
      .filter(
        (o) =>
          Math.abs(o.x - x) < o.width * 0.5 &&
          Math.abs(o.y - y) < o.height * 0.52,
      )
      .sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0]?.e;
  }
  return {
    draw,
    pick,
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
