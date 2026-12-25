import {
  ArrowRightToLine,
  ArrowLeftToLine,
  ArrowUpRight,
  History,
  Languages,
  Maximize,
  Orbit,
  Pause,
  RotateCcw,
  Sparkles,
  TreePine,
  Volume2,
  VolumeX,
} from "lucide-react";
import { MarkGithubIcon } from "@primer/octicons-react";
import { useEffect, useRef, useState } from "react";
import { copy, eventsById, type Language, type Milestone } from "./data";
import { attach, capture, type Hud } from "./scene/controller";
import { Archive, Detail } from "./timeline/Archive";
import { posAt, endTime } from "./timeline/scale";
import { Views } from "./Views";

const params = new URLSearchParams(location.search);
const initial = params.get("lang") === "zh" ? "zh" : "en";
const record = params.has("capture");
const soundKey = "ai-tree:sound";
function initialSound(): "on" | "off" {
  try {
    return localStorage.getItem(soundKey) === "off" ? "off" : "on";
  } catch {
    return "on";
  }
}

export default function App() {
  const web = useRef<HTMLCanvasElement>(null),
    ink = useRef<HTMLCanvasElement>(null),
    rail = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof attach> | null>(null);
  const [lang, setLang] = useState<Language>(initial);
  const [audio, setAudio] = useState<"off" | "on" | "error">(initialSound);
  const audible = audio === "on";
  function toggleAudio() {
    const next = audible ? "off" : "on";
    setAudio(next);
    try {
      localStorage.setItem(soundKey, next);
    } catch {
      // The switch still works in browsers that block storage.
    }
  }
  const [archive, setArchive] = useState(false),
    [selected, select] = useState<Milestone | null>(null);
  const [{ marker, playing, ended, fireworks, failed, view }, hud] =
    useState<Hud>({
      marker: eventsById[44],
      playing: false,
      ended: false,
      fireworks: false,
      failed: false,
      view: "full",
    });
  const tr = copy(lang);
  const toggleLanguage = () => setLang((l) => (l === "en" ? "zh" : "en"));
  useEffect(() => {
    if (record) return capture(web.current!, ink.current!);
    const app = attach(
      web.current!,
      ink.current!,
      rail.current!,
      initial,
      hud,
      select,
    );
    engine.current = app;
    return () => {
      app.dispose();
      engine.current = null;
    };
  }, []);
  useEffect(() => {
    engine.current?.setSound(audible, () => setAudio("error"));
  }, [audible]);
  useEffect(() => {
    engine.current?.setLanguage(lang);
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title =
      copy(lang)("AI Tree · A history of AI", "智能之树 · 人工智能年表") +
      " · 1928–2026";
    const url = new URL(location.href);
    if (lang === "zh") url.searchParams.set("lang", "zh");
    else url.searchParams.delete("lang");
    history.replaceState(null, "", url);
  }, [lang]);
  useEffect(
    () => engine.current?.block(archive || !!selected),
    [archive, selected],
  );
  const languageProps = { lang, toggleLanguage };
  function pick(e: Milestone) {
    setArchive(false);
    engine.current?.jump(e);
    select(e);
  }
  return (
    <main
      data-view={view}
      className="fixed inset-0 isolate overflow-hidden select-none"
    >
      <canvas ref={web} id="lights" className="stage" aria-hidden="true" />
      <canvas
        ref={ink}
        id="ink"
        className="stage touch-none cursor-grab active:cursor-grabbing"
        aria-label={tr(
          "3D particle tree of AI milestones",
          "人工智能大事件三维粒子树",
        )}
      />
      {!record && (
        <>
          <header className="topbar pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-4 sm:px-8">
            <div className="flex items-center gap-2.5 text-[#ffe1a0]">
              <TreePine size={26} strokeWidth={1.6} />
              <h1 className="font-serif text-2xl tracking-tight text-[#fff5dd] sm:text-[30px]">
                {tr("AI Tree", "智能之树")}
              </h1>
              <span className="ml-2 hidden border-l border-white/20 pl-4 font-mono text-[11px] tracking-wider text-slate-300 sm:block">
                1928 — 2026
              </span>
            </div>
            <nav
              aria-label={tr("Explore", "浏览")}
              className="toolbar pointer-events-auto flex items-center"
            >
              <a
                href="https://github.com/lencx/ai-tree"
                aria-label="GitHub · lencx/ai-tree"
                target="_blank"
                rel="noopener noreferrer"
              >
                <MarkGithubIcon size={19} />
              </a>
              <button
                id="sound"
                aria-label={
                  audio === "error"
                    ? tr("Sound unavailable. Try again", "声音不可用，点击重试")
                    : audible
                      ? tr("Mute sound", "关闭声音")
                      : tr("Enable sound", "开启声音")
                }
                aria-pressed={audible}
                onClick={toggleAudio}
              >
                {audible ? <Volume2 size={19} /> : <VolumeX size={19} />}
              </button>
              {!failed && (
                <Views
                  lang={lang}
                  view={view}
                  change={(v) => engine.current?.setView(v)}
                />
              )}
              <button
                id="lang"
                aria-label={tr("切换至中文", "Switch to English")}
                onClick={toggleLanguage}
              >
                <Languages size={19} />
              </button>
              <button
                id="timeline"
                aria-label={tr("Timeline", "年表")}
                onClick={() => setArchive(true)}
              >
                <History size={20} />
              </button>
            </nav>
          </header>
          {fireworks && (
            <div className="sky-hint pointer-events-none absolute inset-x-0 text-center text-xs tracking-wide text-amber-100">
              {tr("Tap the sky to launch a firework", "点击夜空，放一束烟花")}
            </div>
          )}
          {!fireworks && (
            <aside className="marker pointer-events-none absolute">
              <button
                id="spot"
                onClick={() => select(marker)}
                className="pointer-events-auto max-w-full text-left"
              >
                <time
                  id="stamp"
                  className="block font-mono text-xs tracking-[.13em] text-[#f4cd89]"
                >
                  {marker.date.replaceAll("-", " · ")}
                </time>
                <span className="model block">
                  {marker[lang].labels[0]}{" "}
                  <ArrowUpRight
                    className="inline-block text-[#ebd5a6]"
                    size=".6em"
                  />
                </span>
                <span className="org mt-2 block text-xs text-slate-400">
                  {marker[lang].org} · {marker[lang].type}
                </span>
              </button>
            </aside>
          )}
          {failed && (
            <p className="absolute inset-x-8 top-[45%] text-center text-sm">
              {tr(
                "WebGL 2 is unavailable. Open Timeline to browse all events.",
                "浏览器未启用 WebGL 2，可打开年表浏览全部事件。",
              )}
            </p>
          )}
          <footer className="foot pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center px-3 sm:px-8">
            <div className="controls pointer-events-auto flex w-full items-center justify-center gap-2 sm:gap-3">
              <button
                id="origin"
                aria-label="1928"
                className="quiet endpoint"
                onClick={() => engine.current?.origin()}
              >
                <ArrowLeftToLine size={13} />
                1928
              </button>
              <button
                id="travel"
                aria-label={
                  ended
                    ? tr("Restart", "重新开始")
                    : playing
                      ? tr("Hold", "停留")
                      : tr("Time travel", "时间穿梭")
                }
                className="pill gold"
                onClick={() => engine.current?.journey()}
              >
                {ended ? (
                  <RotateCcw size={16} />
                ) : playing ? (
                  <Pause size={16} />
                ) : (
                  <Orbit size={16} />
                )}
                {ended
                  ? tr("Restart", "重新开始")
                  : playing
                    ? tr("Hold", "停留")
                    : tr("Time travel", "时间穿梭")}
              </button>
              <button
                id="fire"
                aria-label={
                  fireworks
                    ? tr("More sparks", "再放一轮")
                    : tr("Fireworks", "放烟花")
                }
                className="pill"
                onClick={() => engine.current?.fire()}
              >
                <Sparkles size={16} />
                {fireworks
                  ? tr("More sparks", "再放一轮")
                  : tr("Fireworks", "放烟花")}
              </button>
              <button
                id="present"
                aria-label="2026"
                className="quiet endpoint"
                onClick={() => engine.current?.present()}
              >
                2026
                <ArrowRightToLine size={13} />
              </button>
            </div>
            <canvas
              ref={rail}
              id="scale"
              className="pointer-events-auto h-[60px] w-full touch-none cursor-ew-resize"
              tabIndex={0}
              role="slider"
              aria-label={tr(
                "Date. Drag or use arrow keys",
                "时间轴，拖动或按方向键移动",
              )}
              aria-valuemin={0}
              aria-valuemax={posAt(endTime)}
            />
            <div className="hint absolute bottom-8 left-9 text-[11px] tracking-wide text-slate-400">
              {tr(
                "Scroll through time · Drag to rotate · Select a name",
                "滚动穿梭时间 · 拖动旋转 · 点击名称",
              )}
            </div>
            {document.fullscreenEnabled && (
              <button
                className="full quiet pointer-events-auto absolute"
                aria-label={tr("Full screen", "全屏")}
                onClick={() =>
                  document.fullscreenElement
                    ? document.exitFullscreen()
                    : document.documentElement.requestFullscreen()
                }
              >
                <Maximize size={16} />
              </button>
            )}
          </footer>
          <Archive
            {...languageProps}
            open={archive}
            close={() => setArchive(false)}
            pick={pick}
          />
          <Detail
            {...languageProps}
            event={selected}
            close={() => select(null)}
          />
        </>
      )}
    </main>
  );
}
