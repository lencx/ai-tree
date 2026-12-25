import { ArrowUpRight, ChevronDown, Download, Sparkle, X } from "lucide-react";
import { MarkGithubIcon } from "@primer/octicons-react";
import { Dialog } from "@base-ui/react/dialog";
import { Select } from "@base-ui/react/select";
import { useState, useRef } from "react";
import { timeline, copy, type Language, type Milestone } from "../data";

interface PanelProps {
  lang: Language;
  toggleLanguage: () => void;
  close: () => void;
}

function Sources({ event, lang }: { event: Milestone; lang: Language }) {
  const tr = copy(lang);
  const resources = event.links.map((url, i) => {
    const { hostname, pathname } = new URL(url);
    const path = pathname.split("/").filter(Boolean);
    const label =
      hostname === "github.com"
        ? path.length === 2
          ? "GitHub"
          : tr("GitHub history", "GitHub 记录")
        : hostname === "huggingface.co"
          ? "Hugging Face"
          : hostname === "arxiv.org" || hostname === "doi.org"
            ? tr("Paper", "论文")
            : i
              ? tr("Second source", "补充来源")
              : tr("Source", "来源");
    return { url, label };
  });
  if (event.github) resources.push({ url: event.github, label: "GitHub" });
  if (event.modelCard)
    resources.push({ url: event.modelCard, label: "Hugging Face" });
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {event.paper && (
        <cite className="w-full text-xs leading-5 text-amber-100/80">
          {event.paper}
        </cite>
      )}
      {resources.map(({ url, label }) => (
        <a
          className="source"
          key={url}
          title={label + " · " + url}
          aria-label={label + " · " + url}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {url.startsWith("https://github.com/") ? (
            <MarkGithubIcon size={16} />
          ) : (
            <>
              {label} <ArrowUpRight className="inline" size={13} />
            </>
          )}
        </a>
      ))}
    </div>
  );
}
function Close({ lang }: { lang: Language }) {
  return (
    <Dialog.Close
      className="pill w-9 text-lg"
      aria-label={copy(lang)("Close", "关闭")}
    >
      <X size={17} />
    </Dialog.Close>
  );
}
type Option = { value: string; label: string };
function Filter({
  label,
  value,
  options,
  change,
}: {
  label: string;
  value: string;
  options: Option[];
  change: (s: string) => void;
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
        className="flex h-10 min-w-0 items-center justify-between gap-2 rounded-lg border border-white/15 bg-white/4 px-2.5 text-sm hover:bg-white/9"
      >
        <Select.Value className="truncate" />
        <Select.Icon className="text-amber-200">
          <ChevronDown size={14} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          className="z-50"
          sideOffset={5}
          alignItemWithTrigger={false}
        >
          <Select.Popup className="min-w-[var(--anchor-width)] overflow-hidden rounded-xl border border-white/15 bg-[#101b24] p-1 text-sm shadow-2xl">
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
    "Date|Team|Category|Name|Milestone|Source|Second source|GitHub|Hugging Face|Paper",
    "日期|机构|类别|名称|事件|来源|补充来源|GitHub|Hugging Face|论文",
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
      ...[e.en, e.zh].map((a) =>
        [...a.labels, a.org, a.note, a.type].join(" "),
      ),
    ]
      .join(" ")
      .toLowerCase(),
  ]),
);
const choices = (field: "org" | "type", lang: Language) =>
  Array.from(
    new Map(timeline.map((e) => [e.en[field], e[lang][field]])),
    ([value, label]) => ({ value, label }),
  ).sort((a, b) => a.label.localeCompare(b.label, lang));
