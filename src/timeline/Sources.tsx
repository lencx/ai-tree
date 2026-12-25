import { Popover } from "@base-ui/react/popover";
import { Tooltip } from "@base-ui/react/tooltip";
import { MarkGithubIcon } from "@primer/octicons-react";
import {
  ArrowUpRight,
  BookMarked,
  BookOpenText,
  CircleDot,
  GitCommitHorizontal,
  GitPullRequest,
  Globe,
  GraduationCap,
  History,
  MessagesSquare,
  Package,
  Tag,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { copy, timeline, type Language, type Milestone } from "../data";
import { sourcesFor, type Source, type SourceKind } from "./sourceKind";

const sources = new Map(timeline.map((event) => [event, sourcesFor(event)]));
export const papers = new Set(
  timeline.filter(
    (e) =>
      e.paper ||
      sources.get(e)!.has("paper") ||
      e.links.some((url) => url.includes("/publications/")),
  ),
);

const icons: Record<SourceKind, [LucideIcon | null, string, string]> = {
  paper: [GraduationCap, "Research paper", "学术论文"],
  article: [BookOpenText, "Article", "文章"],
  docs: [BookMarked, "Documentation", "文档"],
  pdf: [null, "PDF document", "PDF 文档"],
  github: [null, "GitHub repository", "GitHub 仓库"],
  huggingface: [null, "Hugging Face model card", "Hugging Face 模型卡"],
  issue: [CircleDot, "Issue", "议题"],
  pull: [GitPullRequest, "Pull request", "合并请求"],
  release: [Tag, "Release", "版本发布"],
  discussion: [MessagesSquare, "Discussion", "讨论"],
  history: [GitCommitHorizontal, "Commits", "提交记录"],
  changelog: [History, "Changelog", "更新日志"],
  website: [Globe, "Website", "官网"],
  package: [Package, "Package", "软件包"],
};

function SourceIcon({ kind }: { kind: SourceKind }) {
  if (kind === "github") return <MarkGithubIcon size={18} aria-hidden />;
  if (kind === "huggingface")
    return <img src="./hf-logo.svg" width={21} height={21} alt="" />;
  if (kind === "pdf")
    return (
      <svg width="22" height="23" viewBox="0 0 24 25" aria-hidden>
        <path
          fill="#ff625f"
          d="M5 1h10l6 6v15a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Z"
        />
        <path fill="#ffc6b9" d="M15 1v4a2 2 0 0 0 2 2h4Z" />
        <rect x=".5" y="9" width="23" height="12" rx="2" fill="#d93741" />
        <path
          fill="none"
          stroke="#fff"
          strokeWidth="1.55"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 18v-6h2a1.7 1.7 0 0 1 0 3.4H4M10 12v6h1.4Q14 18 14 15t-2.6-3ZM17 18v-6h3.2M17 15h2.6"
        />
      </svg>
    );
  const Icon = icons[kind][0]!;
  return (
    <Icon
      size={kind === "article" || kind === "paper" ? 21 : 18}
      fill={kind === "article" ? "#54c6b729" : "none"}
      strokeWidth={1.85}
      aria-hidden
    />
  );
}

interface Tip {
  label: string;
  title: string;
  address: string;
}

// One floating tooltip per dialog, shared by all of its icon links.
export function SourceTooltips({ children }: { children: ReactNode }) {
  return (
    <Tooltip.Root<Tip>>
      {({ payload }) => (
        <>
          {children}
          <Tooltip.Portal>
            <Tooltip.Positioner
              className="source-positioner"
              side="bottom"
              align="start"
              sideOffset={7}
              collisionPadding={12}
            >
              <Tooltip.Popup role="tooltip" className="source-popup">
                {payload && (
                  <>
                    <span className="source-label">{payload.label}</span>
                    <strong>{payload.title}</strong>
                    <span className="source-url">{payload.address}</span>
                  </>
                )}
              </Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </>
      )}
    </Tooltip.Root>
  );
}

function describe(
  source: Source,
  kind: SourceKind,
  event: Milestone,
  lang: Language,
) {
  if (source.update) return source.update[lang];
  if (kind === "paper" && event.paper) return event.paper;
  if (kind === "github" || kind === "huggingface")
    return new URL(source.url).pathname.slice(1);
  if (kind === "pdf") {
    const file = new URL(source.url).pathname.split("/").pop();
    if (file) return file.replaceAll("_", " ");
  }
  return event[lang].labels.join(" / ") + " · " + event[lang].org;
}

export function Sources({ event, lang }: { event: Milestone; lang: Language }) {
  const tr = copy(lang);
  return (
    <div className="references" role="group" aria-label={tr("Sources", "来源")}>
      {Array.from(sources.get(event)!, ([kind, group]) => {
        const [, en, zh] = icons[kind];
        const label = tr(en, zh);
        const first = group[0];
        if (group.length === 1) {
          const tip = {
            label: first.update ? label + " · " + first.update.date : label,
            title: describe(first, kind, event, lang),
            address: first.address,
          };
          return (
            <Tooltip.Trigger
              key={kind}
              delay={160}
              payload={tip}
              className="reference"
              data-kind={kind}
              aria-label={[tip.label, tip.title, tip.address].join(" · ")}
              render={
                <a href={first.url} target="_blank" rel="noopener noreferrer" />
              }
            >
              <SourceIcon kind={kind} />
            </Tooltip.Trigger>
          );
        }
        // A group contains real links. A popover makes those destinations
        // available to keyboard and touch users as well as on hover.
        const summary =
          label +
          " · " +
          tr(group.length + " sources", group.length + " 个来源");
        return (
          <Popover.Root key={kind}>
            <Popover.Trigger
              className="reference source-group"
              data-kind={kind}
              aria-label={summary}
              openOnHover
              delay={160}
              closeDelay={130}
            >
              <SourceIcon kind={kind} />
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner
                className="source-positioner"
                side="bottom"
                align="start"
                sideOffset={7}
                collisionPadding={12}
              >
                <Popover.Popup className="source-popup source-options">
                  <Popover.Title className="source-label">
                    {summary}
                  </Popover.Title>
                  {group.map((s) => (
                    <a
                      key={s.url}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <strong>
                        {describe(s, kind, event, lang)}
                        <ArrowUpRight size={13} aria-hidden />
                      </strong>
                      <span className="source-url">
                        {s.update
                          ? s.update.date + " · " + new URL(s.url).hostname
                          : s.address}
                      </span>
                    </a>
                  ))}
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        );
      })}
    </div>
  );
}
