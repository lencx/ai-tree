import { eventsById, timeline, type Language, type Milestone } from "../data";
import { createScene, duration, finale, mature } from "./createScene";
import {
  makeScale,
  posAt,
  timeAt,
  dateAt,
  endTime,
  map,
} from "../timeline/scale";

export type Hud = {
  marker: Milestone;
  playing: boolean;
  ended: boolean;
  fireworks: boolean;
  failed: boolean;
};
declare global {
  interface Window {
    frame?: (
      t: number,
      locale?: Language,
      quality?: number,
      format?: string,
    ) => string;
  }
}
const atDate = (e: Milestone) => map(Date.parse(e.date), 1, 0);
const bound = (p: number) => Math.max(0, Math.min(posAt(endTime), p));
const highlights = timeline.filter((e) => e.key);
function markerAt(t: number, keysOnly = false) {
  const day = dateAt(t);
  return (
    (keysOnly ? highlights : timeline).findLast((e) => e.date <= day) ??
    timeline[0]
  );
}

// Movie capture uses the same geometry and clock without DOM controls or a live RAF.
export function capture(web: HTMLCanvasElement, ink: HTMLCanvasElement) {
  const scene = createScene(eventsById, web, ink, true);
  scene.resize(innerWidth, innerHeight, 1);
  const out = document.createElement("canvas"),
    c = out.getContext("2d", { alpha: false })!;
  out.width = innerWidth;
  out.height = innerHeight;
  window.frame = (t, lang = "en", quality = 0.94, format = "jpeg") => {
    const marker = markerAt(Math.floor(t * 1.25) / 1.25, true);
    scene.draw({ t, lang, highlightId: marker.id, travel: 0.66 });
    c.drawImage(web, 0, 0);
    c.drawImage(ink, 0, 0);
    return out.toDataURL("image/" + format, quality).split(",")[1];
  };
  return () => {
    delete window.frame;
    scene.dispose();
  };
}

