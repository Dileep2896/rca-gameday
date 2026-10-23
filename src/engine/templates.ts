import type { LogRecord } from "./types";
export function toTemplate(body: string): string {
  return body
    .replace(
      /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
      "<uuid>",
    )
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "<ip>")
    .replace(/\b(?:0x[0-9a-f]+|[0-9a-f]{12,})\b/gi, "<hex>")
    .replace(/"[^"\n]*"|'[^'\n]*'/g, "<str>")
    .replace(
      /\b\d+(?:\.\d+)?\s*(?:ns|us|µs|ms|s|sec|seconds|minutes)\b/g,
      "<duration>",
    )
    .replace(/\b\d+(?:\.\d+)?\b/g, "<num>");
}
export function stableId(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(16);
}
export interface Template {
  id: string;
  template: string;
  count: number;
  examples: string[];
  services: string[];
}
export function mineTemplates(logs: LogRecord[]): Template[] {
  const groups = new Map<string, Template>();
  for (const log of logs) {
    const template = toTemplate(log.body);
    const group = groups.get(template) ?? {
      id: `tpl-${stableId(template)}`,
      template,
      count: 0,
      examples: [],
      services: [],
    };
    group.count++;
    if (group.examples.length < 2 && !group.examples.includes(log.body))
      group.examples.push(log.body);
    if (!group.services.includes(log.service)) group.services.push(log.service);
    groups.set(template, group);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, services: g.services.sort() }))
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
}
