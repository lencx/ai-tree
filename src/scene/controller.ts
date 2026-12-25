import { createMotion } from "./motion";
import { nextVariant } from "./palette";
import { createSound, type TreeSound } from "./sound";
import { eventsById, timeline, type Language, type Milestone } from "../data";
import {
  createScene,
  dateInShow,
  duration,
  finale,
  mature,
} from "./createScene";
import {
  makeScale,
  posAt,
  timeAt,
  dateAt,
  endTime,
  map,
} from "../timeline/scale";

export const views = [
  "full",
  "compact",
  "cinema",
  "tree",
  "particles",
  "globe",
  "floating",
] as const;
export type View = (typeof views)[number];
export type GlobeMode = "globe" | "floating";
export function isGlobe(view: View): view is GlobeMode {
  return view === "globe" || view === "floating";
}
function isTree(view: View) {
  return view === "tree" || view === "particles" || isGlobe(view);
}
export type Hud = {
  marker: Milestone;
  playing: boolean;
  ended: boolean;
  fireworks: boolean;
  failed: boolean;
  view: View;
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
    scene.draw({
      t,
      lang,
      highlightId: marker.id,
      travel: 0.66,
      variant: 1.31,
    });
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
  initialView: View = "full",
) {
  let scene: ReturnType<typeof createScene> | undefined;
  try {
    scene = createScene(eventsById, web, canvas);
  } catch (error) {
    console.error(error);
  }
  const scale = makeScale(rail, timeline);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const motion = createMotion(reduce);
  let variant = nextVariant();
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
  let queuedFire = false,
    completed = false;
  let effectTime = 0,
    effectsUntil = 0,
    exitTimer = 0,
    still = false;
  let view: View = scene ? initialView : "full",
    showcase = 0;
  const immersive = () => view === "cinema" || isTree(view);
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
  let sound: TreeSound | undefined;
  function syncAudio() {
    sound?.pause(blocked || document.hidden);
  }
  document.addEventListener("visibilitychange", syncAudio, options);
  function setSound(enabled: boolean, onError: () => void) {
    sound?.dispose();
    sound = undefined;
    if (!enabled) return;
    try {
      sound = createSound(onError, !isTree(view) && intro && t < 3.15);
      syncAudio();
    } catch {
      onError();
    }
  }
  function draw() {
    const marker = focus ?? markerAt(axis);
    const ended = completed,
      fireworks = t >= finale;
    if (
      !last ||
      marker !== last.marker ||
      view !== last.view ||
      playing !== last.playing ||
      ended !== last.ended ||
      fireworks !== last.fireworks
    ) {
      last = { marker, playing, ended, fireworks, failed: !scene, view };
      hud(last);
    }
    if (isTree(view)) {
      scene?.draw({
        t: mature + 1,
        ambient: showcase,
        lang,
        rotation,
        treeOnly: view,
        variant,
        sound,
        effectTime,
        motion: motion.state,
      });
      return;
    }
    scale.render(axis, lang);
    scene?.draw({
      t,
      lang,
      ambient,
      rotation,
      effectTime,
      highlightId: marker.id,
      variant,
      orbit: orb,
      warp,
      voyage,
      travel: roam,
      motion: motion.state,
      sound,
    });
  }
  function resize() {
    scale.resize();
    scene?.resize();
    draw();
  }
  function setView(next: View) {
    if (!scene) return;
    if (!isTree(view)) showcase = 0;
    if (isTree(next)) scene.clearEffects();
    view = next;
    still = false;
    clearTimeout(exitTimer);
    drag = scan = null;
    speed = 0;
    canvas.style.cursor = "grab";
    draw();
  }
  function jump(e: Milestone) {
    completed = queuedFire = false;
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
    if (time === 0) variant = nextVariant(variant);
    if (time === 0 && run) sound?.fly();
    completed = queuedFire = false;
    scene?.clearSky();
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
    completed = queuedFire = false;
    focus = null;
    intro = false;
    playing = false;
    ambient = null;
    goal = bound(x);
    const interrupt = t >= finale;
    t = axis;
    if (interrupt) {
      warp = reduce ? 0 : 0.54;
      draw();
    }
    if (reduce) {
      axis = timeAt(goal);
      t = axis;
      draw();
    }
  }
  function present() {
    completed = queuedFire = false;
    intro = false;
    focus = null;
    ambient = 0;
    still = false;
    playing = false;
    axis = endTime;
    goal = posAt(axis);
    t = mature + 1;
    speed = warp = inertia = 0;
    draw();
  }
  window.addEventListener(
    "wheel",
    (e) => {
      if (blocked || e.ctrlKey || immersive()) return;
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
  canvas.addEventListener("pointerdown", motion.sample, options);
  canvas.addEventListener("pointermove", motion.sample, options);
  canvas.addEventListener("pointerleave", motion.release, options);
  canvas.addEventListener("pointercancel", motion.release, options);
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerType !== "mouse") motion.release();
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
      if (immersive()) {
        clearTimeout(exitTimer);
        exitTimer = window.setTimeout(() => {
          if (drag && !drag.kind) setView("full");
        }, 600);
      }
      canvas.setPointerCapture(e.pointerId);
      speed = 0;
    },
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!drag.kind && Math.hypot(dx, dy) > 4)
        drag.kind =
          immersive() || Math.abs(dx) > Math.abs(dy) ? "orbit" : "date";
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
      clearTimeout(exitTimer);
      if (!tap) return;
      if (isTree(view) || ambient !== null || t >= endTime) {
        launchAt(e.clientX, e.clientY);
      } else {
        scene?.gather(
          e.clientX / innerWidth - 0.5,
          0.5 - e.clientY / innerHeight,
          effectTime,
        );
        sound?.fly(true);
        effectsUntil = Math.max(effectsUntil, effectTime + 2.7);
      }
      draw();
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
      if (
        blocked ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        document.querySelector(".view-options")
      )
        return;
      if (e.code === "KeyH") {
        e.preventDefault();
        if (!e.repeat) setView(views[(views.indexOf(view) + 1) % views.length]);
        return;
      }
      if (e.code === "Escape" && view !== "full") {
        setView("full");
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        if (e.repeat) return;
        if (isTree(view) || ambient !== null) still = !still;
        else journey();
        return;
      }
      if (immersive()) return;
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
  // A tap is a local effect, independent of the travel clock and play state.
  function launchAt(x: number, y: number) {
    scene?.lightSky(effectTime, x, y, sound);
    effectsUntil = effectTime + 7;
  }
  function ignite(x = innerWidth * 0.5, y = innerHeight * 0.32) {
    if (t >= finale) {
      launchAt(x, y);
      draw();
      return;
    }
    if (t < mature - 0.25) {
      intro = false;
      playing = queuedFire = true;
      focus = null;
      speed = inertia = 0;
      scene?.clearSky();
      draw();
    } else {
      roam = 0;
      seek(finale - 0.3);
    }
  }
  let prev = performance.now();
  function loop(now: number) {
    const dt = Math.min(0.085, (now - prev) / 1000);
    prev = now;
    if (!document.hidden && !blocked) effectTime += dt;
    if (!document.hidden && !blocked && isTree(view)) {
      if (!reduce && !drag && !still) showcase += dt;
      if (!drag) {
        rotation += speed * dt;
        speed *= Math.exp(-3.8 * dt);
      }
      sound?.move(
        Math.abs(speed) * 0.17,
        !still,
        false,
        effectTime >= effectsUntil,
      );
      const active = motion.step(dt, speed, !still);
      if (
        (!reduce && !still) ||
        active ||
        effectTime < effectsUntil ||
        Math.abs(speed) > 0.002
      )
        draw();
    } else if (!document.hidden && !blocked) {
      const before = t,
        past = posAt(axis);
      if (ambient !== null && !drag && !scan) {
        if (!reduce && !still) ambient += dt;
      } else if (playing) {
        // A short sweep builds missing turns if fireworks are requested mid-journey.
        const rate = queuedFire
          ? 27
          : t >= finale - 0.3
            ? 1
            : t >= mature
              ? 4
              : intro
                ? t < 3.15
                  ? 1.65
                  : t < 15.6
                    ? 3.9
                    : 2.4
                : t < 3.15
                  ? 1.12
                  : t < 15.6
                    ? 1.6
                    : 0.74;
        t = Math.min(duration, t + dt * rate);
        if (queuedFire && t >= mature - 0.25) {
          queuedFire = false;
          t = finale - 0.3;
        }
        if (t >= mature) intro = false;
        axis = dateInShow(t);
        goal = posAt(axis);
        if (t >= duration) {
          present();
          completed = true;
          draw();
        }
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
      const motionActive = motion.step(
        dt,
        speed + (shift * 0.003) / Math.max(0.001, dt),
        playing || (ambient !== null && !still),
      );
      if (!drag) {
        rotation += speed * dt;
        speed *= Math.exp(-3.8 * dt);
        if (!reduce && t < finale && ((ambient !== null && !still) || playing))
          orb += dt * (t < mature ? 0.12 : 0.22);
        orb +=
          shift *
          (t >= finale
            ? 0.00028
            : intro || queuedFire
              ? 0.0015
              : ambient === null
                ? 0.0033
                : 0.0015);
      }
      const travel = ambient === null && t < mature;
      const gain =
        reduce || (t >= finale && t < 58.7)
          ? 0
          : Math.min(
              1,
              Math.abs(shift) / Math.max(1, dt * 490) +
                (playing && t < mature ? 0.2 : 0),
            );
      warp += (gain - warp) * (1 - Math.exp(-dt * 6));
      sound?.move(
        warp + Math.abs(speed) * 0.17,
        playing || (ambient !== null && !reduce && !still),
        t >= finale && t < 58.7,
      );
      voyage += shift * 0.0014 + (playing ? dt * 0.14 : 0);
      const desired = travel ? (intro || queuedFire ? 0.36 : 0.66) : 0;
      roam += (desired - roam) * (reduce ? 1 : 1 - Math.exp(-dt * 4.5));
      if (
        effectTime < effectsUntil ||
        motionActive ||
        playing ||
        (!reduce &&
          t < duration &&
          ((ambient !== null && !still) ||
            Math.abs(roam - desired) > 0.0001)) ||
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
    setSound,
    setView,
    // Capture a clean, full-size tree even when the live journey is in
    // mid-flight. Reuse this renderer and restore the exact frame afterward.
    cardArt(seed: number, language: Language) {
      if (!scene) throw new Error("WebGL unavailable");
      const renderTree = (treeOnly: "tree" | "particles") => {
        const target = document.createElement("canvas");
        target.width = target.height = 1320;
        const context = target.getContext("2d")!;
        scene!.draw({ t: 35.92, lang: language, treeOnly, variant: seed });
        context.drawImage(web, 0, 0);
        context.drawImage(canvas, 0, 0);
        return target;
      };
      try {
        scene.resize(1320, 1320, 1);
        return { tree: renderTree("tree"), particles: renderTree("particles") };
      } finally {
        resize();
      }
    },
    journey,
    jump,
    present,
    origin: () => seek(0),
    fire: () => {
      if (t >= finale) {
        for (const col of [0.24, 0.5, 0.76])
          ignite(innerWidth * col, innerHeight * (0.21 + Math.random() * 0.42));
      } else ignite();
    },
    setLanguage(value: Language) {
      lang = value;
      draw();
    },
    block(value: boolean) {
      blocked = value;
      syncAudio();
      if (value) motion.release();
    },
    dispose() {
      clearTimeout(exitTimer);
      cancelAnimationFrame(raf);
      events.abort();
      sound?.dispose();
      scene?.dispose();
    },
  };
}