export function attach(
  web: HTMLCanvasElement,
  canvas: HTMLCanvasElement,
  rail: HTMLCanvasElement,
  initial: Language,
  hud: (state: Hud) => void,
  select: (e: Milestone) => void,
) {
  let scene: ReturnType<typeof createScene> | undefined;
  try {
    scene = createScene(eventsById, web, canvas);
  } catch (error) {
    console.error(error);
  }
  const scale = makeScale(rail, timeline);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let lang = initial,
    playing = !reduce,
    ambient: number | null = reduce ? 0 : null,
    rotation = 0,
    t = reduce ? mature + 1 : 0,
    focus: Milestone | null = null;
  let axis = reduce ? endTime : 0,
    goal = posAt(axis),
    orb = 0,
    speed = 0,
    warp = 0,
    voyage = 0,
    roam = 0,
    intro = !reduce,
    blocked = false;
  let last: Hud | undefined,
    raf = 0;
  type Drag = {
    x: number;
    y: number;
    last: number;
    r: number;
    time: number;
    at: number;
    kind?: "orbit" | "date";
  };
  let drag: Drag | null = null,
    scan: { x: number; prev: number; base: number; time: number } | null = null,
    inertia = 0;
  const events = new AbortController(),
    options = { signal: events.signal };
  function draw() {
    const marker = focus ?? markerAt(axis);
    const ended = t >= duration,
      fireworks = t >= finale;
    if (
      !last ||
      marker !== last.marker ||
      playing !== last.playing ||
      ended !== last.ended ||
      fireworks !== last.fireworks
    ) {
      last = { marker, playing, ended, fireworks, failed: !scene };
      hud(last);
    }
    scale.render(axis, lang);
    scene?.draw({
      t,
      lang,
      ambient,
      rotation,
      highlightId: marker.id,
      orbit: orb,
      warp,
      voyage,
      travel: roam,
    });
  }
  function resize() {
    scale.resize();
    scene?.resize();
    draw();
  }
  function jump(e: Milestone) {
    intro = false;
    focus = e;
    playing = false;
    ambient = null;
    speed = inertia = rotation = 0;
    axis = atDate(e);
    goal = posAt(axis);
    t = Math.max(7.8, axis);
    orb = scene?.angle(e, lang) ?? 0;
    roam = 0.62;
    warp = 0;
    draw();
  }
  function seek(time: number, run = true) {
    focus = null;
    ambient = null;
    intro = false;
    playing = run;
    speed = inertia = 0;
    t = time;
    axis = Math.min(time, endTime);
    goal = posAt(axis);
    draw();
  }
  function journey() {
    if (ambient !== null || t >= duration) {
      seek(0);
      return;
    }
    focus = null;
    playing = !playing;
    inertia = 0;
    goal = posAt(axis);
    draw();
  }
  function explore(x: number) {
    focus = null;
    intro = false;
    playing = false;
    ambient = null;
    goal = bound(x);
    t = axis;
    if (reduce) {
      axis = timeAt(goal);
      t = axis;
      draw();
    }
  }
  function present() {
    intro = false;
    focus = null;
    ambient = 0;
    playing = false;
    axis = endTime;
    goal = posAt(axis);
    t = mature + 1;
    speed = warp = inertia = 0;
    draw();
  }
  function reveal(item: Milestone) {
    playing = false;
    speed = inertia = 0;
    goal = posAt(axis);
    draw();
    select(item);
  }
  window.addEventListener(
    "wheel",
    (e) => {
      if (blocked || e.ctrlKey) return;
      e.preventDefault();
      const delta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (delta) {
        inertia = 0;
        explore(goal + delta * (e.deltaMode === 1 ? 20 : 1.35));
      }
    },
    { ...options, passive: false },
  );
  rail.addEventListener(
    "pointerdown",
    (e) => {
      inertia = 0;
      scan = {
        x: e.clientX,
        prev: e.clientX,
        base: posAt(axis),
        time: e.timeStamp,
      };
      rail.setPointerCapture(e.pointerId);
      explore(scan.base);
    },
    options,
  );
  rail.addEventListener(
    "pointermove",
    (e) => {
      if (!scan) return;
      const elapsed = Math.max(8, e.timeStamp - scan.time);
      inertia = (scale.convert(scan.prev - e.clientX) * 1000) / elapsed;
      scan.prev = e.clientX;
      scan.time = e.timeStamp;
      explore(scan.base + scale.convert(scan.x - e.clientX));
    },
    options,
  );
  rail.addEventListener(
    "pointerup",
    (e) => {
      if (!scan) return;
      if (Math.abs(e.clientX - scan.x) < 5) {
        inertia = 0;
        explore(posAt(scale.click(e.clientX)));
      } else if (e.timeStamp - scan.time > 85 || reduce) inertia = 0;
      scan = null;
    },
    options,
  );
  rail.addEventListener(
    "pointercancel",
    () => {
      scan = null;
      inertia = 0;
    },
    options,
  );
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      drag = {
        x: e.clientX,
        y: e.clientY,
        last: e.clientX,
        r: rotation,
        time: e.timeStamp,
        at: posAt(axis),
      };
      canvas.setPointerCapture(e.pointerId);
      speed = 0;
    },
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!drag) {
        canvas.style.cursor = scene?.pick(e.clientX, e.clientY)
          ? "pointer"
          : "grab";
        return;
      }
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!drag.kind && Math.hypot(dx, dy) > 4)
        drag.kind = Math.abs(dx) > Math.abs(dy) ? "orbit" : "date";
      if (drag.kind === "date") {
        inertia = 0;
        explore(drag.at - dy * 3.4);
      }
      if (drag.kind === "orbit") {
        const gain = 5.3 / Math.min(innerWidth, innerHeight * 0.79);
        rotation = drag.r + dx * gain;
        speed = Math.max(
          -5,
          Math.min(
            5,
            (gain * (e.clientX - drag.last) * 1000) /
              Math.max(10, e.timeStamp - drag.time),
          ),
        );
        drag.last = e.clientX;
        drag.time = e.timeStamp;
        draw();
      }
    },
    options,
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (!drag) return;
      const tap = !drag.kind;
      if (e.timeStamp - drag.time > 90 || reduce) speed = 0;
      drag = null;
      if (!tap) return;
      const item = scene?.pick(e.clientX, e.clientY);
      if (item) reveal(item);
      else journey();
    },
    options,
  );
  canvas.addEventListener(
    "pointercancel",
    () => {
      drag = null;
      speed = 0;
    },
    options,
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (blocked || e.altKey || e.metaKey || e.ctrlKey) return;
      if (
        e.code === "Space" &&
        !(e.target as HTMLElement).closest("button, input, select, a")
      ) {
        e.preventDefault();
        journey();
      }
      if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        const forward = e.key === "ArrowRight" || e.key === "ArrowUp";
        const current = focus ?? markerAt(timeAt(goal));
        const target = timeline[timeline.indexOf(current) + (forward ? 1 : -1)];
        if (target) {
          inertia = 0;
          explore(posAt(atDate(target)));
          focus = target;
          draw();
        }
      }
      if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        inertia = 0;
        explore(e.key === "Home" ? 0 : posAt(endTime));
      }
    },
    options,
  );
  let prev = performance.now();
  function loop(now: number) {
    const dt = Math.min(0.085, (now - prev) / 1000);
    prev = now;
    if (!document.hidden && !blocked) {
      const before = t,
        past = posAt(axis);
      if (ambient !== null && !drag && !scan) {
        if (!reduce) ambient += dt;
      } else if (playing) {
        const rate = intro
          ? t < 3.15
            ? 1.65
            : t < 15.6
              ? 3.9
              : 2.4
          : t < 3.15
            ? 1.12
            : t < 15.6
              ? 1.6
              : t < mature
                ? 0.74
                : 1;
        t = Math.min(duration, t + dt * rate);
        if (intro && t >= mature) {
          intro = playing = false;
          ambient = 0;
          t = mature + 1;
        }
        axis = Math.min(endTime, t);
        goal = posAt(axis);
        if (t >= duration) playing = false;
      } else if (Math.abs(goal - past) > 0.001 || Math.abs(inertia) > 0.01) {
        if (!scan && Math.abs(inertia) > 0.01) {
          goal = bound(goal + Math.max(-2300, Math.min(2300, inertia)) * dt);
          inertia *= Math.exp(-dt * 7);
        }
        axis = timeAt(
          past + (goal - past) * (1 - Math.exp(-(scan ? 37 : 11) * dt)),
        );
        if (Math.abs(goal - posAt(axis)) < 0.015) axis = timeAt(goal);
        t = axis;
      }
      const shift = posAt(axis) - past;
      if (!drag) {
        rotation += speed * dt;
        speed *= Math.exp(-3.8 * dt);
        if (!reduce && t < finale && (ambient !== null || playing))
          orb += dt * (t < mature ? 0.12 : 0.22);
        orb += shift * (intro ? 0.0015 : ambient === null ? 0.0033 : 0.0015);
      }
      const travel = ambient === null && t < mature;
      const gain = reduce
        ? 0
        : Math.min(
            1,
            Math.abs(shift) / Math.max(1, dt * 490) +
              (playing && t < mature ? 0.2 : 0),
          );
      warp += (gain - warp) * (1 - Math.exp(-dt * 6));
      voyage += shift * 0.0014 + (playing ? dt * 0.14 : 0);
      const desired = travel ? (intro ? 0.36 : 0.66) : 0;
      roam += (desired - roam) * (reduce ? 1 : 1 - Math.exp(-dt * 4.5));
      if (
        playing ||
        (!reduce &&
          t < duration &&
          (ambient !== null || Math.abs(roam - desired) > 0.0001)) ||
        before !== t ||
        Math.abs(shift) > 0.0001 ||
        Math.abs(speed) > 0.002 ||
        warp > 0.001
      )
        draw();
    }
    raf = requestAnimationFrame(loop);
  }
  window.addEventListener("resize", resize, options);
  resize();
  raf = requestAnimationFrame(loop);
  return {
    journey,
    jump,
    present,
    origin: () => seek(0),
    fire: () => {
      roam = 0;
      seek(finale - 0.3);
    },
    setLanguage(value: Language) {
      lang = value;
      draw();
    },
    block(value: boolean) {
      blocked = value;
    },
    dispose() {
      cancelAnimationFrame(raf);
      events.abort();
      scene?.dispose();
    },
  };
}
