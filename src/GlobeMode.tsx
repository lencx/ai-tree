import { createLucideIcon, Orbit, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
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
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let timer: number;
    function wake() {
      clearTimeout(timer);
      setIdle(false);
      timer = window.setTimeout(() => setIdle(true), 3200);
    }
    setIdle(false);
    timer = window.setTimeout(() => setIdle(true), 5200);
    window.addEventListener("load", wake);
    window.addEventListener("pointermove", wake);
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("load", wake);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, [value]);
  return (
    <div className="globe-controls" data-idle={idle}>
      <GlobeChoices lang={lang} value={value} change={change} />
      <button
        aria-label={copy(lang)("Exit snow globe", "退出水晶球")}
        onClick={() => change("full")}
      >
        <X size={18} />
      </button>
    </div>
  );
}
