import { Dialog } from "@base-ui/react/dialog";
import { MarkGithubIcon } from "@primer/octicons-react";
import {
  Check,
  CloudFog,
  CloudRain,
  Copy,
  Download,
  Globe,
  Languages,
  Share2,
  Shuffle,
  Snowflake,
  Sparkles,
  Zap,
  X,
  LoaderCircle,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copy, type Language } from "../data";
import { GlobeChoices } from "../GlobeMode";
import { nextVariant } from "../scene/palette";
import {
  fonts,
  formats,
  greeting,
  iceTree,
  paint,
  styles,
  type Art,
  type Card,
} from "./art";
import { effects, defaultEffect, otherEffect, type Effect } from "./weather";
import "./studio.css";

interface Props {
  open: boolean;
  lang: Language;
  close: () => void;
  capture: (seed: number, language: Language) => Art;
}
const initial = {
  globeMode: "globe",
  font: "auto",
  nickname: "",
  address: "",
  description: "",
  format: "portrait",
  style: styles[0],
  names: true,
  github: false,
} satisfies Omit<Card, "lang">;
const weatherNames: Record<Effect, [typeof Sparkles, string, string]> = {
  stars: [Sparkles, "Stars", "星光"],
  mist: [CloudFog, "Mist", "云雾"],
  rain: [CloudRain, "Rain", "雨滴"],
  lightning: [Zap, "Bolt", "闪电"],
  snow: [Snowflake, "Snow", "雪花"],
};
async function loadFonts() {
  await Promise.all(
    [
      '500 48px "Fraunces Variable"',
      'italic 500 48px "Fraunces Variable"',
      '600 24px "Space Grotesk Variable"',
    ].map((face) => document.fonts.load(face)),
  );
}