// Grouped announcements can launch models in two media on the same day.
function matchesCategory(e: Milestone, type: string) {
  if (!type || type === e.en.type) return true;
  if (type === "Papers")
    return (
      !!e.paper ||
      e.links.some((s) =>
        /^https:\/\/(arxiv.org|doi.org|pubmed.ncbi.nlm.nih.gov|aclanthology.org|proceedings.mlr.press|papers.nips.cc)\//.test(
          s,
        ),
      )
    );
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
  const list = useRef<HTMLDivElement>(null);
  const q = query.toLowerCase().trim();
  const filtered = timeline.filter(
    (e) =>
      open &&
      (!year ||
        (year === "early" ? e.date < "2022" : e.date.startsWith(year))) &&
      (!org || org === e.en.org) &&
      matchesCategory(e, type) &&
      searchIndex.get(e)!.includes(q),
  );
  const years = [
    { value: "early", label: tr("Before 2022", "2022 年以前") },
    ...["2022", "2023", "2024", "2025", "2026"].map((value) => ({
      value,
      label: value,
    })),
  ];
  const media = [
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
        <Dialog.Popup className="panel fixed inset-y-0 right-0 z-30 flex w-full max-w-[530px] flex-col border-l border-white/10 outline-none">
          <header className="space-y-3 px-4 pt-6 pb-3 sm:px-6">
            <div className="flex items-center gap-3">
              <Dialog.Title className="mr-auto font-serif text-2xl">
                {tr("AI timeline", "人工智能年表")}
              </Dialog.Title>
              <button className="quiet" onClick={toggleLanguage}>
                {tr("中文", "English")}
              </button>
              <Close lang={lang} />
            </div>
            <input
              type="search"
              className="h-11 w-full rounded-xl border border-white/15 bg-black/25 px-3 text-base"
              placeholder={tr(
                "Search models, people and tools",
                "搜索模型、人物和工具",
              )}
              aria-label={tr("Search", "搜索")}
              value={query}
              onChange={(e) => change(setQuery)(e.target.value)}
            />
            <div className="grid grid-cols-[1fr_1.1fr_1.2fr] gap-1.5">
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
                options={[
                  { value: "Text", label: tr("Text models", "文本模型") },
                  { value: "Papers", label: tr("Papers", "论文") },
                  ...choices("type", lang),
                ]}
                change={change(setType)}
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {media.map(([value, label]) => (
                <button
                  key={value}
                  aria-pressed={type === value}
                  className="chip"
                  onClick={() => change(setType)(type === value ? "" : value)}
                >
                  {label}
                </button>
              ))}
              <button
                className="quiet ml-auto"
                onClick={() => {
                  setQuery("");
                  setOrg("");
                  setYear("");
                  change(setType)("");
                }}
              >
                {tr("Reset", "重置")}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span role="status">
                {filtered.length} / {timeline.length} {tr("events", "条事件")}
              </span>
              <button
                className="source disabled:opacity-30"
                disabled={!filtered.length}
                onClick={() => download(filtered, lang)}
              >
                {tr("Export CSV", "导出 CSV")}{" "}
                <Download size={13} className="inline" />
              </button>
            </div>
          </header>
          <div
            ref={list}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-white/12 px-4 pb-10 sm:px-6"
          >
            {filtered.map((e) => {
              const a = e[lang];
              return (
                <article
                  key={e.id}
                  className="space-y-1.5 border-b border-white/10 py-4"
                >
                  <div className="text-xs leading-5 text-slate-400">
                    <time className="mr-3 font-mono text-amber-100/85">
                      {e.date}
                    </time>
                    {a.org} · {a.type}
                  </div>
                  <button
                    className="text-left text-base font-semibold text-[#fff7df] hover:text-teal-200"
                    onClick={() => pick(e)}
                  >
                    {e.key && (
                      <span className="text-amber-300">
                        <Sparkle
                          size={14}
                          className="mr-1 inline"
                          fill="currentColor"
                        />
                      </span>
                    )}
                    {a.labels.join(" / ")}
                  </button>
                  <p className="text-sm leading-6 text-slate-300">{a.note}</p>
                  <Sources event={e} lang={lang} />
                </article>
              );
            })}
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
          <footer className="flex items-center justify-between border-t border-white/10 px-5 text-xs text-slate-400">
            <span>{tr("Created by lencx", "作者 lencx")}</span>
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
        {a && event && (
          <Dialog.Popup className="panel fixed right-4 bottom-[max(16px,env(safe-area-inset-bottom))] z-40 max-h-[85dvh] w-[min(400px,calc(100vw-32px))] space-y-4 overflow-y-auto rounded-2xl border border-white/15 p-5 outline-none sm:right-8 sm:bottom-1/4">
            <div className="flex items-center gap-3">
              <time className="mr-auto font-mono text-sm text-amber-200">
                {event.date}
              </time>
              <button className="quiet" onClick={toggleLanguage}>
                {copy(lang)("中文", "English")}
              </button>
              <Close lang={lang} />
            </div>
            <Dialog.Title className="font-serif text-2xl text-[#fff4d7]">
              {a.labels.join(" / ")}
            </Dialog.Title>
            <p className="text-sm text-slate-400">
              {a.org} · {a.type}
            </p>
            <Dialog.Description className="text-[15px] leading-6 text-slate-200">
              {a.note}
            </Dialog.Description>
            <Sources event={event} lang={lang} />
          </Dialog.Popup>
        )}
      </Dialog.Portal>
    </Dialog.Root>
  );
}
