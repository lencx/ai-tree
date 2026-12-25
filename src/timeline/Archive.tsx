import {
  ArrowUpRight,
  ChevronDown,
  Download,
  Languages,
  RotateCcw,
  Search,
  Sparkle,
  X,
} from "lucide-react";
import { MarkGithubIcon } from "@primer/octicons-react";
import { Dialog } from "@base-ui/react/dialog";
import { Select } from "@base-ui/react/select";
import { useState, useRef } from "react";
import { timeline, copy, type Language, type Milestone } from "../data";
import { Sources, SourceTooltips, papers } from "./Sources";

interface PanelProps {
  lang: Language;
  toggleLanguage: () => void;
  close: () => void;
}

function PanelActions({
  lang,
  toggleLanguage,
}: Pick<PanelProps, "lang" | "toggleLanguage">) {
  const tr = copy(lang);
  return (
    <div className="panel-actions flex items-center">
      <button
        className="language-toggle"
        onClick={toggleLanguage}
        lang={tr("zh-CN", "en")}
      >
        <Languages size={16} aria-hidden />
        {tr("中文", "English")}
      </button>
      <Dialog.Close aria-label={tr("Close", "关闭")}>
        <X size={19} />
      </Dialog.Close>
    </div>
  );
}
type Option = { value: string; label: string };
function Filter({
  label,
  value,
  options,
  change,
  compact,
}: {
  label: string;
  value: string;
  options: Option[];
  change: (s: string) => void;
  compact?: string;
}) {
  const items = [{ value: "", label }, ...options];
  return (
    <Select.Root
      items={items}
      value={value}
      onValueChange={(v) => change(v ?? "")}
    >
      <Select.Trigger
        aria-label={label}
        className="filter-trigger"
        title={items.find((item) => item.value === value)?.label}
        data-active={!!value}
      >
        <Select.Value className="truncate">
          {compact || items.find((o) => o.value === value)?.label}
        </Select.Value>
        <Select.Icon className="shrink-0 text-slate-400">
          <ChevronDown size={14} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          className="z-50"
          sideOffset={5}
          alignItemWithTrigger={false}
        >
          <Select.Popup className="min-w-[var(--anchor-width)] max-w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-xl border border-white/15 bg-[#101b24] p-1 text-sm shadow-2xl">
            <Select.List className="max-h-[min(360px,calc(var(--available-height)-12px))] overflow-y-auto overscroll-contain">
              {items.map((o) => (
                <Select.Item
                  key={o.value}
                  value={o.value}
                  className="cursor-pointer rounded-lg px-3 py-2 outline-none data-highlighted:bg-white/10 data-selected:text-amber-200"
                >
                  <Select.ItemText>{o.label}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
function download(rows: Milestone[], lang: Language) {
  const header = copy(lang)(
    "Date|Team|Category|Name|Milestone|Source|Second source|GitHub|Hugging Face|Paper|Related milestones",
    "日期|机构|类别|名称|事件|来源|补充来源|GitHub|Hugging Face|论文|相关进展",
  ).split("|");
  const body = rows.map((e) => {
    const a = e[lang];
    return [
      e.date,
      a.org,
      a.type,
      a.labels.join(" / "),
      a.note,
      e.links[0],
      e.links[1] || "",
      e.github || "",
      e.modelCard || "",
      e.paper || "",
      (e.updates ?? [])
        .map((u) =>
          [u.date, u[lang], u.url, u.secondUrl].filter(Boolean).join(" "),
        )
        .join(" | "),
    ];
  });
  const csv = [header, ...body]
    .map((row) => row.map((s) => '"' + s.replaceAll('"', '""') + '"').join(","))
    .join("\r\n");
  const link = document.createElement("a");
  link.download = "timeline-" + lang + "-" + rows.length + ".csv";
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
const searchIndex = new Map(
  timeline.map((e) => [
    e,
    [
      e.date,
      e.github,
      e.modelCard,
      e.paper,
      ...(e.updates ?? []).flatMap((u) => [
        u.date,
        u.en,
        u.zh,
        u.url,
        u.secondUrl,
      ]),
      ...[e.en, e.zh].map((a) =>
        [
          ...a.labels,
          ...a.labels.map((s) => s.replaceAll("-", " ")),
          a.org,
          a.note,
          a.type,
        ].join(" "),
      ),
    ]
      .join(" ")
      .toLowerCase(),
  ]),
);
// Exact searches prefer the model or project and its aliases over incidental
// mentions in other descriptions (for instance, "Ollama" in "VideoLLaMA").
const aliases = new Map(
  timeline
    .filter((e) => e.updates)
    .flatMap((e) =>
      [
        ...e.en.labels,
        ...e.zh.labels,
        ...e.updates!.flatMap((u) => [u.en, u.zh]),
      ].flatMap((label) =>
        [label, label.replaceAll("-", " ")].map(
          (name) => [name.toLowerCase(), e] as const,
        ),
      ),
    ),
);
const choices = (field: "org" | "type", lang: Language) =>
  Array.from(
    new Map(timeline.map((e) => [e.en[field], e[lang][field]])),
    ([value, label]) => ({ value, label }),
  ).sort((a, b) => a.label.localeCompare(b.label, lang));
// Grouped announcements can launch models in two media on the same day.
function matchesCategory(e: Milestone, type: string) {
  if (!type || type === e.en.type) return true;
  if (type === "Papers") return papers.has(e);
  if (type === "Text")
    return (
      ["General", "Open weights", "Reasoning", "Code"].includes(e.en.type) ||
      /^(ChatGPT$|Bing Chat|Bard$|ELIZA|GPT-[123]$|BERT$|T5$|InstructGPT|BLOOM|PaLM|Chinchilla|OpenAI Codex|word2vec|Transformer|Seq2Seq|LSTM)/.test(
        e.en.labels[0],
      )
    );
  if (type === "Images & vision")
    return e.en.labels.some((s) =>
      /^Imagen|^DALL·E|^CLIP|^ViT|^Stable Diffusion/.test(s),
    );
  if (type === "Audio")
    return e.en.labels.some((s) =>
      /^(Whisper|LTX-2|Movie Gen|VideoPoet|Sora 2|Veo 3)/.test(s),
    );
  return false;
}
export function Archive({
  lang,
  open,
  close,
  toggleLanguage,
  pick,
}: { open: boolean; pick: (event: Milestone) => void } & PanelProps) {
  const tr = copy(lang),
    [query, setQuery] = useState(""),
    [year, setYear] = useState(""),
    [org, setOrg] = useState(""),
    [type, setType] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const q = query.toLowerCase().trim();
  const exact = aliases.get(q);
  const filtered = timeline.filter(
    (e) =>
      open &&
      (!year ||
        (year === "early" ? e.date < "2022" : e.date.startsWith(year))) &&
      (!org || org === e.en.org) &&
      matchesCategory(e, type) &&
      (exact
        ? e === exact ||
          e.en.labels.some((label) =>
            label.toLowerCase().split(/[ -]/).includes(q),
          )
        : searchIndex.get(e)!.includes(q)),
  );
  const years = [
    { value: "early", label: tr("Before 2022", "2022 年以前") },
    ...["2022", "2023", "2024", "2025", "2026"].map((value) => ({
      value,
      label: value,
    })),
  ];
  const media = [
    ["", tr("All", "全部")],
    ["Text", tr("Text", "文本")],
    ["Images & vision", tr("Image", "图像")],
    ["Audio", tr("Audio", "音频")],
    ["Video & worlds", tr("Video", "视频")],
    ["Papers", tr("Papers", "论文")],
  ];
  function change(setter: (x: string) => void) {
    return (x: string) => {
      setter(x);
      if (list.current) list.current.scrollTop = 0;
    };
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="shade" />
        <Dialog.Popup
          ref={panel}
          initialFocus={panel}
          tabIndex={-1}
          className="panel archive fixed inset-y-0 right-0 z-30 flex w-full max-w-[530px] flex-col border-l border-white/10 outline-none"
        >
          <header className="archive-head">
            <div className="flex items-center justify-between gap-3">
              <Dialog.Title className="font-serif text-2xl text-[#fff4d7]">
                {tr("AI timeline", "人工智能年表")}
              </Dialog.Title>
              <PanelActions lang={lang} toggleLanguage={toggleLanguage} />
            </div>
            <label className="archive-search">
              <Search size={17} aria-hidden className="shrink-0" />
              <input
                type="search"
                placeholder={tr(
                  "Search models, people, tools",
                  "搜索模型、人物和工具",
                )}
                aria-label={tr("Search", "搜索")}
                value={query}
                onChange={(e) => change(setQuery)(e.target.value)}
              />
            </label>
            <div className="archive-filters">
              <Filter
                label={tr("All years", "全部年份")}
                value={year}
                options={years}
                change={change(setYear)}
              />
              <Filter
                label={tr("All teams", "全部机构")}
                value={org}
                options={choices("org", lang)}
                change={change(setOrg)}
              />
              <Filter
                label={tr("All types", "全部类别")}
                value={type}
                compact={
                  type
                    ? media.find(([value]) => value === type)?.[1]
                    : undefined
                }
                options={[
                  { value: "Text", label: tr("Text models", "文本模型") },
                  { value: "Papers", label: tr("Papers", "论文") },
                  ...choices("type", lang),
                ]}
                change={change(setType)}
              />
            </div>
            <div
              className="archive-tabs"
              role="group"
              aria-label={tr("Quick filters", "快捷筛选")}
            >
              {media.map(([value, label]) => (
                <button
                  key={value}
                  aria-pressed={type === value}
                  onClick={() => change(setType)(type === value ? "" : value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="archive-summary flex items-center gap-3 text-xs text-slate-400">
              <span role="status" className="mr-auto tabular-nums">
                {filtered.length === timeline.length
                  ? timeline.length
                  : filtered.length + " / " + timeline.length}{" "}
                {tr(filtered.length === 1 ? "event" : "events", "条事件")}
              </span>
              {(query || year || org || type) && (
                <button
                  className="inline-flex items-center gap-1 hover:text-white"
                  onClick={() => {
                    setQuery("");
                    setOrg("");
                    setYear("");
                    change(setType)("");
                  }}
                >
                  <RotateCcw size={12} aria-hidden />
                  {tr("Reset", "重置")}
                </button>
              )}
              <button
                className="source inline-flex items-center gap-1.5 disabled:opacity-30"
                disabled={!filtered.length}
                onClick={() => download(filtered, lang)}
              >
                <Download size={14} aria-hidden />
                {tr("Export CSV", "导出 CSV")}
              </button>
            </div>
          </header>
          <div
            ref={list}
            className="archive-list min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6"
          >
            <SourceTooltips>
              {filtered.map((e) => {
                const a = e[lang];
                return (
                  <article
                    key={e.id}
                    className="archive-event space-y-1.5 py-4"
                    data-key={!!e.key}
                  >
                    <div className="flex flex-wrap items-baseline gap-x-2.5 text-xs leading-5 text-slate-400">
                      <time className="font-mono text-[#eacd93]">{e.date}</time>
                      <span>
                        {a.org} · {a.type}
                      </span>
                    </div>
                    <button
                      className="group text-left text-base font-semibold text-[#fff7df] hover:text-teal-200"
                      onClick={() => pick(e)}
                    >
                      {e.key && (
                        <Sparkle
                          size={13}
                          className="mr-1.5 inline text-amber-300"
                          fill="currentColor"
                        />
                      )}
                      {a.labels.join(" / ")}{" "}
                      <ArrowUpRight
                        size={14}
                        className="inline text-slate-500 group-hover:text-teal-200"
                        aria-hidden
                      />
                    </button>
                    <p className="text-sm leading-6 text-slate-300">{a.note}</p>
                    <Sources event={e} lang={lang} />
                  </article>
                );
              })}
            </SourceTooltips>
            {!filtered.length && (
              <p className="py-8">
                {tr("No matching events.", "没有匹配的事件。")}
              </p>
            )}
            <p className="pt-6 text-xs leading-5 text-slate-400">
              {tr(
                "Dates follow announcements, papers and release logs. Open weights have different license terms.",
                "日期取自公告、论文或版本记录。各开放权重模型的许可条款有所不同。",
              )}
            </p>
          </div>
          <footer className="archive-footer flex items-center justify-between border-t border-white/10 text-xs text-slate-400">
            <span lang="en">
              Created by{" "}
              <a
                className="source font-medium hover:underline"
                href="https://lencx.me"
                target="_blank"
                rel="noopener noreferrer"
              >
                lencx
              </a>
            </span>
            <a
              className="quiet inline-flex w-9 items-center justify-center"
              href="https://github.com/lencx"
              target="_blank"
              rel="noopener noreferrer"
              title="GitHub · @lencx"
              aria-label="GitHub · @lencx"
            >
              <MarkGithubIcon size={17} />
            </a>
          </footer>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Detail({
  event,
  lang,
  close,
  toggleLanguage,
}: { event: Milestone | null } & PanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  if (!event) return null;
  const a = event[lang];
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="shade bg-black/20!" />
        <Dialog.Popup
          ref={panel}
          initialFocus={panel}
          tabIndex={-1}
          className="panel detail fixed right-4 bottom-[max(16px,env(safe-area-inset-bottom))] z-40 w-[min(400px,calc(100vw-32px))] overflow-y-auto rounded-2xl border border-white/15 p-5 outline-none sm:right-8"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <time className="font-mono text-sm text-[#eacd93]">
              {event.date}
            </time>
            <PanelActions lang={lang} toggleLanguage={toggleLanguage} />
          </div>
          <Dialog.Title className="font-serif text-2xl leading-tight text-[#fff4d7]">
            {a.labels.join(" / ")}
          </Dialog.Title>
          <p className="mt-1.5 text-sm text-slate-400">
            {a.org} · {a.type}
          </p>
          <Dialog.Description className="my-4 text-[15px] leading-6 text-slate-200">
            {a.note}
          </Dialog.Description>
          {event.updates && (
            <ul
              aria-label={copy(lang)("Related milestones", "相关进展")}
              className="mb-4 grid gap-1.5 text-xs leading-5 text-slate-300"
            >
              {event.updates.map((u) => (
                <li key={u.date + u.url} className="flex gap-3">
                  <time className="shrink-0 font-mono text-[#eacd93]">
                    {u.date}
                  </time>
                  {u[lang]}
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-white/10 pt-3">
            <SourceTooltips>
              <Sources event={event} lang={lang} />
            </SourceTooltips>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
