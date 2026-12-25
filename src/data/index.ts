export type Language = "en" | "zh";
export interface EventCopy {
  org: string;
  type: string;
  labels: string[];
  note: string;
}
export interface Milestone {
  id: number;
  date: string;
  key: boolean;
  links: string[];
  paper?: string;
  updates?: {
    date: string;
    en: string;
    zh: string;
    url: string;
    secondUrl?: string;
  }[];
  github?: string;
  modelCard?: string;
  en: EventCopy;
  zh: EventCopy;
}
const files = import.meta.glob<Milestone[]>("./*.json", {
  eager: true,
  import: "default",
});
export const timeline = Object.values(files)
  .flat()
  .sort((a, b) => a.date.localeCompare(b.date));
// Merging a project retires its later IDs. Other nodes keep their scene IDs.
export const eventsById = Object.fromEntries(timeline.map((e) => [e.id, e]));
export function copy(lang: Language) {
  return (en: string, zh: string) => (lang === "zh" ? zh : en);
}
