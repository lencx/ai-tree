import type { Language, Milestone } from "../data";
// Calendar landmarks give early discoveries room while preserving months after ChatGPT.
export const epochs: [number, string][] = [
  [0, "1928-07-01"],
  [1.1, "1937-01-01"],
  [2.1, "1943-01-01"],
  [3.15, "1948-07-01"],
  [4.15, "1966-01-01"],
  [5.35, "1997-05-11"],
  [6.1, "2012-01-01"],
  [7.62, "2016-03-15"],
  [9.56, "2017-06-12"],
  [11.1, "2020-05-28"],
  [12.6, "2022-11-30"],
  [15.6, "2023-01-01"],
  [19.76, "2024-01-01"],
  [23.53, "2025-01-01"],
  [28.55, "2026-01-01"],
  [33.85, "2026-12-23"],
];
export const endTime = epochs.at(-1)![0];
const arr = epochs.map(([t, s], i) => [
  t,
  Date.parse(s),
  i <= 10 ? i * 192 : 10 * 192 + 160 + (i - 11) * 690,
]);
const sat = (x: number) => Math.min(1, Math.max(0, x));
export function map(v: number, a: number, b: number) {
  let i = arr.findIndex((r) => r[a] >= v);
  if (i === 0) return arr[0][b];
  if (i < 0) return arr.at(-1)![b];
  const r = arr[i],
    l = arr[i - 1];
  return l[b] + sat((v - l[a]) / (r[a] - l[a])) * (r[b] - l[b]);
}
export const posAt = (t: number) => map(t, 0, 2),
  timeAt = (x: number) => map(x, 2, 0),
  dateAt = (t: number) =>
    new Date(Math.round(map(t, 0, 1))).toISOString().slice(0, 10);
export function makeScale(host: HTMLCanvasElement, data: Milestone[]) {
  const ctx = host.getContext("2d")!;
  let w = 0,
    h = 0,
    px = 1,
    ratio = 1,
    labels: { x: number; value: number }[] = [],
    last = -1;
  const ticks: { x: number; lvl: number; label: string }[] = [];
  function add(x: number, lvl: number, label = "") {
    ticks.push({ x, lvl, label });
  }
  for (let i = 0; i < 10; i++) {
    const a = arr[i],
      b = arr[i + 1];
    add(a[2], 3, epochs[i][1].slice(0, 4));
    for (let j = 1; j < 10; j++)
      add(a[2] + ((b[2] - a[2]) * j) / 10, j === 5 ? 1 : 0);
  }
  add(arr[10][2], 3, "2022");
  for (let j = 1; j < 6; j++) add(arr[10][2] + (160 * j) / 6, 0);
  for (let year = 2023; year <= 2026; year++)
    for (let m = 0; m < 12; m++) {
      const day = Date.UTC(year, m, 1),
        x = map(day, 1, 2);
      add(
        x,
        m === 0 ? 3 : m % 3 === 0 ? 2 : 1,
        m === 0
          ? String(year)
          : m % 3 === 0
            ? ["", "APR", "JUL", "OCT"][m / 3]
            : "",
      );
      for (const d of [8, 15, 22]) {
        const u = map(Date.UTC(year, m, d), 1, 2);
        if (u < arr.at(-1)![2]) add(u, 0);
      }
    }
  add(arr.at(-1)![2], 3, "DEC 23");
  const records = data.map((e) => ({ e, x: map(Date.parse(e.date), 1, 2) }));
  function resize() {
    px = Math.min(2, devicePixelRatio || 1);
    w = host.clientWidth;
    h = host.clientHeight;
    ratio = w < 520 ? 0.76 : 1;
    host.width = w * px;
    host.height = h * px;
    last = -1;
  }
  function render(t: number, lang: Language) {
    const p = posAt(t);
    if (p === last && lang === host.lang) return;
    last = p;
    host.lang = lang;
    ctx.setTransform(px, 0, 0, (px * h) / 60, 0, 0);
    ctx.clearRect(0, 0, w, 60);
    const mid = w / 2;
    labels = [];
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    for (const u of [0, 0.16, 0.5, 0.84, 1])
      grad.addColorStop(u, u === 0 || u === 1 ? "#ffe1a100" : "#ffe1a155");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 32, w, 1);
    const zh = lang === "zh";
    ctx.textAlign = "center";
    for (const a of ticks) {
      const x = mid + (a.x - p) * ratio;
      if (x < 0 || x > w) continue;
      const alpha = sat(Math.min(x, w - x) / Math.min(110, w * 0.21));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ["#869ea7a0", "#cddcd9a0", "#f1dcacb0", "#ffe3a7"][a.lvl];
      ctx.fillRect(
        Math.round(x),
        32 - [5, 10, 14, 21][a.lvl],
        a.lvl === 3 ? 1.55 : 1,
        [5, 10, 14, 21][a.lvl],
      );
      if (a.label) {
        const label = zh
          ? (
              {
                APR: "4月",
                JUL: "7月",
                OCT: "10月",
                "DEC 23": "12.23",
              } as Record<string, string>
            )[a.label] || a.label
          : a.label;
        ctx.font = a.lvl === 3 ? "600 14px Arial" : "11px Arial";
        ctx.fillStyle = a.lvl === 3 ? "#fff3d6" : "#adbbc6";
        ctx.fillText(label, x, 54);
        labels.push({ x, value: a.x });
      }
    }
    for (const { x: v, e } of records) {
      const x = mid + (v - p) * ratio;
      if (x < 0 || x > w) continue;
      ctx.globalAlpha = sat(Math.min(x, w - x) / 95) * (e.key ? 0.98 : 0.4);
      ctx.fillStyle = e.key ? "#ffd38d" : "#64d8c7";
      ctx.beginPath();
      ctx.arc(x, 36, e.key ? 1.85 : 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.fillStyle = "#ffe4a9";
    ctx.shadowBlur = 10;
    ctx.shadowColor = "#ffb24d";
    ctx.fillRect(mid - 1, 2, 2, 35);
    ctx.translate(mid, 6);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3.6, -3.6, 7.2, 7.2);
    ctx.restore();
    host.setAttribute("aria-valuetext", dateAt(t));
    host.setAttribute("aria-valuenow", String(Math.round(p)));
  }
  function click(clientX: number) {
    const x = clientX - host.getBoundingClientRect().left;
    const selected = labels.find((a) => Math.abs(a.x - x) < 19);
    if (selected) return timeAt(selected.value);
    const u = last + (x - w / 2) / ratio;
    const { x: y } = records.reduce((a, b) =>
      Math.abs(a.x - u) < Math.abs(b.x - u) ? a : b,
    );
    return timeAt(Math.abs(y - u) < 8 ? y : u);
  }
  return { render, resize, click, convert: (d: number) => d / ratio };
}
