import { Popover } from "@base-ui/react/popover";
import {
  Check,
  Clapperboard,
  Layers,
  PanelsTopLeft,
  Orbit,
  Sparkles,
  TreePine,
  Watch,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { copy, type Language } from "./data";
import { views, type View } from "./scene/controller";
import { GlobeIcon } from "./GlobeMode";

const choices: Record<View, [LucideIcon, string, string]> = {
  full: [PanelsTopLeft, "Full interface", "完整界面"],
  compact: [Watch, "Icons & timeline", "图标与时间轴"],
  cinema: [Clapperboard, "Scene only", "纯画面 · 保留烟花"],
  tree: [TreePine, "Tree with names", "黑底圣诞树 · 保留名称"],
  particles: [Sparkles, "Particles only", "黑底圣诞树 · 只留粒子"],
  globe: [GlobeIcon, "Globe · Stardust", "水晶球 · 星尘底座"],
  floating: [Orbit, "Floating globe", "悬浮水晶球"],
};

export function Views({
  lang,
  view,
  change,
}: {
  lang: Language;
  view: View;
  change: (next: View) => void;
}) {
  const [open, setOpen] = useState(false);
  const tr = copy(lang);
  useEffect(() => setOpen(false), [view]);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger id="view" aria-label={tr("View options", "清屏模式")}>
        <Layers size={19} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          sideOffset={10}
          align="end"
          collisionPadding={12}
          className="z-40"
        >
          <Popover.Popup className="view-options">
            <Popover.Title className="flex justify-between px-2.5 py-2 text-xs text-slate-400">
              {tr("View options", "清屏模式")}
              <span>
                {tr("Cycle", "切换")} <kbd>H</kbd>
              </span>
            </Popover.Title>
            {views.map((mode) => {
              const [Icon, en, zh] = choices[mode];
              return (
                <button
                  key={mode}
                  data-mode={mode}
                  aria-pressed={view === mode}
                  onClick={() => {
                    setOpen(false);
                    change(mode);
                  }}
                >
                  <Icon size={16} aria-hidden />
                  {tr(en, zh)}
                  {view === mode && (
                    <Check size={15} aria-hidden className="ml-auto" />
                  )}
                </button>
              );
            })}
            <Popover.Description className="mt-1 border-t border-white/10 px-2.5 pt-2 pb-1 text-xs leading-5 text-slate-400">
              {tr(
                "Long press or press Esc to return.",
                "清屏后长按画面或按 Esc 恢复。",
              )}
            </Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
