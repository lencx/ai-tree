import type { Milestone } from "../data";

const academic = new Set([
  "academic.oup.com",
  "aclanthology.org",
  "arxiv.org",
  "doi.org",
  "ieeexplore.ieee.org",
  "openreview.net",
  "papers.nips.cc",
  "proceedings.mlr.press",
  "proceedings.neurips.cc",
  "pubmed.ncbi.nlm.nih.gov",
  "nature.com",
  "sciencedirect.com",
]);

export function sourceKind(url: string) {
  const { hostname, pathname } = new URL(url);
  const host = hostname.replace(/^www\./, "");
  const path = pathname.toLowerCase();
  if (host === "github.com") {
    if (path.endsWith("/changelog.md")) return "changelog";
    const route = path.split("/")[3];
    if (route === "releases") return "release";
    if (route === "issues") return "issue";
    if (route === "pull") return "pull";
    if (route === "discussions") return "discussion";
    if (route === "commits" || route === "commit") return "history";
    return "github";
  }
  if (host === "huggingface.co") {
    if (path.startsWith("/blog/")) return "article";
    if (path.startsWith("/papers/")) return "paper";
    if (path.startsWith("/docs/")) return "docs";
    if (path.includes("/commits/")) return "history";
    return "huggingface";
  }
  if (path.endsWith(".pdf")) return "pdf";
  if (academic.has(host) || /\/publications?\//.test(path)) return "paper";
  if (
    /\/(changelog|updates|release-notes)(\/|$)/.test(path) ||
    path.endsWith("-release-notes")
  )
    return "changelog";
  if (
    /\/(docs|documentation)\//.test(path) ||
    host.startsWith("docs.") ||
    host === "ai.google.dev"
  )
    return "docs";
  if (host === "pypi.org" || host === "npmjs.com") return "package";
  if (
    host === "x.com" ||
    host === "news.ycombinator.com" ||
    host === "community.openai.com"
  )
    return "discussion";
  if (path === "/") return "website";
  return "article";
}
export type SourceKind = ReturnType<typeof sourceKind>;

export interface Source {
  url: string;
  address: string;
  update?: NonNullable<Milestone["updates"]>[number];
}

export function sourcesFor(event: Milestone) {
  const groups = new Map<SourceKind, Source[]>();
  const seen = new Set<string>();
  function add(url: string, update?: Source["update"]) {
    if (seen.has(url)) return;
    seen.add(url);
    const kind = sourceKind(url);
    const group = groups.get(kind) ?? [];
    group.push({
      url,
      address: url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, ""),
      update,
    });
    groups.set(kind, group);
  }
  for (const url of event.links) add(url);
  if (event.github) add(event.github);
  if (event.modelCard) add(event.modelCard);
  for (const update of event.updates ?? []) {
    add(update.url, update);
    if (update.secondUrl) add(update.secondUrl, update);
  }
  return groups;
}
