import {
  BookOpen,
  CircleDot,
  FileDown,
  FileText,
  GitCommitHorizontal,
  GitPullRequest,
  Globe,
  History,
  MessagesSquare,
  Newspaper,
  Package,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { MarkGithubIcon } from "@primer/octicons-react";
import { copy, timeline, type Language, type Milestone } from "../data";
import { sourcesFor, type SourceKind } from "./sourceKind";

const sources = new Map(timeline.map((event) => [event, sourcesFor(event)]));
export const papers = new Set(
  timeline.filter(
    (e) => e.paper || sources.get(e)!.some((s) => s.kind === "paper"),
  ),
);

const icons: Record<
  Exclude<SourceKind, "huggingface" | "github">,
  [LucideIcon, string, string]
> = {
  paper: [FileText, "Paper", "论文"],
  article: [Newspaper, "Article", "文章"],
  docs: [BookOpen, "Docs", "文档"],
  pdf: [FileDown, "PDF", "PDF"],
  issue: [CircleDot, "Issue", "议题"],
  pull: [GitPullRequest, "Pull request", "合并请求"],
  release: [Tag, "Release", "版本发布"],
  discussion: [MessagesSquare, "Discussion", "讨论"],
  history: [GitCommitHorizontal, "Commits", "提交记录"],
  changelog: [History, "Changelog", "更新日志"],
  website: [Globe, "Website", "官网"],
  package: [Package, "Package", "软件包"],
};

export function Sources({ event, lang }: { event: Milestone; lang: Language }) {
  const tr = copy(lang);
  const resources = sources.get(event)!;
  return (
    <div className="references flex flex-wrap items-center gap-x-3.5 gap-y-1">
      {event.paper && (
        <cite className="w-full text-xs leading-5 text-amber-100/80">
          {event.paper}
        </cite>
      )}
      {resources.map(({ url, kind }, index) => {
        const brand = kind === "github" || kind === "huggingface";
        const entry = brand ? null : icons[kind];
        const label = entry
          ? tr(entry[1], entry[2])
          : kind === "github"
            ? "GitHub"
            : "Hugging Face";
        const Icon = entry?.[0];
        const previous = resources
          .slice(0, index)
          .filter((r) => r.kind === kind).length;
        const title = label + " · " + url.replace(/^https:\/\/(www\.)?/, "");
        return (
          <a
            key={url}
            className="reference"
            data-kind={kind}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            title={title}
            aria-label={title}
          >
            {kind === "github" ? (
              <MarkGithubIcon size={17} aria-hidden />
            ) : kind === "huggingface" ? (
              <img src="./hf-logo.svg" width={20} height={20} alt="" />
            ) : (
              Icon && (
                <>
                  <Icon size={15} strokeWidth={1.8} aria-hidden />
                  {label}
                  {previous > 0 ? " " + (previous + 1) : ""}
                </>
              )
            )}
          </a>
        );
      })}
    </div>
  );
}
