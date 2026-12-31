import { Range } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";
import { markers, presentationClasses, normalizeColor, normalizeFamily, fontFamilyCSS } from "./model";
import {inlineTokens,parseInlineLine,sameStyle,DEFAULT_INLINE,inlineAttributes} from "./inline";

class DirectionDecorations {
  decorations: DecorationSet = Decoration.none;
  hidden: DecorationSet = Decoration.none;
  constructor(view: EditorView) { this.rebuild(view); }
  update(update: ViewUpdate) {
    if (update.docChanged || update.viewportChanged) this.rebuild(update.view);
  }
  rebuild(view: EditorView) {
    const lineDecor: Range<Decoration>[] = [], hidden: Range<Decoration>[] = [], inlineDecor:Range<Decoration>[]=[];
    const seen = new Set<number>();
    const doc = view.state.doc;
    for (const range of view.visibleRanges) {
      let from = doc.lineAt(range.from).number, to = doc.lineAt(range.to).number;
      for (let n = from; n <= to; n++) {
        if (seen.has(n)) continue;
        seen.add(n);
        const line = doc.line(n), found = markers(line.text);
        if(found.length){
          const format = found[0].format;
          const attributes: Record<string, string> = {
            class: `mpd-line ${presentationClasses(format).join(" ")}`
          };
          if (format.direction !== "default") attributes.dir = format.direction;
          const color = normalizeColor(format.color);
          const css:string[]=[];
          if (color !== "default") css.push(`--mpd-text-color: ${color}`);
          if(normalizeFamily(format.family)!=="default")css.push(`--mpd-text-family: ${fontFamilyCSS(format.family)}`);
          if(css.length)attributes.style=css.join("; ");
          lineDecor.push(Decoration.line({attributes}).range(line.from));
          for (const marker of found) {
            hidden.push(Decoration.replace({inclusive: false}).range(line.from + marker.from, line.from + marker.to));
          }
        }
        const tokens=inlineTokens(line.text);
        if(tokens.length){
          const parsed=parseInlineLine(line.text);
          for(const token of tokens)hidden.push(Decoration.replace({inclusive:false}).range(line.from+token.from,line.from+token.to));
          for(const run of parsed.runs){
            if(sameStyle(run.style,DEFAULT_INLINE))continue;
            const start=parsed.latest[run.from],end=parsed.earliest[run.to];
            if(start!==undefined&&end!==undefined&&end>start){
              inlineDecor.push(Decoration.mark({attributes:inlineAttributes(run.style)}).range(line.from+start,line.from+end));
            }
          }
        }
      }
    }
    this.hidden = Decoration.set(hidden, true);
    this.decorations = Decoration.set([...lineDecor, ...hidden, ...inlineDecor], true);
  }
}
export const decorationPlugin = ViewPlugin.fromClass(DirectionDecorations, {
  decorations: p => p.decorations,
  provide: plugin => EditorView.atomicRanges.of(view => view.plugin(plugin)?.hidden ?? Decoration.none)
});

