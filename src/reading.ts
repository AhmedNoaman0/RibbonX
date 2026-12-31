import {Format, MARKER_CLASS, formatFromClasses, presentationClasses, normalizeColor, normalizeFamily, fontFamilyCSS} from "./model";

import {inlineAttributes,styleOf} from "./inline";

const blockSelector = "p,h1,h2,h3,h4,h5,h6,li,dt,dd,td,th,div.callout-title-inner";
const nestedBlockSelector = "p,h1,h2,h3,h4,h5,h6,ul,ol,li,table,blockquote,pre,div,section,hr";
interface Point { node: Node; offset: number; }
type Boundary = { before: Point; after: Point };
function point(node: Node, offset: number): Point { return {node, offset}; }
function adjacent(node: Node): Boundary {
  const parent = node.parentNode!;
  const i = Array.prototype.indexOf.call(parent.childNodes, node) as number;
  return {before: point(parent, i), after: point(parent, i + 1)};
}

function apply(el: HTMLElement, format: Format) {
  el.classList.add("mpd-reading-formatted", ...presentationClasses(format));
  if (format.direction !== "default") el.setAttribute("dir", format.direction);
  const color = normalizeColor(format.color);
  if (color !== "default") el.style.setProperty("--mpd-text-color", color);
  if(normalizeFamily(format.family)!=="default")el.style.setProperty("--mpd-text-family",fontFamilyCSS(format.family));
}

// Determine one *rendered* line, not a whole document or neighboring paragraph.
// Reading view retains Markdown soft breaks as newlines, or emits BR elements.
function locateLine(block: HTMLElement, marker: HTMLElement) {
  let start = point(block, 0);
  let end = point(block, block.childNodes.length);
  let found = false, ended = false, boundaries = 0;
  function boundary(b: Boundary) {
    boundaries++;
    if (!found) start = b.after;
    else if (!ended) { end = b.before; ended = true; }
  }
  function visit(node: Node) {
    if (node === marker) { found = true; return; }
    if (node.nodeType === 3) {
      const text = node.textContent ?? "";
      for (let i = 0; i < text.length; i++) {
        if (text[i] === "\n") boundary({before: point(node, i), after: point(node, i + 1)});
      }
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as HTMLElement;
    if (el !== block && (el.matches("br") || el.matches(nestedBlockSelector))) {
      if (!el.contains(marker)) { boundary(adjacent(el)); return; }
    }
    Array.from(node.childNodes).forEach(visit);
  }
  visit(block);
  return {start, end, found, boundaries};
}

export function formatReadingView(root: HTMLElement) {
  const list = Array.from(root.querySelectorAll<HTMLElement>(`span.${MARKER_CLASS}`));
  for (const marker of list) {
    if (!root.contains(marker) || marker.closest("pre,code")) continue;
    const block = marker.closest<HTMLElement>(blockSelector);
    if (!block || (!root.contains(block) && block !== root)) continue;
    const format = formatFromClasses(marker.classList);
    const {start, end, found, boundaries} = locateLine(block, marker);
    if (!found) continue;
    if (!boundaries) {
      apply(block, format);
      block.querySelectorAll(`span.${MARKER_CLASS}`).forEach(m => m.remove());
      continue;
    }
    // Split a soft-break paragraph only at the marked line. Avoid styling siblings.
    const range = root.ownerDocument.createRange();
    try {
      range.setStart(start.node, start.offset);
      range.setEnd(end.node, end.offset);
      if (range.collapsed) { marker.remove(); continue; }
      const wrapper = root.ownerDocument.createElement("span");
      wrapper.className = "mpd-reading-line";
      apply(wrapper, format);
      wrapper.appendChild(range.extractContents());
      wrapper.querySelectorAll(`span.${MARKER_CLASS}`).forEach(m => m.remove());
      range.insertNode(wrapper);
    } catch {
      // A theme or third-party plugin may have changed the DOM. Leave the line alone.
      continue;
    }
  }
  formatInlineReadingView(root);
}

export function formatInlineReadingView(root:HTMLElement){
  const markers=Array.from(root.querySelectorAll<HTMLElement>("span.mpd-inline-marker"));
  const pending:HTMLElement[]=[];
  const pairs:Array<{start:HTMLElement;end:HTMLElement}>=[];
  for(const marker of markers){
    if(marker.closest("pre,code"))continue;
    if(marker.classList.contains("mpd-i-start"))pending.push(marker);
    else if(marker.classList.contains("mpd-i-end")&&pending.length)pairs.push({start:pending.pop()!,end:marker});
  }
  const container=(node:HTMLElement)=>node.closest(".mpd-reading-line,"+blockSelector);
  // The same-line restriction avoids letting a malformed tag format a neighboring paragraph.
  for(const {start,end} of pairs){
    if(!root.contains(start)||!root.contains(end)||!container(start)||container(start)!==container(end))continue;
    const range=root.ownerDocument.createRange();
    try{
      range.setStartAfter(start);range.setEndBefore(end);
      const fragment=range.cloneContents();
      // Empty span pairs are generated per Markdown line. A split across an actual
      // newline or BR is not auto-formatted; the user can select the new text again.
      if(fragment.textContent?.includes("\n")||fragment.querySelector("br,p,ul,ol,div,pre"))continue;
      const wrapper=root.ownerDocument.createElement("span");
      const attrs=inlineAttributes(styleOf(formatFromClasses(start.classList)));
      for(const [key,value] of Object.entries(attrs))wrapper.setAttribute(key,value);
      wrapper.append(range.extractContents());
      range.insertNode(wrapper);
    }catch{continue;}
  }
  for(const marker of markers)if(root.contains(marker)&&!marker.closest("pre,code"))marker.remove();
}
