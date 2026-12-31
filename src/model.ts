export type Direction = "rtl" | "ltr" | "default";
export type Alignment = "left" | "center" | "right" | "default";
export type FontSize = "default" | "small" | "large" | "larger" | "largest";
export type Spacing = "default" | 0 | 6 | 12 | 18 | 24;
export type FontColor = "default" | `#${string}`;
export type FontFamily = string;
export type Format = {
  direction: Direction; alignment: Alignment; bold: boolean;
  color: FontColor; size: FontSize; family: FontFamily; spacing: Spacing;
};
export const DEFAULT: Format = {
  direction: "default", alignment: "default", bold: false,
  color: "default", size: "default", family: "default", spacing: "default"
};
export type Patch = Partial<Format>;
export type Marker = { from: number; to: number; format: Format };
export const MARKER_CLASS = "mpd-marker";
// The original direction/alignment-only span remains valid, and new fields are optional.
const markerPattern = /<span class="(mpd-marker mpd-d-(?:rtl|ltr|default) mpd-a-(?:left|center|right|default)(?: mpd-b-bold)?(?: mpd-c-[0-9a-fA-F]{6})?(?: mpd-s-(?:small|large|larger|largest))?(?: mpd-f-(?:[0-9a-fA-F]{2}){1,320})?(?: mpd-p-(?:0|6|12|18|24))?)"><\/span>/g;

