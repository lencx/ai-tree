import fs from "node:fs";
import assert from "node:assert/strict";
const root = new URL("../src/data/", import.meta.url);
const events = fs
  .readdirSync(root)
  .filter((file) => file.endsWith(".json"))
  .flatMap((file) => JSON.parse(fs.readFileSync(new URL(file, root))));
const chronological = [...events].sort((a, b) => a.date.localeCompare(b.date));
const ids = new Set();
const projects = new Map();
const names = new Map();
function registerName(label, item) {
  // Keep versions and variants such as "o3-mini". Fold release stages,
  // dated checkpoint suffixes and differences in whitespace or hyphenation.
  const key = label
    .normalize("NFKC")
    .toLowerCase()
    .replace(
      /(?:[ -](?:preview|ga|exp|paper|announcement|early access|(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])|2\d(?:0[1-9]|1[0-2]))|(?:正式版|预告|预览版?|论文))$/iu,
      "",
    )
    .replace(/[\s_‐‑–-]/gu, "");
  const prev = names.get(key);
  assert(
    !prev || prev === item,
    "Repeated name " +
      label +
      " on IDs " +
      prev?.id +
      " and " +
      item.id +
      ". Group release stages under updates.",
  );
  names.set(key, item);
}
function registerProject(key, item) {
  const owner = projects.get(key);
  assert(
    !owner || owner === item,
    "Duplicate project " + key + " — put subsequent releases in updates",
  );
  projects.set(key, item);
}
for (const item of events) {
  assert(item.date && Number.isFinite(Date.parse(item.date)));
  assert(Number.isInteger(item.id) && item.id >= 0 && !ids.has(item.id));
  ids.add(item.id);
  for (const label of [...item.en.labels, ...item.zh.labels])
    registerName(label, item);
  const project =
    item.updates ||
    ["Products", "Frameworks & agents", "Tools & protocols"].includes(
      item.en.type,
    );
  if (project) {
    if (item.github) registerProject(item.github.toLowerCase(), item);
    for (const label of item.en.labels) {
      registerProject(
        label.toLowerCase().replace(/\s+v?\d+(?:\.\d+)*$/, ""),
        item,
      );
    }
  }
  // A model announcement may precede the main release date.
  let previous = "";
  const urls = new Set(
    [...item.links, item.github, item.modelCard].filter(Boolean),
  );
  for (const update of item.updates ?? []) {
    assert(update.en && update.zh && Number.isFinite(Date.parse(update.date)));
    assert(
      update.date >= previous &&
        new URL(update.url).protocol === "https:" &&
        (!urls.has(update.url) || update.url.endsWith("/updates/")),
    );
    previous = update.date;
    urls.add(update.url);
    if (update.secondUrl) {
      assert(
        new URL(update.secondUrl).protocol === "https:" &&
          !urls.has(update.secondUrl),
      );
      urls.add(update.secondUrl);
    }
    registerProject(update.en.toLowerCase(), item);
  }
  assert(item.links.length <= 2);
  for (const [link, domain] of [
    [item.github, "github.com"],
    [item.modelCard, "huggingface.co"],
  ]) {
    if (link) {
      const url = new URL(link);
      assert.equal(url.origin, "https://" + domain);
      assert.equal(url.pathname.split("/").filter(Boolean).length, 2);
      assert(!item.links.includes(link));
    }
  }
  assert(
    item.en.labels.length && item.en.labels.length === item.zh.labels.length,
  );
  for (const locale of ["en", "zh"])
    assert(item[locale].note && item[locale].type && item[locale].org);
  assert(
    item.links.length &&
      item.links.every((s) => new URL(s).protocol === "https:"),
  );
}
console.log(events.length + " events with English and Chinese descriptions");
const quote = (s) => '"' + String(s).replaceAll('"', '""') + '"';
for (const locale of ["zh", "en"]) {
  const cn = locale === "zh";
  const table = [
    cn
      ? [
          "日期",
          "机构",
          "类别",
          "事件或型号",
          "说明",
          "重点",
          "来源",
          "补充来源",
          "GitHub",
          "Hugging Face",
          "论文",
          "相关进展",
        ]
      : [
          "Date",
          "Organization",
          "Category",
          "Event or model",
          "Milestone",
          "Highlight",
          "Source",
          "Second source",
          "GitHub",
          "Hugging Face",
          "Paper",
          "Related milestones",
        ],
  ];
  for (const e of chronological) {
    const { org, type, labels, note } = e[locale];
    table.push([
      e.date,
      org,
      type,
      labels.join(" / "),
      note,
      e.key ? "★" : "",
      e.links[0],
      e.links[1] || "",
      e.github || "",
      e.modelCard || "",
      e.paper || "",
      (e.updates ?? [])
        .map((u) =>
          [u.date, u[locale], u.url, u.secondUrl].filter(Boolean).join(" "),
        )
        .join(" | "),
    ]);
  }
  fs.writeFileSync(
    "timeline-" + locale + ".csv",
    "\uFEFF" + table.map((row) => row.map(quote).join(",")).join("\r\n"),
  );
  let md = cn
    ? "# 智慧树 · 人工智能时间线\n\n整理至 2026-12-25。序章回顾 1928 年起的研究里程碑，主线从 ChatGPT 开放研究预览开始。收录代表性模型、开放权重、工具、产品和论文。同日多条事件并列，日期沿用所引来源的记法，论文取首次提交或发表日期。开放权重的许可各有不同。★ 为重点节点。"
    : "# A Tree of Intelligence · AI timeline\n\nCompiled through 25 December 2026. The prologue traces research milestones from 1928. The main timeline starts with the ChatGPT research preview. This selection includes models, weight releases, tools, products and papers. Dates follow the linked announcements, platform logs or paper submissions. Licenses for open weights vary. A star marks selected highlights.";
  let prev = "";
  for (const [i, row] of table.slice(1).entries()) {
    const year = row[0].slice(0, 4),
      group =
        row[0] < "2022-11-30"
          ? cn
            ? "序章 · 1928–2022"
            : "Prologue · 1928–2022"
          : year;
    if (group !== prev) {
      md +=
        "\n\n## " +
        group +
        "\n\n| " +
        table[0].slice(0, 5).join(" | ") +
        " | " +
        table[0][6] +
        " |\n|---|---|---|---|---|---|";
      prev = group;
    }
    md +=
      "\n| " +
      row.slice(0, 3).join(" | ") +
      " | " +
      row[5] +
      " **" +
      row[3] +
      "**" +
      (row[10] ? " · *" + row[10] + "*" : "") +
      " | " +
      row[4] +
      " | " +
      row
        .slice(6, 10)
        .filter(Boolean)
        .map(
          (u, i) =>
            "[" +
            (u.startsWith("https://huggingface.co/")
              ? "HF"
              : u.startsWith("https://github.com/")
                ? "GitHub"
                : i + 1) +
            "](" +
            u +
            ")",
        )
        .concat(
          (chronological[i].updates ?? []).map(
            (u) =>
              "[" +
              u.date +
              " " +
              u[locale] +
              "](" +
              u.url +
              ")" +
              (u.secondUrl
                ? " · [" + (cn ? "补充来源" : "More") + "](" + u.secondUrl + ")"
                : ""),
          ),
        )
        .join(" · ") +
      " |";
  }
  fs.writeFileSync("timeline-" + locale + ".md", md + "\n");
}
