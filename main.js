"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key2 of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key2) && key2 !== except)
        __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => ManualParagraphDirection
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");
var import_view2 = require("@codemirror/view");

// src/model.ts
var DEFAULT = {
  direction: "default",
  alignment: "default",
  bold: false,
  color: "default",
  size: "default",
  family: "default",
  spacing: "default"
};
var MARKER_CLASS = "mpd-marker";
var markerPattern = /<span class="(mpd-marker mpd-d-(?:rtl|ltr|default) mpd-a-(?:left|center|right|default)(?: mpd-b-bold)?(?: mpd-c-[0-9a-fA-F]{6})?(?: mpd-s-(?:small|large|larger|largest))?(?: mpd-f-(?:[0-9a-fA-F]{2}){1,320})?(?: mpd-p-(?:0|6|12|18|24))?)"><\/span>/g;
function normalizeFamily(input) {
  if (typeof input !== "string") return "default";
  const value = input.trim().replace(/\s+/g, " ");
  if (!value || value.toLowerCase() === "default" || value.length > 80 || !/^[-\p{L}\p{M}\p{N} ._'()+]+$/u.test(value)) return "default";
  return value;
}
function familyHex(input) {
  const value = normalizeFamily(input);
  return value === "default" ? "" : Array.from(new TextEncoder().encode(value), (b) => b.toString(16).padStart(2, "0")).join("");
}
function familyFromHex(hex) {
  if (!/^(?:[a-f0-9]{2}){1,320}$/i.test(hex)) return "default";
  try {
    return normalizeFamily(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(hex.match(/../g), (v) => parseInt(v, 16))));
  } catch {
    return "default";
  }
}
function fontFamilyCSS(input) {
  const value = normalizeFamily(input);
  return value === "default" ? "var(--font-text, sans-serif)" : `"${value}", var(--font-text, sans-serif)`;
}
var INLINE_MARKER_PATTERN = /<span class="(mpd-inline-marker mpd-i-(?:start(?: mpd-b-bold)?(?: mpd-c-[0-9a-fA-F]{6})?(?: mpd-s-(?:small|large|larger|largest))?(?: mpd-f-(?:[0-9a-fA-F]{2}){1,320})?|end))"><\/span>/g;
function normalizeColor(input) {
  return /^#[0-9a-f]{6}$/i.test(input) ? input.toLowerCase() : "default";
}
function formatFromClasses(classes) {
  const result = { ...DEFAULT };
  for (const c of classes) {
    if (/^mpd-d-(rtl|ltr|default)$/.test(c)) result.direction = c.slice(6);
    else if (/^mpd-a-(left|center|right|default)$/.test(c)) result.alignment = c.slice(6);
    else if (c === "mpd-b-bold") result.bold = true;
    else if (/^mpd-c-[0-9a-f]{6}$/i.test(c)) result.color = normalizeColor("#" + c.slice(6));
    else if (/^mpd-s-(small|large|larger|largest)$/.test(c)) result.size = c.slice(6);
    else if (/^mpd-f-(?:[0-9a-fA-F]{2}){1,320}$/.test(c)) result.family = familyFromHex(c.slice(6));
    else if (/^mpd-p-(0|6|12|18|24)$/.test(c)) result.spacing = Number(c.slice(6));
  }
  return result;
}
function markers(text) {
  return Array.from(text.matchAll(markerPattern), (m) => ({
    from: m.index,
    to: m.index + m[0].length,
    format: formatFromClasses(m[1].split(" "))
  }));
}
function cleanLine(text) {
  return text.replace(markerPattern, "").replace(INLINE_MARKER_PATTERN, "");
}
function formatOf(text) {
  return markers(text)[0]?.format ?? { ...DEFAULT };
}
function sameFormat(a, b) {
  return Object.keys(DEFAULT).every((k) => a[k] === b[k]);
}
function presentationClasses(format) {
  const values = [`mpd-d-${format.direction}`, `mpd-a-${format.alignment}`];
  if (format.bold) values.push("mpd-b-bold");
  if (normalizeColor(format.color) !== "default") values.push("mpd-color");
  if (format.size !== "default") values.push(`mpd-s-${format.size}`);
  if (normalizeFamily(format.family) !== "default") values.push("mpd-family");
  return values;
}
function encode(format) {
  if (sameFormat(format, DEFAULT)) return "";
  const values = [MARKER_CLASS, `mpd-d-${format.direction}`, `mpd-a-${format.alignment}`];
  if (format.bold) values.push("mpd-b-bold");
  const color = normalizeColor(format.color);
  if (color !== "default") values.push(`mpd-c-${color.slice(1)}`);
  if (format.size !== "default") values.push(`mpd-s-${format.size}`);
  const family = familyHex(format.family);
  if (family) values.push("mpd-f-" + family);
  if (format.spacing !== "default") values.push(`mpd-p-${format.spacing}`);
  return `<span class="${values.join(" ")}"></span>`;
}
function prefixLength(text) {
  let i = text.match(/^[ \t]*/)?.[0].length ?? 0;
  while (i < text.length) {
    const rest = text.slice(i);
    const quote = rest.match(/^>[ \t]?/);
    if (quote) {
      i += quote[0].length;
      continue;
    }
    const list = rest.match(/^(?:[-+*]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/);
    if (list) {
      i += list[0].length;
      continue;
    }
    const heading = rest.match(/^#{1,6}[ \t]+/);
    if (heading) i += heading[0].length;
    break;
  }
  return i;
}
var unquote = (line) => line.replace(/^[ \t]*(?:>[ \t]?)+/, "").trimStart();
var tableRule = (line) => {
  const s = unquote(line).trim().replace(/^\||\|$/g, "");
  return s.includes("|") && s.split("|").every((cell) => /^\s*:?-{1,}:?\s*$/.test(cell));
};
function protectedLines(lines) {
  const result = /* @__PURE__ */ new Set();
  let front = lines.length > 0 && /^\uFEFF?---[ \t]*$/.test(lines[0]);
  let fence;
  let math = false, html, comment = false, obsidianComment = false;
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
      if (close && close[1][0] === fence.char && close[1].length >= fence.count) fence = void 0;
      continue;
    }
    const open = nested.match(/^`{3,}|^~{3,}/);
    if (open) {
      result.add(i);
      fence = { char: open[0][0], count: open[0].length };
      continue;
    }
    if (math || /^\$\$/.test(trimmed)) {
      result.add(i);
      if (math) {
        if (/\$\$\s*$/.test(trimmed)) math = false;
      } else if (!/^\$\$.*\$\$\s*$/.test(trimmed)) math = true;
      continue;
    }
    if (comment || trimmed.startsWith("<!--")) {
      result.add(i);
      comment = !trimmed.includes("-->");
      continue;
    }
    if (obsidianComment || trimmed.startsWith("%%")) {
      result.add(i);
      const count = (trimmed.match(/%%/g) ?? []).length;
      if (count % 2) obsidianComment = !obsidianComment;
      continue;
    }
    if (html) {
      result.add(i);
      if (new RegExp(`</${html}\\s*>`, "i").test(trimmed)) html = void 0;
      continue;
    }
    const htmlOpen = trimmed.match(/^<(div|table|pre|script|style|section|article|details|figure|ul|ol|blockquote|p|h[1-6])(?:\s|>)/i);
    if (htmlOpen) {
      result.add(i);
      if (!new RegExp(`</${htmlOpen[1]}\\s*>`, "i").test(trimmed)) html = htmlOpen[1];
      continue;
    }
    if (/^(?: {4}|\t)/.test(raw) || /^[ \t]*<\/?[a-z][^>]*>/i.test(raw) || /^\[![^\]]+\]/.test(trimmed) || /^\[[^\]]+\]:/.test(trimmed) || /^\^[\w-]+$/.test(trimmed) || /^(?:[-*_]\s*){3,}$/.test(trimmed)) result.add(i);
    if (/^(?:=+|-+)\s*$/.test(trimmed) && trimmed.length > 0) result.add(i);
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
function changesForLine(text, absoluteFrom, patch) {
  const existing = markers(text);
  const next = { ...formatOf(text), ...patch };
  if (existing.length === 1 && sameFormat(next, existing[0].format)) return [];
  const tag = encode(next);
  if (existing.length) {
    return existing.map((m, i) => ({ from: absoluteFrom + m.from, to: absoluteFrom + m.to, insert: i === 0 ? tag : "" }));
  }
  if (!tag) return [];
  const position = absoluteFrom + prefixLength(text);
  return [{ from: position, to: position, insert: tag }];
}
function selectedLines(doc, ranges) {
  const numbers = /* @__PURE__ */ new Set();
  for (const range of ranges) {
    const first = doc.lineAt(range.from);
    const last = doc.lineAt(range.to);
    const end = range.to > range.from && last.from === range.to ? last.number - 1 : last.number;
    for (let n = first.number; n <= end; n++) numbers.add(n);
  }
  return Array.from(numbers).sort((a, b) => a - b);
}

// src/inline.ts
var DEFAULT_INLINE = { bold: false, color: "default", size: "default", family: "default" };
var INLINE_END = '<span class="mpd-inline-marker mpd-i-end"></span>';
var inlinePattern = INLINE_MARKER_PATTERN;
var styleOf = (format) => ({ bold: format.bold, color: format.color, size: format.size, family: format.family });
var sameStyle = (a, b) => a.bold === b.bold && a.color === b.color && a.size === b.size && a.family === b.family;
function inlineStart(style) {
  const c = ["mpd-inline-marker", "mpd-i-start"];
  if (style.bold) c.push("mpd-b-bold");
  const color = normalizeColor(style.color);
  if (color !== "default") c.push("mpd-c-" + color.slice(1));
  if (style.size !== "default") c.push("mpd-s-" + style.size);
  const family = familyHex(style.family);
  if (family) c.push("mpd-f-" + family);
  return `<span class="${c.join(" ")}"></span>`;
}
function inlineTokens(text) {
  return Array.from(text.matchAll(inlinePattern), (m) => ({
    from: m.index,
    to: m.index + m[0].length,
    start: m[1].includes("mpd-i-start"),
    style: styleOf(formatFromClasses(m[1].split(" ")))
  }));
}
function parseInlineLine(raw) {
  const inlines = inlineTokens(raw), old = markers(raw);
  const matched = /* @__PURE__ */ new Set(), pending = [];
  for (const token of inlines) {
    if (token.start) pending.push(token);
    else if (pending.length) {
      const start = pending.pop();
      matched.add(start.from);
      matched.add(token.from);
    }
  }
  const tokens = [
    ...inlines.map((t) => ({ ...t, kind: "inline" })),
    ...old.map((t) => ({ from: t.from, to: t.to, kind: "line", start: false, style: DEFAULT_INLINE }))
  ].sort((a, b) => a.from - b.from);
  let plain = "", rawPos = 0, style = styleOf(formatOf(raw));
  const stack = [];
  const runs = [];
  const rawToPlain = new Array(raw.length + 1);
  const earliest = [], latest = [];
  const record = (r, p) => {
    rawToPlain[r] = p;
    if (earliest[p] === void 0) earliest[p] = r;
    latest[p] = r;
  };
  const append = (end) => {
    if (end <= rawPos) return;
    const p = plain.length, text = raw.slice(rawPos, end);
    for (let i = 0; i <= text.length; i++) record(rawPos + i, p + i);
    plain += text;
    runs.push({ from: p, to: plain.length, style: { ...style } });
    rawPos = end;
  };
  for (const token of tokens) {
    if (token.from < rawPos) continue;
    append(token.from);
    for (let i = token.from; i <= token.to; i++) record(i, plain.length);
    rawPos = token.to;
    if (token.kind === "inline" && matched.has(token.from)) {
      if (token.start) {
        stack.push(style);
        style = { ...token.style };
      } else if (stack.length) style = stack.pop();
      else style = styleOf(formatOf(raw));
    }
  }
  append(raw.length);
  record(raw.length, plain.length);
  const lineFormat = formatOf(raw);
  return {
    plain,
    runs,
    rawToPlain,
    earliest,
    latest,
    lineFormat,
    inlines,
    // A mismatched marker is possible after manually editing or splitting a formatted line.
    balanced: inlines.reduce((depth, t) => !t.start && depth <= 0 ? -999 : depth + (t.start ? 1 : -1), 0) === 0
  };
}
function merge(ranges) {
  const result = [];
  for (const r of ranges.filter((r2) => r2.to > r2.from).sort((a, b) => a.from - b.from)) {
    const last = result.at(-1);
    if (last && r.from <= last.to) last.to = Math.max(last.to, r.to);
    else result.push({ ...r });
  }
  return result;
}
function subtract(ranges, blocked) {
  let out = merge(ranges);
  for (const b of blocked) out = out.flatMap((r) => b.to <= r.from || b.from >= r.to ? [r] : [
    { from: r.from, to: Math.min(r.to, b.from) },
    { from: Math.max(r.from, b.to), to: r.to }
  ].filter((x) => x.to > x.from));
  return out;
}
function blockedRanges(plain) {
  const checks = [
    /(`+)[^\n]*?\1/g,
    // inline code
    /!?\[\[[^\n]*?\]\]/g,
    // Obsidian wiki links and embeds
    /!?\[[^\]\n]*\]\([^\n]*?\)/g,
    // links & images
    /<[^>\n]+>/g,
    // existing HTML/autolinks
    /\$[^$\n]+\$/g,
    // inline LaTeX
    /%%[^\n]*?%%/g,
    /(?:https?:\/\/|www\.)[^\s<>]+/g,
    // bare URLs
    /\\[^\n]/g,
    // escaped characters
    /&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]+);/gi,
    // HTML entities
    /\s\^[\w-]+\s*$/g
    // Obsidian block ID
  ];
  const blocked = checks.flatMap((re) => Array.from(plain.matchAll(re), (m) => ({ from: m.index, to: m.index + m[0].length })));
  for (const m of plain.matchAll(/(\*{1,3}|_{1,3}|~~|==)(?=\S)(.+?)(?<=\S)\1/g)) {
    const from = m.index, delimiter = m[1], end = from + m[0].length;
    if (delimiter.startsWith("_") && (/\w/.test(plain[from - 1] ?? "") || /\w/.test(plain[end] ?? ""))) continue;
    blocked.push({ from, to: from + delimiter.length }, { from: end - delimiter.length, to: end });
  }
  const suffix = syntaxSuffixStart(plain);
  if (suffix < plain.length) blocked.push({ from: suffix, to: plain.length });
  return merge(blocked);
}
function syntaxSuffixStart(plain) {
  let start = plain.length;
  const trailing = plain.match(/\s+$/);
  if (trailing) start = Math.min(start, trailing.index);
  if (/^\s*(?:>\s*)*#{1,6}\s/.test(plain)) {
    const closing = plain.match(/\s+#+\s*$/);
    if (closing) start = Math.min(start, closing.index);
  }
  const hardBreak = plain.match(/\\$/);
  if (hardBreak) start = Math.min(start, hardBreak.index);
  const blockId = plain.match(/\s+\^[\w-]+\s*$/);
  if (blockId) start = Math.min(start, blockId.index);
  return start;
}
function safeSelections(parsed, rawSelections) {
  const prefix = prefixLength(parsed.plain);
  const mapped = rawSelections.map((r) => ({
    from: Math.max(prefix, parsed.rawToPlain[Math.max(0, Math.min(r.from, parsed.rawToPlain.length - 1))] ?? 0),
    to: parsed.rawToPlain[Math.max(0, Math.min(r.to, parsed.rawToPlain.length - 1))] ?? 0
  }));
  return subtract(mapped, blockedRanges(parsed.plain));
}
function stylesIn(parsed, ranges) {
  return parsed.runs.filter((run) => ranges.some((r) => r.from < run.to && r.to > run.from)).map((r) => r.style);
}
function inlineAttributes(style) {
  const classes = ["mpd-inline-text"];
  if (style.bold) classes.push("mpd-inline-bold");
  if (style.color !== "default") classes.push("mpd-inline-color");
  if (style.size !== "default") classes.push(`mpd-inline-size-${style.size}`);
  if (normalizeFamily(style.family) !== "default") classes.push("mpd-inline-family");
  const attrs = { class: classes.join(" ") };
  const color = normalizeColor(style.color);
  const declarations = [];
  if (color !== "default") declarations.push(`--mpd-inline-color: ${color}`);
  if (normalizeFamily(style.family) !== "default") declarations.push(`--mpd-inline-family: ${fontFamilyCSS(style.family)}`);
  if (declarations.length) attrs.style = declarations.join("; ");
  return attrs;
}
function patchRuns(parsed, ranges, patch) {
  const suffix = syntaxSuffixStart(parsed.plain);
  const boundaries = /* @__PURE__ */ new Set([0, parsed.plain.length, prefixLength(parsed.plain), suffix]);
  for (const run of parsed.runs) {
    boundaries.add(run.from);
    boundaries.add(run.to);
  }
  for (const r of ranges) {
    boundaries.add(r.from);
    boundaries.add(r.to);
  }
  const positions = [...boundaries].sort((a, b) => a - b);
  const out = [];
  const prefix = prefixLength(parsed.plain);
  let j = 0, k = 0;
  for (let i = 1; i < positions.length; i++) {
    const from = positions[i - 1], to = positions[i];
    if (to <= from) continue;
    while (j < parsed.runs.length - 1 && parsed.runs[j].to <= from) j++;
    while (k < ranges.length && ranges[k].to <= from) k++;
    let style = from < prefix || from >= suffix ? { ...DEFAULT_INLINE } : { ...parsed.runs[j]?.style ?? DEFAULT_INLINE };
    if (from < suffix && k < ranges.length && ranges[k].from <= from && ranges[k].to >= to) style = { ...style, ...patch };
    const previous = out.at(-1);
    if (previous && previous.to === from && sameStyle(previous.style, style) && from !== prefix) previous.to = to;
    else out.push({ from, to, style });
  }
  return out;
}
function renderPatchedLine(parsed, ranges, patch) {
  const runs = patchRuns(parsed, ranges, patch);
  const prefix = prefixLength(parsed.plain);
  const para = encode({ ...parsed.lineFormat, bold: false, color: "default", size: "default", family: "default", spacing: "default" });
  let result = "", lineMarkerWritten = false;
  for (const run of runs) {
    if (!lineMarkerWritten && run.from >= prefix) {
      result += para;
      lineMarkerWritten = true;
    }
    const text = parsed.plain.slice(run.from, run.to);
    if (sameStyle(run.style, DEFAULT_INLINE) || !text) {
      result += text;
      continue;
    }
    result += inlineStart(run.style) + text + INLINE_END;
  }
  if (!lineMarkerWritten) result += para;
  return result;
}

// src/reading.ts
var blockSelector = "p,h1,h2,h3,h4,h5,h6,li,dt,dd,td,th,div.callout-title-inner";
var nestedBlockSelector = "p,h1,h2,h3,h4,h5,h6,ul,ol,li,table,blockquote,pre,div,section,hr";
function point(node, offset) {
  return { node, offset };
}
function adjacent(node) {
  const parent = node.parentNode;
  const i = Array.prototype.indexOf.call(parent.childNodes, node);
  return { before: point(parent, i), after: point(parent, i + 1) };
}
function apply(el, format) {
  el.classList.add("mpd-reading-formatted", ...presentationClasses(format));
  if (format.direction !== "default") el.setAttribute("dir", format.direction);
  const color = normalizeColor(format.color);
  if (color !== "default") el.style.setProperty("--mpd-text-color", color);
  if (normalizeFamily(format.family) !== "default") el.style.setProperty("--mpd-text-family", fontFamilyCSS(format.family));
}
function locateLine(block, marker) {
  let start = point(block, 0);
  let end = point(block, block.childNodes.length);
  let found = false, ended = false, boundaries = 0;
  function boundary(b) {
    boundaries++;
    if (!found) start = b.after;
    else if (!ended) {
      end = b.before;
      ended = true;
    }
  }
  function visit(node) {
    if (node === marker) {
      found = true;
      return;
    }
    if (node.nodeType === 3) {
      const text = node.textContent ?? "";
      for (let i = 0; i < text.length; i++) {
        if (text[i] === "\n") boundary({ before: point(node, i), after: point(node, i + 1) });
      }
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node;
    if (el !== block && (el.matches("br") || el.matches(nestedBlockSelector))) {
      if (!el.contains(marker)) {
        boundary(adjacent(el));
        return;
      }
    }
    Array.from(node.childNodes).forEach(visit);
  }
  visit(block);
  return { start, end, found, boundaries };
}
function formatReadingView(root) {
  const list = Array.from(root.querySelectorAll(`span.${MARKER_CLASS}`));
  for (const marker of list) {
    if (!root.contains(marker) || marker.closest("pre,code")) continue;
    const block = marker.closest(blockSelector);
    if (!block || !root.contains(block) && block !== root) continue;
    const format = formatFromClasses(marker.classList);
    const { start, end, found, boundaries } = locateLine(block, marker);
    if (!found) continue;
    if (!boundaries) {
      apply(block, format);
      block.querySelectorAll(`span.${MARKER_CLASS}`).forEach((m) => m.remove());
      continue;
    }
    const range = root.ownerDocument.createRange();
    try {
      range.setStart(start.node, start.offset);
      range.setEnd(end.node, end.offset);
      if (range.collapsed) {
        marker.remove();
        continue;
      }
      const wrapper = root.ownerDocument.createElement("span");
      wrapper.className = "mpd-reading-line";
      apply(wrapper, format);
      wrapper.appendChild(range.extractContents());
      wrapper.querySelectorAll(`span.${MARKER_CLASS}`).forEach((m) => m.remove());
      range.insertNode(wrapper);
    } catch {
      continue;
    }
  }
  formatInlineReadingView(root);
}
function formatInlineReadingView(root) {
  const markers2 = Array.from(root.querySelectorAll("span.mpd-inline-marker"));
  const pending = [];
  const pairs = [];
  for (const marker of markers2) {
    if (marker.closest("pre,code")) continue;
    if (marker.classList.contains("mpd-i-start")) pending.push(marker);
    else if (marker.classList.contains("mpd-i-end") && pending.length) pairs.push({ start: pending.pop(), end: marker });
  }
  const container = (node) => node.closest(".mpd-reading-line," + blockSelector);
  for (const { start, end } of pairs) {
    if (!root.contains(start) || !root.contains(end) || !container(start) || container(start) !== container(end)) continue;
    const range = root.ownerDocument.createRange();
    try {
      range.setStartAfter(start);
      range.setEndBefore(end);
      const fragment = range.cloneContents();
      if (fragment.textContent?.includes("\n") || fragment.querySelector("br,p,ul,ol,div,pre")) continue;
      const wrapper = root.ownerDocument.createElement("span");
      const attrs = inlineAttributes(styleOf(formatFromClasses(start.classList)));
      for (const [key2, value] of Object.entries(attrs)) wrapper.setAttribute(key2, value);
      wrapper.append(range.extractContents());
      range.insertNode(wrapper);
    } catch {
      continue;
    }
  }
  for (const marker of markers2) if (root.contains(marker) && !marker.closest("pre,code")) marker.remove();
}

// src/editor-format.ts
var import_state = require("@codemirror/state");
function applyFormat(view, patch) {
  const state = view.state;
  const doc = state.doc;
  const selected = selectedLines(doc, state.selection.ranges);
  const lines = Array.from({ length: doc.lines }, (_, i) => doc.line(i + 1).text);
  const protectedSet = protectedLines(lines);
  const changes = [];
  let changed = 0, skipped = 0;
  for (const n of selected) {
    const line = doc.line(n);
    const removing = Object.keys(patch).every((key2) => patch[key2] === DEFAULT[key2]);
    if (!removing && (protectedSet.has(n - 1) || !cleanLine(line.text).trim())) {
      skipped++;
      continue;
    }
    const edits = changesForLine(line.text, line.from, patch);
    if (edits.length) {
      changed++;
      changes.push(...edits);
    }
  }
  if (changes.length) {
    const changeSet = state.changes(changes);
    const mapped = state.selection.ranges.map((r) => {
      if (r.empty) return import_state.EditorSelection.cursor(changeSet.mapPos(r.head, 1));
      const low = changeSet.mapPos(r.from, -1);
      const high = changeSet.mapPos(r.to, 1);
      return r.anchor <= r.head ? import_state.EditorSelection.range(low, high) : import_state.EditorSelection.range(high, low);
    });
    view.dispatch({
      changes: changeSet,
      selection: import_state.EditorSelection.create(mapped, state.selection.mainIndex),
      userEvent: "input.mpd-format"
    });
  }
  return { changed, skipped };
}

// src/inline-editor.ts
var import_state2 = require("@codemirror/state");
function selectedEntries(view) {
  const state = view.state, doc = state.doc;
  const entries = [];
  const ranges = state.selection.ranges.filter((r) => !r.empty);
  for (const n of selectedLines(doc, ranges)) {
    const line = doc.line(n);
    const local = ranges.filter((r) => r.from < line.to && r.to > line.from).map((r) => ({ from: Math.max(0, r.from - line.from), to: Math.min(line.length, r.to - line.from) }));
    if (!local.length) continue;
    entries.push({ number: n, from: line.from, to: line.to, raw: line.text, parsed: parseInlineLine(line.text), local });
  }
  return entries;
}
function selectedTextFormats(view) {
  return selectedEntries(view).flatMap((entry) => stylesIn(entry.parsed, safeSelections(entry.parsed, entry.local)).map((style) => ({ ...DEFAULT, ...style })));
}
function applyTextFormat(view, patch) {
  const state = view.state, doc = state.doc;
  const entries = selectedEntries(view);
  if (!entries.length) return { changed: 0, skipped: 0, empty: true };
  const protectedSet = protectedLines(Array.from({ length: doc.lines }, (_, i) => doc.line(i + 1).text));
  const changedEntries = /* @__PURE__ */ new Map();
  const changes = [];
  let skipped = 0;
  for (const entry of entries) {
    if (protectedSet.has(entry.number - 1)) {
      skipped++;
      continue;
    }
    const selected = safeSelections(entry.parsed, entry.local);
    if (!selected.length) {
      skipped++;
      continue;
    }
    const before = stylesIn(entry.parsed, selected);
    if (entry.parsed.balanced && before.every((style) => Object.entries(patch).every(([key2, value]) => style[key2] === value))) continue;
    const rewritten = renderPatchedLine(entry.parsed, selected, patch);
    if (rewritten === entry.raw) continue;
    changedEntries.set(entry.number, { old: entry.parsed, new: parseInlineLine(rewritten), from: entry.from });
    changes.push({ from: entry.from, to: entry.to, insert: rewritten });
  }
  if (changes.length) {
    const changeSet = state.changes(changes);
    const map = (p, side) => {
      const line = doc.lineAt(p), entry = changedEntries.get(line.number);
      if (!entry) return changeSet.mapPos(p, side === "end" ? -1 : 1);
      const logical = entry.old.rawToPlain[p - line.from];
      const offset = side === "end" ? entry.new.earliest[logical] : entry.new.latest[logical];
      return changeSet.mapPos(entry.from, -1) + (offset ?? 0);
    };
    const selections = state.selection.ranges.map((r) => {
      if (r.empty) return import_state2.EditorSelection.cursor(map(r.head, "caret"));
      const start = map(r.from, "start"), end = map(r.to, "end");
      const low = Math.min(start, end), high = Math.max(start, end);
      return r.anchor <= r.head ? import_state2.EditorSelection.range(low, high) : import_state2.EditorSelection.range(high, low);
    });
    view.dispatch({ changes: changeSet, selection: import_state2.EditorSelection.create(selections, state.selection.mainIndex), userEvent: "input.mpd-text-format" });
  }
  return { changed: changes.length, skipped, empty: false };
}

// src/decorations.ts
var import_view = require("@codemirror/view");
var DirectionDecorations = class {
  constructor(view) {
    this.decorations = import_view.Decoration.none;
    this.hidden = import_view.Decoration.none;
    this.rebuild(view);
  }
  update(update) {
    if (update.docChanged || update.viewportChanged) this.rebuild(update.view);
  }
  rebuild(view) {
    const lineDecor = [], hidden = [], inlineDecor = [];
    const seen = /* @__PURE__ */ new Set();
    const doc = view.state.doc;
    for (const range of view.visibleRanges) {
      let from = doc.lineAt(range.from).number, to = doc.lineAt(range.to).number;
      for (let n = from; n <= to; n++) {
        if (seen.has(n)) continue;
        seen.add(n);
        const line = doc.line(n), found = markers(line.text);
        if (found.length) {
          const format = found[0].format;
          const attributes = {
            class: `mpd-line ${presentationClasses(format).join(" ")}`
          };
          if (format.direction !== "default") attributes.dir = format.direction;
          const color = normalizeColor(format.color);
          const css = [];
          if (color !== "default") css.push(`--mpd-text-color: ${color}`);
          if (normalizeFamily(format.family) !== "default") css.push(`--mpd-text-family: ${fontFamilyCSS(format.family)}`);
          if (css.length) attributes.style = css.join("; ");
          lineDecor.push(import_view.Decoration.line({ attributes }).range(line.from));
          for (const marker of found) {
            hidden.push(import_view.Decoration.replace({ inclusive: false }).range(line.from + marker.from, line.from + marker.to));
          }
        }
        const tokens = inlineTokens(line.text);
        if (tokens.length) {
          const parsed = parseInlineLine(line.text);
          for (const token of tokens) hidden.push(import_view.Decoration.replace({ inclusive: false }).range(line.from + token.from, line.from + token.to));
          for (const run of parsed.runs) {
            if (sameStyle(run.style, DEFAULT_INLINE)) continue;
            const start = parsed.latest[run.from], end = parsed.earliest[run.to];
            if (start !== void 0 && end !== void 0 && end > start) {
              inlineDecor.push(import_view.Decoration.mark({ attributes: inlineAttributes(run.style) }).range(line.from + start, line.from + end));
            }
          }
        }
      }
    }
    this.hidden = import_view.Decoration.set(hidden, true);
    this.decorations = import_view.Decoration.set([...lineDecor, ...hidden, ...inlineDecor], true);
  }
};
var decorationPlugin = import_view.ViewPlugin.fromClass(DirectionDecorations, {
  decorations: (p) => p.decorations,
  provide: (plugin) => import_view.EditorView.atomicRanges.of((view) => view.plugin(plugin)?.hidden ?? import_view.Decoration.none)
});

// src/library.ts
var PRESET_FONTS = [
  "Arial",
  "Aptos",
  "Calibri",
  "Cambria",
  "Times New Roman",
  "Georgia",
  "Verdana",
  "Tahoma",
  "Trebuchet MS",
  "Courier New",
  "Consolas",
  "DejaVu Sans",
  "DejaVu Serif",
  "DejaVu Sans Mono",
  "Liberation Sans",
  "Liberation Serif",
  "Liberation Mono",
  "Noto Sans",
  "Noto Serif",
  "Noto Sans Arabic",
  "Noto Naskh Arabic",
  "Cairo",
  "Tajawal",
  "Amiri",
  "IBM Plex Sans Arabic",
  "Scheherazade New",
  "Ubuntu",
  "Roboto",
  "Inter",
  "JetBrains Mono"
];
var PRESET_COLORS = [
  ["Black", "#202124"],
  ["Charcoal", "#4b5563"],
  ["Gray", "#808080"],
  ["Silver", "#b9bdc4"],
  ["White", "#ffffff"],
  ["Dark red", "#9c1b30"],
  ["Red", "#e53935"],
  ["Orange", "#ef6c00"],
  ["Gold", "#d7a117"],
  ["Yellow", "#f0d649"],
  ["Forest green", "#167747"],
  ["Green", "#2eaa65"],
  ["Teal", "#008c95"],
  ["Cyan", "#13b2cf"],
  ["Sky blue", "#4098e8"],
  ["Blue", "#2365ce"],
  ["Navy", "#3449a8"],
  ["Purple", "#7445b8"],
  ["Magenta", "#ba3b9b"],
  ["Pink", "#eb77a7"],
  ["Brown", "#9c633c"],
  ["Sand", "#c0a071"],
  ["Olive", "#7b853c"],
  ["Mint", "#81d4ac"],
  ["Lavender", "#a793e1"]
];
var empty = () => ({ custom: [], favorites: [], hidden: [], favoritesOnly: false });
function normalize(kind, value) {
  if (typeof value !== "string") return "default";
  return kind === "colors" ? normalizeColor(value) : normalizeFamily(value);
}
var key = (kind, value) => kind === "fonts" ? value.toLowerCase() : value;
function unique(kind, values) {
  if (!Array.isArray(values)) return [];
  const seen = /* @__PURE__ */ new Set(), out = [];
  for (const item of values.slice(0, 1e3)) {
    const v = normalize(kind, item), k = key(kind, v);
    if (v === "default" || seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out;
}
function parse(kind, value) {
  if (!value || typeof value !== "object") return empty();
  const v = value;
  return { custom: unique(kind, v.custom), favorites: unique(kind, v.favorites), hidden: unique(kind, v.hidden), favoritesOnly: v.favoritesOnly === true };
}
var PaletteLibrary = class {
  constructor(saved, onChange) {
    this.onChange = onChange;
    const s = saved && typeof saved === "object" ? saved : {};
    this.prefs = { fonts: parse("fonts", s.fonts), colors: parse("colors", s.colors) };
  }
  snapshot() {
    return JSON.parse(JSON.stringify(this.prefs));
  }
  changed() {
    this.onChange?.(this.snapshot());
  }
  stock(kind) {
    return kind === "fonts" ? PRESET_FONTS.map((value) => ({ value, label: value })) : PRESET_COLORS.map(([label, value]) => ({ value, label }));
  }
  all(kind) {
    const out = this.stock(kind), seen = new Set(out.map((e) => key(kind, e.value)));
    for (const v of this.prefs[kind].custom) {
      if (!seen.has(key(kind, v))) {
        out.push({ label: kind === "colors" ? v.toUpperCase() : v, value: v });
        seen.add(key(kind, v));
      }
    }
    return out;
  }
  isFavorite(kind, value) {
    return this.prefs[kind].favorites.some((v) => key(kind, v) === key(kind, value));
  }
  hidden(kind, value) {
    return this.prefs[kind].hidden.some((v) => key(kind, v) === key(kind, value));
  }
  favoritesOnly(kind) {
    return this.prefs[kind].favoritesOnly;
  }
  setFavoritesOnly(kind, on) {
    if (this.prefs[kind].favoritesOnly !== on) {
      this.prefs[kind].favoritesOnly = on;
      this.changed();
    }
  }
  entries(kind) {
    const all = this.all(kind), p = this.prefs[kind];
    const visible = all.filter((e) => !this.hidden(kind, e.value));
    const favorites = p.favorites.flatMap((v) => {
      const item = visible.find((e) => key(kind, e.value) === key(kind, v));
      return item ? [item] : [];
    });
    const others = p.favoritesOnly ? [] : visible.filter((e) => !this.isFavorite(kind, e.value));
    return { favorites, others, removed: all.filter((e) => this.hidden(kind, e.value)) };
  }
  add(kind, value) {
    const normalized = normalize(kind, value);
    if (normalized === "default") return void 0;
    const p = this.prefs[kind], k = key(kind, normalized);
    const existing = this.all(kind).find((e) => key(kind, e.value) === k);
    let dirty = false;
    if (!existing) {
      p.custom.push(normalized);
      dirty = true;
    }
    if (this.hidden(kind, normalized)) {
      p.hidden = p.hidden.filter((v) => key(kind, v) !== k);
      dirty = true;
    }
    if (dirty) this.changed();
    return existing?.value ?? normalized;
  }
  toggleFavorite(kind, value) {
    const normalized = normalize(kind, value);
    if (normalized === "default" || this.hidden(kind, normalized) || !this.all(kind).some((e) => key(kind, e.value) === key(kind, normalized))) return;
    const p = this.prefs[kind], k = key(kind, normalized);
    if (this.isFavorite(kind, normalized)) p.favorites = p.favorites.filter((v) => key(kind, v) !== k);
    else p.favorites.push(normalized);
    this.changed();
  }
  remove(kind, value) {
    const normalized = normalize(kind, value);
    if (normalized === "default" || this.hidden(kind, normalized) || !this.all(kind).some((e) => key(kind, e.value) === key(kind, normalized))) return;
    const p = this.prefs[kind], k = key(kind, normalized);
    p.hidden.push(normalized);
    p.favorites = p.favorites.filter((v) => key(kind, v) !== k);
    this.changed();
  }
  restore(kind, value) {
    const p = this.prefs[kind], next = value === void 0 ? [] : p.hidden.filter((v) => key(kind, v) !== key(kind, value));
    if (next.length === p.hidden.length) return;
    p.hidden = next;
    this.changed();
  }
};

// src/menu.ts
var FormatMenu = class {
  constructor(options) {
    this.openState = false;
    this.context = null;
    this.restoreMode = false;
    this.onOutside = (e) => {
      const target = e.target;
      if (this.context?.contains(target)) return;
      this.closeContext();
      if (!this.dom.contains(target) && !this.options.anchor.contains(target)) this.close();
    };
    this.position = () => {
      if (!this.openState || !this.options.anchor.isConnected) {
        this.close();
        return;
      }
      const rect = this.options.anchor.getBoundingClientRect(), margin = 8, maxHeight = this.win.innerHeight - 2 * margin;
      this.dom.style.maxHeight = Math.max(80, maxHeight) + "px";
      this.dom.style.maxWidth = Math.max(160, this.win.innerWidth - 2 * margin) + "px";
      const w = this.dom.offsetWidth, h = this.dom.offsetHeight;
      const left = Math.max(margin, Math.min(rect.left, this.win.innerWidth - w - margin)), below = rect.bottom + 5, above = rect.top - h - 5;
      const top = below + h <= this.win.innerHeight - margin ? below : above >= margin ? above : Math.max(margin, Math.min(below, this.win.innerHeight - h - margin));
      this.dom.style.left = left + "px";
      this.dom.style.top = top + "px";
    };
    this.onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (this.context) {
          this.closeContext();
          this.dom.focus({ preventScroll: true });
        } else if (this.restoreMode) {
          this.restoreMode = false;
          this.render();
        } else this.close(true);
        return;
      }
      if (e.target.matches("input") && e.key !== "Tab") return;
      if (!["ArrowDown", "ArrowUp", "Home", "End", "Tab"].includes(e.key)) return;
      const scope = this.context ?? this.dom;
      const buttons = Array.from(scope.querySelectorAll("button:not([disabled]),input:not([disabled])"));
      if (!buttons.length) return;
      const active = buttons.indexOf(this.doc.activeElement);
      e.preventDefault();
      const backwards = e.key === "ArrowUp" || e.key === "Tab" && e.shiftKey;
      const idx = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : active < 0 ? backwards ? buttons.length - 1 : 0 : (active + (backwards ? -1 : 1) + buttons.length) % buttons.length;
      buttons[idx].focus({ preventScroll: true });
      buttons[idx].scrollIntoView?.({ block: "nearest" });
    };
    this.options = options;
    this.page = options.page;
    this.library = options.library ?? new PaletteLibrary();
    this.doc = options.anchor.ownerDocument;
    this.win = this.doc.defaultView;
    this.dom = this.doc.createElement("div");
    this.dom.className = "mpd-menu";
    this.dom.setAttribute("role", "dialog");
    this.dom.setAttribute("aria-label", options.anchor.getAttribute("aria-label") ?? "Formatting options");
    this.dom.tabIndex = -1;
    this.dom.addEventListener("mousedown", (e) => {
      if (!e.target.closest("input")) e.preventDefault();
    });
    this.dom.addEventListener("keydown", this.onKey);
  }
  get isOpen() {
    return this.openState;
  }
  toggle() {
    if (this.openState) this.close();
    else this.open();
  }
  open() {
    if (!this.openState) {
      this.openState = true;
      this.restoreMode = false;
      this.doc.body.append(this.dom);
      this.options.anchor.setAttribute("aria-expanded", "true");
      this.doc.addEventListener("pointerdown", this.onOutside, true);
      this.win.addEventListener("resize", this.position);
      this.doc.addEventListener("scroll", this.position, true);
    }
    this.render();
    this.dom.focus({ preventScroll: true });
  }
  closeContext() {
    this.context?.remove();
    this.context = null;
  }
  close(focusAnchor = false) {
    this.closeContext();
    if (!this.openState) return;
    this.openState = false;
    this.restoreMode = false;
    this.dom.remove();
    this.options.anchor.setAttribute("aria-expanded", "false");
    this.doc.removeEventListener("pointerdown", this.onOutside, true);
    this.win.removeEventListener("resize", this.position);
    this.doc.removeEventListener("scroll", this.position, true);
    if (focusAnchor) this.options.anchor.focus({ preventScroll: true });
  }
  destroy() {
    this.close();
  }
  all(key2, value) {
    const values = this.options.formats();
    return values.length > 0 && values.every((v) => v[key2] === value);
  }
  apply(patch) {
    this.close();
    this.options.apply(patch);
  }
  icon(name) {
    const node = this.doc.createElement("span");
    node.className = "mpd-menu-icon";
    node.setAttribute("aria-hidden", "true");
    if (name === "dir-ltr" || name === "dir-rtl") {
      node.classList.add("mpd-direction-icon");
      node.dir = "ltr";
      node.textContent = name === "dir-ltr" ? "\u25B8\xB6" : "\xB6\u25C2";
    } else if (name === "font-color") {
      node.classList.add("mpd-font-color-icon");
      node.textContent = "A";
      const colors = this.options.formats().map((f) => f.color);
      if (colors.length && colors[0] !== "default" && colors.every((c) => c === colors[0])) node.style.setProperty("--mpd-icon-color", colors[0]);
    } else this.options.icon(node, name);
    return node;
  }
  separator() {
    const line = this.doc.createElement("div");
    line.className = "mpd-menu-separator";
    line.setAttribute("role", "separator");
    this.dom.append(line);
  }
  section(label) {
    const heading = this.doc.createElement("div");
    heading.className = "mpd-menu-section";
    heading.textContent = label;
    this.dom.append(heading);
  }
  row(label, icon, fn, opts = {}) {
    const b = this.doc.createElement("button");
    b.type = "button";
    b.className = "mpd-menu-row";
    b.append(this.icon(icon));
    const text = this.doc.createElement("span");
    text.textContent = label;
    text.className = "mpd-menu-label";
    b.append(text);
    if (opts.active !== void 0) {
      b.setAttribute("aria-pressed", String(opts.active));
      if (opts.active) b.classList.add("is-selected");
    }
    if (opts.active) b.append(this.icon("check"));
    b.addEventListener("click", fn);
    (opts.parent ?? this.dom).append(b);
    return b;
  }
  bindEntry(element, kind, entry) {
    element.title = `${entry.label} \xB7 Right-click for options`;
    element.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.showEntryActions(kind, entry, event.clientX, event.clientY);
    });
    element.addEventListener("keydown", (event) => {
      if (event.key === "ContextMenu" || event.shiftKey && event.key === "F10") {
        event.preventDefault();
        event.stopPropagation();
        const rect = element.getBoundingClientRect();
        this.showEntryActions(kind, entry, rect.left, rect.bottom);
      }
    });
  }
  showEntryActions(kind, entry, x, y) {
    this.closeContext();
    const context = this.doc.createElement("div");
    context.className = "mpd-menu mpd-entry-context";
    context.setAttribute("role", "dialog");
    context.setAttribute("aria-label", `${entry.label} options`);
    context.tabIndex = -1;
    this.context = context;
    this.doc.body.append(context);
    context.addEventListener("mousedown", (e) => e.preventDefault());
    context.addEventListener("contextmenu", (e) => e.preventDefault());
    context.addEventListener("keydown", this.onKey);
    const favorite = this.library.isFavorite(kind, entry.value);
    this.row(favorite ? "Remove from Favorites" : "Add to Favorites", favorite ? "star-off" : "star", () => {
      this.library.toggleFavorite(kind, entry.value);
      this.closeContext();
      this.render();
    }, { parent: context });
    this.row("Remove from list", "trash-2", () => {
      this.library.remove(kind, entry.value);
      this.closeContext();
      this.render();
    }, { parent: context });
    context.style.left = Math.max(8, Math.min(x, this.win.innerWidth - context.offsetWidth - 8)) + "px";
    context.style.top = Math.max(8, Math.min(y, this.win.innerHeight - context.offsetHeight - 8)) + "px";
    context.focus({ preventScroll: true });
  }
  colorGrid(entries, favorite = false) {
    if (!entries.length) return;
    const grid = this.doc.createElement("div");
    grid.className = "mpd-color-grid";
    grid.setAttribute("aria-label", favorite ? "Favorite colors" : "Text color palette");
    for (const entry of entries) {
      const color = normalizeColor(entry.value), swatch = this.doc.createElement("button");
      swatch.type = "button";
      swatch.className = "mpd-color-swatch";
      swatch.style.setProperty("--mpd-swatch", color);
      swatch.setAttribute("aria-label", `${entry.label} ${color}`);
      swatch.setAttribute("aria-pressed", String(this.all("color", color)));
      swatch.addEventListener("click", () => this.apply({ color }));
      this.bindEntry(swatch, "colors", entry);
      grid.append(swatch);
    }
    this.dom.append(grid);
  }
  fontRows(entries) {
    for (const entry of entries) {
      const button = this.row(entry.label, "type", () => this.apply({ family: entry.value }), { active: this.all("family", entry.value) });
      button.classList.add("mpd-font-row");
      const label = button.querySelector(".mpd-menu-label");
      label.style.fontFamily = fontFamilyCSS(entry.value);
      this.bindEntry(button, "fonts", entry);
    }
  }
  restoreRows(kind) {
    this.row("Back", "arrow-left", () => {
      this.restoreMode = false;
      this.render();
    });
    this.separator();
    this.section("Restore removed items");
    const removed = this.library.entries(kind).removed;
    if (!removed.length) {
      this.section("No removed items");
      return;
    }
    for (const entry of removed) {
      const b = this.row(entry.label, "rotate-ccw", () => {
        this.library.restore(kind, entry.value);
        this.render();
      });
      if (kind === "colors") {
        const swatch = this.doc.createElement("span");
        swatch.className = "mpd-restore-swatch";
        swatch.style.setProperty("--mpd-swatch", entry.value);
        b.append(swatch);
      }
    }
  }
  renderLibrary(kind) {
    if (this.restoreMode) {
      this.restoreRows(kind);
      return;
    }
    const entries = this.library.entries(kind);
    const only = this.library.favoritesOnly(kind);
    const filter = this.row("Favorites only", "star", () => {
      this.library.setFavoritesOnly(kind, !only);
      this.render();
    }, { active: only });
    filter.classList.add("mpd-favorites-filter");
    if (entries.favorites.length) {
      this.section("Favorites");
      if (kind === "colors") this.colorGrid(entries.favorites, true);
      else this.fontRows(entries.favorites);
      this.separator();
    } else if (only) this.section("No favorites yet");
    if (kind === "colors") {
      this.row("Default Color", "font-color", () => this.apply({ color: "default" }), { active: this.all("color", "default") });
      if (entries.others.length) {
        if (entries.favorites.length) this.section("Colors");
        this.colorGrid(entries.others);
      }
    } else {
      this.row("Default Font", "type", () => this.apply({ family: "default" }), { active: this.all("family", "default") });
      if (entries.others.length) {
        if (entries.favorites.length) this.section("Fonts");
        this.fontRows(entries.others);
      }
    }
    this.separator();
    if (kind === "colors") {
      const custom = this.doc.createElement("div");
      custom.className = "mpd-custom-color";
      const label = this.doc.createElement("label");
      label.textContent = "Custom color";
      const input = this.doc.createElement("input");
      input.type = "color";
      input.setAttribute("aria-label", "Custom font color");
      const value = this.options.formats()[0]?.color;
      input.value = value && value !== "default" ? value : "#e53935";
      label.append(input);
      custom.append(label);
      const apply2 = this.doc.createElement("button");
      apply2.type = "button";
      apply2.textContent = "Apply";
      apply2.addEventListener("click", () => {
        const color = normalizeColor(input.value);
        this.library.add("colors", color);
        this.apply({ color });
      });
      custom.append(apply2);
      this.dom.append(custom);
    } else {
      const custom = this.doc.createElement("div");
      custom.className = "mpd-custom-font";
      const input = this.doc.createElement("input");
      input.type = "text";
      input.placeholder = "Installed font name";
      input.maxLength = 80;
      input.setAttribute("aria-label", "Installed font name");
      const button = this.doc.createElement("button");
      button.type = "button";
      button.textContent = "Add";
      const add = () => {
        const value = this.library.add("fonts", input.value);
        if (value) {
          this.library.setFavoritesOnly("fonts", false);
          this.render();
        } else {
          input.setCustomValidity("Enter a valid installed font family name.");
          input.reportValidity();
        }
      };
      input.addEventListener("input", () => input.setCustomValidity(""));
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          add();
        }
      });
      button.addEventListener("click", add);
      custom.append(input, button);
      this.dom.append(custom);
    }
    if (entries.removed.length) {
      this.separator();
      this.row(`Restore removed (${entries.removed.length})`, "rotate-ccw", () => {
        this.restoreMode = true;
        this.render();
      });
    }
  }
  render() {
    this.closeContext();
    this.dom.replaceChildren();
    this.dom.classList.toggle("mpd-menu-palette", this.page === "color");
    this.dom.classList.toggle("mpd-menu-fonts", this.page === "family");
    if (this.page === "alignment") {
      for (const [label, icon, value] of [["Align Left", "align-left", "left"], ["Center", "align-center", "center"], ["Align Right", "align-right", "right"], ["Default Alignment", "rotate-ccw", "default"]])
        this.row(label, icon, () => this.apply({ alignment: value }), { active: this.all("alignment", value) });
      this.separator();
      this.row("Left-to-Right", "dir-ltr", () => this.apply({ direction: "ltr" }), { active: this.all("direction", "ltr") });
      this.row("Right-to-Left", "dir-rtl", () => this.apply({ direction: "rtl" }), { active: this.all("direction", "rtl") });
      this.row("Default Direction", "rotate-ccw", () => this.apply({ direction: "default" }), { active: this.all("direction", "default") });
    } else if (this.page === "size") {
      for (const [value, label] of [["small", "Small \xB7 90%"], ["default", "Default \xB7 100%"], ["large", "Large \xB7 115%"], ["larger", "Larger \xB7 130%"], ["largest", "Largest \xB7 150%"]])
        this.row(label, "type", () => this.apply({ size: value }), { active: this.all("size", value) });
    } else this.renderLibrary(this.page === "color" ? "colors" : "fonts");
    this.position();
    this.dom.focus({ preventScroll: true });
  }
};