export default function CardStudio({ open, lang, close, capture }: Props) {
  const tr = copy(lang);
  const [language, setLanguage] = useState(lang);
  const [seed, changeSeed] = useState(nextVariant);
  useEffect(() => setLanguage(lang), [lang]);
  const [draft, update] = useState<Omit<Card, "lang">>(initial);
  const effect = draft.effect ?? defaultEffect[draft.style.id];
  const [art, setArt] = useState<Art | null>(null);
  const [error, setError] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);
  const gallery = useRef<HTMLDivElement>(null);
  const logo = useRef<HTMLSpanElement>(null);
  const source = useRef<Parameters<typeof paint>[2] | null>(null);
  const start = useRef(0);
  const [width, height] = formats[draft.format];
  const [ready, setReady] = useState(false);
  const [resolved, setResolved] = useState({ key: "", failed: false });
  const share =
    typeof navigator.canShare === "function" &&
    navigator.canShare({
      files: [new File([""], "tree.png", { type: "image/png" })],
    });
  const canCopy =
    typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write;
  const caption = draft.nickname.trim() || greeting(language);
  const family = fonts[draft.font].family;
  const fontKey = family ? family + caption : "";
  const loadingFont = !!fontKey && resolved.key !== fontKey;
  const fontFail = !!fontKey && !loadingFont && resolved.failed;
  useEffect(() => {
    if (!open || !family || !loadingFont) return;
    let active = true;
    function finish(failed: boolean) {
      if (active) setResolved({ key: fontKey, failed });
    }
    // CJK faces are split by Unicode range. Load the user's actual letters
    // before measuring the headline or enabling export.
    document.fonts.load("400 72px " + family, caption).then(
      () => finish(false),
      () => finish(true),
    );
    return () => {
      active = false;
    };
  }, [open, family, caption, fontKey, loadingFont]);
  useEffect(() => {
    if (!open) {
      setArt(null);
      source.current = null;
      setReady(false);
      setStatus("");
      setError(false);
      return;
    }
    let cancelled = false;
    const id = requestAnimationFrame(async () => {
      try {
        await loadFonts();
        if (!cancelled) {
          setArt(capture(seed, language));
          start.current = performance.now();
        }
      } catch {
        if (!cancelled) setError(true);
      }
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(id);
    };
  }, [open, capture, language, seed]);
  useEffect(() => {
    if (!art || !open) return;
    const svg = logo.current!.querySelector("svg")!;
    const brand = new Path2D();
    document
      .querySelectorAll(".topbar .lucide-tree-pine path")
      .forEach((path) => brand.addPath(new Path2D(path.getAttribute("d")!)));
    const tree = draft.names ? art.tree : art.particles;
    source.current = {
      seed,
      brand,
      headline: getComputedStyle(document.querySelector(".topbar h1")!)
        .fontFamily,
      tree,
      frost: iceTree(tree),
      mark: new Path2D(svg.querySelector("path")!.getAttribute("d")!),
      markWidth: svg.viewBox.baseVal.width,
    };
    gallery.current!.querySelectorAll("canvas").forEach((mini, i) => {
      paint(
        mini,
        { ...initial, style: styles[i], lang: language },
        source.current!,
        true,
      );
    });
  }, [art, draft.names, open, language, seed]);
  useEffect(() => {
    if (!open || loadingFont || !art || !source.current || !preview.current)
      return;
    // Cache the full-resolution typography and tree. Only the particle field
    // moves. Export snapshots this same canvas, including the current frame.
    const base = document.createElement("canvas");
    const stars = paint(base, { ...draft, lang: language }, source.current);
    const out = preview.current;
    if (out.width !== base.width) out.width = base.width;
    if (out.height !== base.height) out.height = base.height;
    const ctx = out.getContext("2d", { alpha: false })!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0,
      last = -Infinity;
    function render(now: number) {
      if (
        last === -Infinity ||
        (!document.hidden && now - last >= 1000 / 30 - 1)
      ) {
        last = now;
        ctx.drawImage(base, 0, 0);
        stars(ctx, still ? 0 : (now - start.current) / 1000);
      }
      if (!still) raf = requestAnimationFrame(render);
    }
    render(performance.now());
    setReady(true);
    setStatus("");
    return () => cancelAnimationFrame(raf);
  }, [art, open, draft, language, loadingFont]);

  function redraw() {
    setReady(false);
    setArt(null);
  }

  const change = (patch: Partial<Card>) =>
    update((old) => ({ ...old, ...patch }));
  const save = async (action: "save" | "copy" | "share") => {
    const canvas = preview.current;
    if (!canvas || !ready || loadingFont || busy) return;
    setBusy(true);
    setStatus("");
    try {
      const png = new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("PNG"))),
          "image/png",
        ),
      );
      const design =
        draft.style.id === "globe" ? draft.globeMode : draft.style.id;
      const name = "ai-tree-" + design + "-" + draft.format + ".png";
      if (action === "copy") {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": png }),
        ]);
        setStatus(tr("Image copied", "已复制图片"));
      } else if (action === "share") {
        await navigator.share({
          files: [new File([await png], name, { type: "image/png" })],
        });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(await png);
        a.download = name;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        setStatus(tr("PNG saved", "已保存 PNG"));
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        setStatus(
          tr(
            "Couldn’t export. Try saving the PNG again.",
            "导出失败，请重试保存 PNG。",
          ),
        );
    } finally {
      setBusy(false);
    }
  };
  const title = tr("Share card", "分享卡片");
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!value) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="shade bg-black/65!" />
        <Dialog.Popup className="studio" initialFocus={false}>
          <header>
            <Dialog.Title>{title}</Dialog.Title>
            <button
              id="shuffle"
              disabled={!ready || busy}
              onClick={() => {
                redraw();
                change({ effect: otherEffect(effect) });
                changeSeed(nextVariant);
              }}
            >
              <Shuffle size={15} /> {tr("Shuffle", "随机特效")}
            </button>
            <button
              id="card-lang"
              disabled={!ready || busy}
              aria-label={
                language === "zh"
                  ? tr("Switch card to English", "将卡片切换为英文")
                  : tr("Switch card to Chinese", "将卡片切换为中文")
              }
              onClick={() => {
                redraw();
                setLanguage(language === "zh" ? "en" : "zh");
              }}
            >
              <Languages size={16} /> {language === "zh" ? "English" : "中文"}
            </button>
            <Dialog.Close aria-label={tr("Close", "关闭")}>
              <X size={19} />
            </Dialog.Close>
          </header>
          <div className="card-stage">
            <canvas
              ref={preview}
              lang={language}
              data-ready={ready && !loadingFont}
              style={{ aspectRatio: width + "/" + height }}
              role="img"
              aria-label={tr("Card preview", "卡片预览")}
            />
            {(!ready || error || loadingFont) && (
              <div className="card-loading" role="status">
                {error ? (
                  tr(
                    "Couldn’t render the tree. Close this window and try again.",
                    "渲染失败，请关闭后重试。",
                  )
                ) : (
                  <LoaderCircle className="animate-spin" size={23} />
                )}
              </div>
            )}
            <div className="card-size">
              {width} × {height} · PNG
            </div>
          </div>
          <div className="studio-panel">
            <div className="card-fields">
              <div
                className="card-options"
                role="group"
                aria-label={tr("Aspect ratio", "画幅比例")}
              >
                {(["portrait", "square", "landscape"] as const).map(
                  (format, i) => (
                    <button
                      key={format}
                      data-format={format}
                      aria-pressed={format === draft.format}
                      onClick={() => change({ format })}
                    >
                      <i aria-hidden /> {["4∶5", "1∶1", "16∶9"][i]}
                    </button>
                  ),
                )}
              </div>
              <div
                className="card-gallery"
                ref={gallery}
                role="group"
                aria-label={tr("Design", "风格")}
              >
                {styles.map((style) => (
                  <button
                    key={style.id}
                    data-style={style.id}
                    aria-pressed={style === draft.style}
                    onClick={() => change({ style })}
                  >
                    <canvas
                      width={120}
                      height={150}
                      aria-hidden
                      style={{ background: style.bg }}
                    />
                    {style[lang]}
                  </button>
                ))}
              </div>
              {draft.style.id === "globe" && (
                <GlobeChoices
                  lang={lang}
                  value={draft.globeMode}
                  change={(globeMode) => change({ globeMode })}
                />
              )}
              <div
                role="group"
                className="weather-choices"
                aria-label={tr("Effects", "特效")}
              >
                {effects.map((key) => {
                  const [Icon, en, zh] = weatherNames[key];
                  return (
                    <button
                      key={key}
                      data-effect={key}
                      aria-pressed={effect === key}
                      onClick={() =>
                        change({ effect: effect === key ? "none" : key })
                      }
                    >
                      <Icon size={17} />
                      {tr(en, zh)}
                    </button>
                  );
                })}
                <label className="fireworks-toggle">
                  <input
                    type="checkbox"
                    role="switch"
                    id="card-fireworks"
                    checked={draft.fireworks ?? draft.style.id === "nova"}
                    onChange={(event) =>
                      change({ fireworks: event.target.checked })
                    }
                    aria-label={tr("Show fireworks", "显示烟花")}
                  />
                  {tr("Fireworks", "烟花")}
                </label>
              </div>
              <div
                role="group"
                className="card-options font-choices"
                aria-label={tr("Title font", "艺术字体")}
              >
                {(Object.keys(fonts) as Card["font"][]).map((key) => (
                  <button
                    key={key}
                    data-font={key}
                    aria-pressed={draft.font === key}
                    style={{ fontFamily: fonts[key].family }}
                    onClick={() => change({ font: key })}
                  >
                    {fonts[key][lang]}
                  </button>
                ))}
              </div>
              <div className="card-person">
                <label>
                  {tr("Nickname", "昵称")}
                  <input
                    maxLength={28}
                    autoComplete="off"
                    placeholder={greeting(language)}
                    value={draft.nickname}
                    onChange={(e) => change({ nickname: e.target.value })}
                  />
                </label>
                <label>
                  {tr("Link", "个人链接")}
                  <input
                    type="text"
                    inputMode="url"
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    maxLength={96}
                    placeholder="https://…"
                    value={draft.address}
                    onChange={(e) => change({ address: e.target.value })}
                  />
                </label>
                <label>
                  {tr("Message", "个人简介")}
                  <textarea
                    rows={2}
                    maxLength={90}
                    placeholder={tr(
                      "A bit about you or a holiday wish",
                      "写一句自我介绍或节日祝福",
                    )}
                    value={draft.description}
                    onChange={(e) => change({ description: e.target.value })}
                  />
                </label>
              </div>
              <div className="card-meta">
                <label>
                  <input
                    type="checkbox"
                    checked={draft.names}
                    onChange={(e) => change({ names: e.target.checked })}
                  />
                  {tr("Show names on the tree", "显示树上的名称")}
                </label>
                <div
                  className="card-options"
                  role="group"
                  aria-label={tr("Footer credit", "底部署名")}
                >
                  <button
                    aria-pressed={!draft.github}
                    onClick={() => change({ github: false })}
                  >
                    <Globe size={14} />
                    {tr("Website", "制作网站")}
                  </button>
                  <button
                    aria-pressed={draft.github}
                    onClick={() => change({ github: true })}
                  >
                    <span ref={logo}>
                      <MarkGithubIcon size={14} />
                    </span>
                    GitHub
                  </button>
                </div>
              </div>
            </div>
            <footer>
              <Dialog.Description aria-live="polite">
                {status ||
                  (fontFail &&
                    tr(
                      "Font unavailable. Using system lettering.",
                      "字体未能加载，已使用系统字体。",
                    )) ||
                  tr(
                    "Your details stay in this tab.",
                    "个人信息仅用于本页生成卡片。",
                  )}
              </Dialog.Description>
              <div>
                {(canCopy || share) && (
                  <button
                    disabled={!ready || loadingFont || busy}
                    onClick={() => save(share ? "share" : "copy")}
                  >
                    {share ? (
                      <Share2 size={16} />
                    ) : status === tr("Image copied", "已复制图片") ? (
                      <Check size={16} />
                    ) : (
                      <Copy size={16} />
                    )}
                    {share ? tr("Share", "分享") : tr("Copy", "复制图片")}
                  </button>
                )}
                <button
                  className="save-card"
                  disabled={!ready || loadingFont || busy}
                  onClick={() => save("save")}
                >
                  <Download size={17} />
                  {tr("Save PNG", "保存 PNG")}
                </button>
              </div>
            </footer>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