// Font names are literal installed family names, not arbitrary CSS declarations.
// Encode UTF-8 in class tokens to keep Markdown/HTML attributes free of user text.
export function normalizeFamily(input: unknown):FontFamily {
  if(typeof input!=="string")return "default";
  const value=input.trim().replace(/\s+/g," ");
  if(!value||value.toLowerCase()==="default"||value.length>80||!/^[-\p{L}\p{M}\p{N} ._'()+]+$/u.test(value))return "default";
  return value;
}
export function familyHex(input:FontFamily):string {
  const value=normalizeFamily(input);
  return value==="default"?"":Array.from(new TextEncoder().encode(value),b=>b.toString(16).padStart(2,"0")).join("");
}
export function familyFromHex(hex:string):FontFamily {
  if(!/^(?:[a-f0-9]{2}){1,320}$/i.test(hex))return "default";
  try{return normalizeFamily(new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(hex.match(/../g)!,v=>parseInt(v,16))));}
  catch{return "default";}
}
export function fontFamilyCSS(input:FontFamily):string {
  const value=normalizeFamily(input);
  return value==="default"?"var(--font-text, sans-serif)":`"${value}", var(--font-text, sans-serif)`;
}
export const INLINE_MARKER_PATTERN=/<span class="(mpd-inline-marker mpd-i-(?:start(?: mpd-b-bold)?(?: mpd-c-[0-9a-fA-F]{6})?(?: mpd-s-(?:small|large|larger|largest))?(?: mpd-f-(?:[0-9a-fA-F]{2}){1,320})?|end))"><\/span>/g;

export function normalizeColor(input: string): FontColor {
  return /^#[0-9a-f]{6}$/i.test(input) ? input.toLowerCase() as FontColor : "default";
}

export function formatFromClasses(classes: Iterable<string>): Format {
  const result = {...DEFAULT};
  for (const c of classes) {
    if (/^mpd-d-(rtl|ltr|default)$/.test(c)) result.direction = c.slice(6) as Direction;
    else if (/^mpd-a-(left|center|right|default)$/.test(c)) result.alignment = c.slice(6) as Alignment;
    else if (c === "mpd-b-bold") result.bold = true;
    else if (/^mpd-c-[0-9a-f]{6}$/i.test(c)) result.color = normalizeColor("#" + c.slice(6));
    else if (/^mpd-s-(small|large|larger|largest)$/.test(c)) result.size = c.slice(6) as FontSize;
    else if (/^mpd-f-(?:[0-9a-fA-F]{2}){1,320}$/.test(c)) result.family=familyFromHex(c.slice(6));
    else if (/^mpd-p-(0|6|12|18|24)$/.test(c)) result.spacing = Number(c.slice(6)) as Spacing;
  }
  return result;
}
export function markers(text: string): Marker[] {
  return Array.from(text.matchAll(markerPattern), m => ({
    from: m.index!, to: m.index! + m[0].length,
    format: formatFromClasses(m[1].split(" "))
  }));
}
export function cleanLine(text: string): string { return text.replace(markerPattern, "").replace(INLINE_MARKER_PATTERN, ""); }
export function formatOf(text: string): Format { return markers(text)[0]?.format ?? {...DEFAULT}; }
export function sameFormat(a: Format, b: Format): boolean {
  return (Object.keys(DEFAULT) as (keyof Format)[]).every(k => a[k] === b[k]);
}
export function presentationClasses(format: Format): string[] {
  const values = [`mpd-d-${format.direction}`, `mpd-a-${format.alignment}`];
  if (format.bold) values.push("mpd-b-bold");
  if (normalizeColor(format.color) !== "default") values.push("mpd-color");
  if (format.size !== "default") values.push(`mpd-s-${format.size}`);
  if(normalizeFamily(format.family)!=="default")values.push("mpd-family");
  // Legacy spacing is deliberately no longer rendered.
  return values;
}
export function encode(format: Format): string {
  if (sameFormat(format, DEFAULT)) return "";
  const values = [MARKER_CLASS, `mpd-d-${format.direction}`, `mpd-a-${format.alignment}`];
  if (format.bold) values.push("mpd-b-bold");
  const color = normalizeColor(format.color);
  if (color !== "default") values.push(`mpd-c-${color.slice(1)}`);
  if (format.size !== "default") values.push(`mpd-s-${format.size}`);
  const family=familyHex(format.family);if(family)values.push("mpd-f-"+family);
  if (format.spacing !== "default") values.push(`mpd-p-${format.spacing}`);
  return `<span class="${values.join(" ")}"></span>`;
}

// Preserve markdown block syntax: quotes, headings, list bullets and task checkboxes.
export function prefixLength(text: string): number {
  let i = (text.match(/^[ \t]*/)?.[0].length ?? 0);
  while (i < text.length) {
    const rest = text.slice(i);
    const quote = rest.match(/^>[ \t]?/);
    if (quote) { i += quote[0].length; continue; }
    const list = rest.match(/^(?:[-+*]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/);
    if (list) { i += list[0].length; continue; }
    const heading = rest.match(/^#{1,6}[ \t]+/);
    if (heading) i += heading[0].length;
    break;
  }
  return i;
}

// Track Markdown structures where inline metadata could alter syntax.
const unquote = (line: string) => line.replace(/^[ \t]*(?:>[ \t]?)+/, "").trimStart();
const tableRule = (line: string) => {
  const s = unquote(line).trim().replace(/^\||\|$/g, "");
  return s.includes("|") && s.split("|").every(cell => /^\s*:?-{1,}:?\s*$/.test(cell));
};

export function protectedLines(lines: readonly string[]): Set<number> {
  const result = new Set<number>();
  let front = lines.length > 0 && /^\uFEFF?---[ \t]*$/.test(lines[0]);
  let fence: { char: string; count: number } | undefined;
  let math = false, html: string | undefined, comment = false, obsidianComment = false;
  for (let i = 0; i < lines.length; i++) {
    const raw = cleanLine(lines[i]);
    const nested = raw.slice(prefixLength(raw));
    const trimmed = unquote(raw).trim();
    if (front) {
      result.add(i);
      if (i > 0 && /^(---|\.\.\.)[ \t]*$/.test(raw)) front = false;
      continue;
    }
    if (fence) {
      result.add(i);
      const close = trimmed.match(/^(`{3,}|~{3,})\s*$/);
      if (close && close[1][0] === fence.char && close[1].length >= fence.count) fence = undefined;
      continue;
    }
    const open = nested.match(/^`{3,}|^~{3,}/);
    if (open) { result.add(i); fence = {char: open[0][0], count: open[0].length}; continue; }
    if (math || /^\$\$/.test(trimmed)) {
      result.add(i);
      if (math) { if (/\$\$\s*$/.test(trimmed)) math = false; }
      else if (!/^\$\$.*\$\$\s*$/.test(trimmed)) math = true;
      continue;
    }
    if (comment || trimmed.startsWith("<!--")) {
      result.add(i); comment = !trimmed.includes("-->"); continue;
    }
    if (obsidianComment || trimmed.startsWith("%%")) {
      result.add(i);
      const count = (trimmed.match(/%%/g) ?? []).length;
      if (count % 2) obsidianComment = !obsidianComment;
      continue;
    }
    if (html) {
      result.add(i);
      if (new RegExp(`</${html}\\s*>`, "i").test(trimmed)) html = undefined;
      continue;
    }
    const htmlOpen = trimmed.match(/^<(div|table|pre|script|style|section|article|details|figure|ul|ol|blockquote|p|h[1-6])(?:\s|>)/i);
    if (htmlOpen) {
      result.add(i);
      if (!new RegExp(`</${htmlOpen[1]}\\s*>`, "i").test(trimmed)) html = htmlOpen[1];
      continue;
    }
    if (/^(?: {4}|\t)/.test(raw) || /^[ \t]*<\/?[a-z][^>]*>/i.test(raw) ||
        /^\[![^\]]+\]/.test(trimmed) || /^\[[^\]]+\]:/.test(trimmed) ||
        /^\^[\w-]+$/.test(trimmed) ||
        /^(?:[-*_]\s*){3,}$/.test(trimmed)) result.add(i);
    if (/^(?:=+|-+)\s*$/.test(trimmed) && trimmed.length > 0) result.add(i);
    // Preserve actual setext heading text; the underline stays untouched.
    if (tableRule(raw)) {
      result.add(i);
      if (i > 0) result.add(i - 1);
      for (let j = i + 1; j < lines.length && cleanLine(lines[j]).includes("|") && cleanLine(lines[j]).trim(); j++) {
        result.add(j);
      }
    }
    if (/^\|.*\|\s*$/.test(trimmed)) result.add(i);
  }
  return result;
}

export interface LineChange { from: number; to: number; insert: string; }

// Only metadata changes; original text is not rewritten. This makes selection mapping
// and undo preserve content, and lets unrelated lines stay byte-for-byte identical.
export function changesForLine(text: string, absoluteFrom: number, patch: Patch): LineChange[] {
  const existing = markers(text);
  const next = { ...formatOf(text), ...patch };
  if (existing.length === 1 && sameFormat(next, existing[0].format)) return [];
  const tag = encode(next);
  if (existing.length) {
    return existing.map((m, i) => ({from: absoluteFrom + m.from, to: absoluteFrom + m.to, insert: i === 0 ? tag : ""}));
  }
  if (!tag) return [];
  const position = absoluteFrom + prefixLength(text);
  return [{from: position, to: position, insert: tag}];
}

export interface LineDocument {
  lineAt(position: number): {number: number; from: number; to: number; text: string};
}
// Endpoints at col 0 don't select that next line (normal editor behavior).
export function selectedLines(doc: LineDocument, ranges: readonly {from: number; to: number}[]): number[] {
  const numbers = new Set<number>();
  for (const range of ranges) {
    const first = doc.lineAt(range.from);
    const last = doc.lineAt(range.to);
    const end = range.to > range.from && last.from === range.to ? last.number - 1 : last.number;
    for (let n = first.number; n <= end; n++) numbers.add(n);
  }
  return Array.from(numbers).sort((a, b) => a - b);
}