// src/toolbar.ts
function selectedParagraphFormats(view) {
  return selectedLines(view.state.doc, view.state.selection.ranges).map((n) => formatOf(view.state.doc.line(n).text));
}
var Toolbar = class {
  constructor(view, actions) {
    this.view = view;
    this.actions = actions;
    this.top = true;
    this.menus = /* @__PURE__ */ new Map();
    this.buttons = /* @__PURE__ */ new Map();
    const doc = view.dom.ownerDocument;
    this.dom = doc.createElement("div");
    this.dom.className = "mpd-toolbar";
    this.dom.setAttribute("role", "toolbar");
    this.dom.setAttribute("aria-label", "Text formatting");
    this.bold = doc.createElement("button");
    this.bold.type = "button";
    this.bold.className = "mpd-tool mpd-bold-button";
    this.bold.title = "Bold selected text";
    this.bold.setAttribute("aria-label", "Bold");
    this.bold.setAttribute("aria-pressed", "false");
    const boldIcon = doc.createElement("span");
    boldIcon.className = "mpd-trigger-icon";
    this.actions.icon(boldIcon, "bold");
    this.bold.append(boldIcon);
    this.bold.addEventListener("mousedown", (e) => e.preventDefault());
    this.bold.addEventListener("click", () => {
      this.closeMenus();
      this.actions.toggleBold(this.view);
    });
    this.dom.append(this.bold);
    const family = this.dropdown("family", "Font Family", "type");
    this.familyLabel = family.querySelector(".mpd-trigger-label");
    const size = this.dropdown("size", "Font Size", "type");
    this.sizeLabel = size.querySelector(".mpd-trigger-label");
    const color = this.dropdown("color", "Font Color", "font-color");
    this.colorIcon = color.querySelector(".mpd-font-color-icon");
    const separator = doc.createElement("span");
    separator.className = "mpd-tool-divider";
    separator.setAttribute("aria-hidden", "true");
    this.dom.append(separator);
    this.dropdown("alignment", "Text Alignment", "align-left");
    this.refresh();
  }
  dropdown(page, label, icon) {
    const doc = this.dom.ownerDocument, button = doc.createElement("button");
    button.type = "button";
    button.className = "mpd-tool mpd-dropdown";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");
    const glyph = doc.createElement("span");
    glyph.className = "mpd-trigger-icon";
    if (icon === "font-color") {
      glyph.classList.add("mpd-font-color-icon");
      glyph.textContent = "A";
    } else this.actions.icon(glyph, icon);
    const text = doc.createElement("span");
    text.className = "mpd-trigger-label";
    text.textContent = label;
    const arrow = doc.createElement("span");
    arrow.className = "mpd-trigger-chevron";
    this.actions.icon(arrow, "chevron-down");
    button.append(glyph, text, arrow);
    this.dom.append(button);
    const isText = page === "size" || page === "color" || page === "family";
    const menu = new FormatMenu({
      anchor: button,
      page,
      formats: () => isText ? selectedTextFormats(this.view) : selectedParagraphFormats(this.view),
      apply: (patch) => isText ? this.actions.runText(this.view, patch) : this.actions.runParagraph(this.view, patch),
      icon: this.actions.icon,
      library: this.actions.library
    });
    this.menus.set(page, menu);
    this.buttons.set(page, button);
    button.addEventListener("mousedown", (e) => e.preventDefault());
    button.addEventListener("click", () => {
      const was = menu.isOpen;
      this.closeMenus();
      if (!was) menu.open();
    });
    button.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        this.openMenu(page);
      }
    });
    return button;
  }
  closeMenus() {
    for (const menu of this.menus.values()) menu.close();
  }
  openMenu(page) {
    this.closeMenus();
    this.menus.get(page)?.open();
  }
  update(update) {
    if (update.selectionSet || update.docChanged) {
      this.closeMenus();
      this.refresh();
    }
  }
  refresh() {
    const fonts = selectedTextFormats(this.view);
    const active = fonts.length > 0 && fonts.every((f) => f.bold);
    this.bold.setAttribute("aria-pressed", String(active));
    const color = fonts.length && fonts.every((f) => f.color === fonts[0].color) ? fonts[0].color : "default";
    if (color !== "default") this.colorIcon.style.setProperty("--mpd-icon-color", color);
    else this.colorIcon.style.removeProperty("--mpd-icon-color");
    const size = fonts.length && fonts.every((f) => f.size === fonts[0].size) ? fonts[0].size : "default";
    const percents = { default: "100%", small: "90%", large: "115%", larger: "130%", largest: "150%" };
    this.sizeLabel.textContent = size === "default" ? "Font Size" : percents[size];
    const family = fonts.length && fonts.every((f) => f.family === fonts[0].family) ? fonts[0].family : "default";
    this.familyLabel.textContent = family === "default" ? "Font Family" : family;
    const para = selectedParagraphFormats(this.view);
    const align = para.length && para.every((f) => f.alignment === para[0].alignment) ? para[0].alignment : "default";
    const alignIcon = this.buttons.get("alignment")?.querySelector(".mpd-trigger-icon");
    if (alignIcon) {
      alignIcon.replaceChildren();
      this.actions.icon(alignIcon, align === "center" ? "align-center" : align === "right" ? "align-right" : "align-left");
    }
  }
  destroy() {
    for (const menu of this.menus.values()) menu.destroy();
  }
};

