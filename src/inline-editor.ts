import {EditorSelection} from "@codemirror/state";
import type {EditorView} from "@codemirror/view";
import {DEFAULT, Format, protectedLines, selectedLines} from "./model";
import {InlinePatch, InlineStyle, ParsedLine, parseInlineLine, renderPatchedLine, safeSelections, stylesIn} from "./inline";

type Interval={from:number;to:number};
type Entry={number:number;from:number;to:number;raw:string;parsed:ParsedLine;local:Interval[]};
function selectedEntries(view:EditorView):Entry[]{
  const state=view.state,doc=state.doc;
  const entries:Entry[]=[];
  const ranges=state.selection.ranges.filter(r=>!r.empty);
  for(const n of selectedLines(doc,ranges)){
    const line=doc.line(n);
    const local=ranges.filter(r=>r.from<line.to&&r.to>line.from).map(r=>({from:Math.max(0,r.from-line.from),to:Math.min(line.length,r.to-line.from)}));
    if(!local.length)continue;
    entries.push({number:n,from:line.from,to:line.to,raw:line.text,parsed:parseInlineLine(line.text),local});
  }return entries;
}
export function selectedTextFormats(view:EditorView):Format[]{
  return selectedEntries(view).flatMap(entry=>stylesIn(entry.parsed,safeSelections(entry.parsed,entry.local)).map(style=>({...DEFAULT,...style})));
}
export function applyTextFormat(view:EditorView,patch:InlinePatch):{changed:number;skipped:number;empty:boolean}{
  const state=view.state,doc=state.doc;
  const entries=selectedEntries(view);
  if(!entries.length)return {changed:0,skipped:0,empty:true};
  const protectedSet=protectedLines(Array.from({length:doc.lines},(_,i)=>doc.line(i+1).text));
  const changedEntries=new Map<number,{old:ParsedLine;new:ParsedLine;from:number;}>();
  const changes:{from:number;to:number;insert:string}[]=[];
  let skipped=0;
  for(const entry of entries){
    if(protectedSet.has(entry.number-1)){skipped++;continue;}
    const selected=safeSelections(entry.parsed,entry.local);
    if(!selected.length){skipped++;continue;}
    const before=stylesIn(entry.parsed,selected);
    if(entry.parsed.balanced&&before.every(style=>Object.entries(patch).every(([key,value])=>style[key as keyof InlineStyle]===value)))continue;
    const rewritten=renderPatchedLine(entry.parsed,selected,patch);
    if(rewritten===entry.raw)continue;
    changedEntries.set(entry.number,{old:entry.parsed,new:parseInlineLine(rewritten),from:entry.from});
    changes.push({from:entry.from,to:entry.to,insert:rewritten});
  }
  if(changes.length){
    const changeSet=state.changes(changes);
    const map=(p:number,side:"start"|"end"|"caret")=>{
      const line=doc.lineAt(p),entry=changedEntries.get(line.number);
      if(!entry)return changeSet.mapPos(p,side==="end"?-1:1);
      const logical=entry.old.rawToPlain[p-line.from];
      // a range starts AFTER leading metadata, and ends BEFORE trailing metadata.
      const offset=side==="end"?entry.new.earliest[logical]:entry.new.latest[logical];
      return changeSet.mapPos(entry.from,-1)+(offset??0);
    };
    const selections=state.selection.ranges.map(r=>{
      if(r.empty)return EditorSelection.cursor(map(r.head,"caret"));
      const start=map(r.from,"start"),end=map(r.to,"end");
      const low=Math.min(start,end),high=Math.max(start,end);
      return r.anchor<=r.head?EditorSelection.range(low,high):EditorSelection.range(high,low);
    });
    view.dispatch({changes:changeSet,selection:EditorSelection.create(selections,state.selection.mainIndex),userEvent:"input.mpd-text-format"});
  }
  return {changed:changes.length,skipped,empty:false};
}
