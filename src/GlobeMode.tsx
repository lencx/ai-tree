import { ChevronUp, createLucideIcon, Orbit, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copy, type Language } from "./data";
import type { GlobeMode, View } from "./scene/controller";

export const GlobeIcon = createLucideIcon("SnowGlobe", [
  ["path", { d: "M6.1 17a8.5 8.5 0 1 1 11.8 0M6 17h12l2 4H4z", key: "glass" }],
  [
    "path",
    {
      d: "M12 5.6q.55 3.95 4.4 4.4-3.85.55-4.4 4.4Q11.45 10.55 7.6 10 11.45 9.55 12 5.6Z",
      key: "light",
    },
  ],
]);

type Props = { lang: Language; value: GlobeMode };
export function GlobeChoices({
  lang,
  value,
  change,
}: Props & { change: (v: GlobeMode) => void }) {
  const tr = copy(lang);
  return (
    <div
      role="group"
      className="globe-choices"
      aria-label={tr("Snow globe", "水晶球")}
    >
      <button
        data-globe="floating"
        aria-pressed={value === "floating"}
        onClick={() => change("floating")}
      >
        <Orbit size={16} />
        {tr("Floating", "悬浮")}
      </button>
      <button
        data-globe="globe"
        aria-pressed={value === "globe"}
        onClick={() => change("globe")}
      >
        <Sparkles size={16} />
        {tr("Stardust base", "星尘底座")}
      </button>
    </div>
  );
}

export function GlobeControls({
  lang,
  value,
  change,
}: Props & { change: (v: View) => void }) {
  const [open, setOpen] = useState<"mouse" | "touch" | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  const tr = copy(lang);
  useEffect(() => {
    function track(e: PointerEvent) {
      if (e.pointerType === "touch") return;
      const zone = Math.min(144, Math.max(88, innerHeight * 0.14));
      setOpen(e.clientY >= innerHeight - zone ? "mouse" : null);
    }
    function dismiss() {
      setOpen(null);
    }
    function leave(e: PointerEvent) {
      if (!e.relatedTarget && e.pointerType !== "touch") dismiss();
    }
    function touch(e: PointerEvent) {
      if (e.pointerType !== "touch") return;
      const target = e.target as Node;
      if (!panel.current?.contains(target) && !handle.current?.contains(target))
        dismiss();
    }
    // Observe the pointer without placing a hit area over the 3D scene.
    window.addEventListener("pointermove", track);
    window.addEventListener("pointerout", leave);
    window.addEventListener("pointerdown", touch);
    window.addEventListener("blur", dismiss);
    return () => {
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerout", leave);
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("blur", dismiss);
    };
  }, []);
  useEffect(() => {
    if (open !== "touch") return;
    const timer = window.setTimeout(() => setOpen(null), 5000);
    return () => clearTimeout(timer);
  }, [open, value]);
  return (
    <>
      <button
        ref={handle}
        className="globe-handle"
        aria-label={tr("Toggle globe controls", "展开或收起水晶球控件")}
        aria-controls="globe-controls"
        aria-expanded={!!open}
        onClick={() => setOpen(open ? null : "touch")}
      >
        <ChevronUp size={21} />
      </button>
      <div
        id="globe-controls"
        ref={panel}
        className="globe-controls"
        data-open={!!open}
      >
        <GlobeChoices lang={lang} value={value} change={change} />
        <button
          aria-label={tr("Exit snow globe", "退出水晶球")}
          onClick={() => change("full")}
        >
          <X size={18} />
        </button>
      </div>
    </>
  );
}