// src/main.ts
function runParagraph(view, patch) {
  const result = applyFormat(view, patch);
  if (result.skipped) new import_obsidian.Notice(`${result.skipped} protected or empty line${result.skipped === 1 ? "" : "s"} skipped.`);
  view.focus();
}
function runText(view, patch) {
  const result = applyTextFormat(view, patch);
  if (result.empty) new import_obsidian.Notice("Select the text you want to format first.");
  else if (result.skipped) new import_obsidian.Notice("Some protected Markdown text was skipped.");
  view.focus();
}
function toggleBold(view) {
  const formats = selectedTextFormats(view);
  runText(view, { bold: !(formats.length > 0 && formats.every((f) => f.bold)) });
}
function getCM(editor) {
  const view = editor.cm;
  return view && typeof view.dispatch === "function" && view.state ? view : void 0;
}
var ManualParagraphDirection = class extends import_obsidian.Plugin {
  async onload() {
    let saveQueue = Promise.resolve();
    const library = new PaletteLibrary(await this.loadData(), (snapshot) => {
      saveQueue = saveQueue.catch(() => {
      }).then(() => this.saveData(snapshot)).catch(() => {
        new import_obsidian.Notice("Could not save formatting preferences.");
      });
    });
    const toolbarFactory = (view) => new Toolbar(view, { icon: import_obsidian.setIcon, runParagraph, runText, toggleBold, library });
    const openMenu = (view, page) => (0, import_view2.getPanel)(view, toolbarFactory)?.openMenu(page);
    this.registerEditorExtension([decorationPlugin, import_view2.EditorView.perLineTextDirection.of(true), import_view2.showPanel.of(toolbarFactory)]);
    this.registerMarkdownPostProcessor((element) => formatReadingView(element));
    const action = (id, name, fn) => this.addCommand({
      id,
      name,
      editorCallback: (editor) => {
        const view = getCM(editor);
        if (view) fn(view);
        else new import_obsidian.Notice("Open a Markdown note in editing mode.");
      }
    });
    const command = (id, name, patch) => action(id, name, (view) => runParagraph(view, patch));
    command("rtl", "Set selected lines to right-to-left", { direction: "rtl" });
    command("ltr", "Set selected lines to left-to-right", { direction: "ltr" });
    command("reset-direction", "Reset selected lines' direction", { direction: "default" });
    command("align-left", "Align selected lines left", { alignment: "left" });
    command("align-center", "Center selected lines", { alignment: "center" });
    command("align-right", "Align selected lines right", { alignment: "right" });
    command("reset-alignment", "Reset selected lines' alignment", { alignment: "default" });
    action("bold", "Toggle bold on selected text", toggleBold);
    action("font-color", "Choose selected text color", (view) => openMenu(view, "color"));
    action("font-size", "Choose selected text size", (view) => openMenu(view, "size"));
    action("font-family", "Choose selected font family", (view) => openMenu(view, "family"));
    action("reset-family", "Reset selected font family", (view) => runText(view, { family: "default" }));
    action("reset-color", "Reset selected text color", (view) => runText(view, { color: "default" }));
    action("reset-size", "Reset selected text size", (view) => runText(view, { size: "default" }));
    this.registerEvent(this.app.workspace.on("editor-menu", (menu, editor) => {
      const view = getCM(editor);
      if (!view) return;
      const item = (title, icon, fn) => menu.addItem((i) => i.setTitle(title).setIcon(icon).onClick(fn));
      menu.addSeparator();
      item("Bold", "bold", () => toggleBold(view));
      item("Font Family", "type", () => openMenu(view, "family"));
      item("Font Size", "type", () => openMenu(view, "size"));
      item("Font Color", "palette", () => openMenu(view, "color"));
      item("Text Alignment", "align-left", () => openMenu(view, "alignment"));
    }));
  }
};
