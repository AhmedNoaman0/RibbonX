import {DEFAULT, Format, FontColor, FontSize, formatFromClasses, formatOf, markers, encode, normalizeColor, prefixLength, INLINE_MARKER_PATTERN, familyHex, normalizeFamily, fontFamilyCSS} from "./model";

export type InlineStyle = Pick<Format,"bold"|"color"|"size"|"family">;
export type InlinePatch = Partial<InlineStyle>;
export const DEFAULT_INLINE:InlineStyle={bold:false,color:"default",size:"default",family:"default"};
export const INLINE_END='<span class="mpd-inline-marker mpd-i-end"></span>';
const inlinePattern=INLINE_MARKER_PATTERN;
export type InlineToken={from:number;to:number;start:boolean;style:InlineStyle};
export type TextRun={from:number;to:number;style:InlineStyle};
type Interval={from:number;to:number};
export const styleOf=(format:Format):InlineStyle=>({bold:format.bold,color:format.color,size:format.size,family:format.family});
export const sameStyle=(a:InlineStyle,b:InlineStyle)=>a.bold===b.bold&&a.color===b.color&&a.size===b.size&&a.family===b.family;
export function inlineStart(style:InlineStyle):string {
  const c=["mpd-inline-marker","mpd-i-start"];
  if(style.bold)c.push("mpd-b-bold");
  const color=normalizeColor(style.color);
  if(color!=="default")c.push("mpd-c-"+color.slice(1));
  if(style.size!=="default")c.push("mpd-s-"+style.size);
  const family=familyHex(style.family);if(family)c.push("mpd-f-"+family);
  return `<span class="${c.join(" ")}"></span>`;
}
export function inlineTokens(text:string):InlineToken[] {
  return Array.from(text.matchAll(inlinePattern),m=>({from:m.index!,to:m.index!+m[0].length,
    start:m[1].includes("mpd-i-start"),style:styleOf(formatFromClasses(m[1].split(" ")))}));
}
export function stripInline(text:string):string{return text.replace(inlinePattern,"");}

// Parse all existing hidden tokens, preserving text exactly and tracking raw/visible offsets.
// Each line has independent runs; a broken start/end is hidden but never spills into other lines.
export function parseInlineLine(raw:string) {
  const inlines=inlineTokens(raw), old=markers(raw);
  const matched=new Set<number>(), pending:InlineToken[]=[];
  for(const token of inlines){
    if(token.start)pending.push(token);
    else if(pending.length){const start=pending.pop()!;matched.add(start.from);matched.add(token.from);}
  }
  const tokens=[
    ...inlines.map(t=>({...t,kind:"inline" as const})),
    ...old.map(t=>({from:t.from,to:t.to,kind:"line" as const,start:false,style:DEFAULT_INLINE}))
  ].sort((a,b)=>a.from-b.from);
  let plain="",rawPos=0,style=styleOf(formatOf(raw));
  const stack:InlineStyle[]=[];
  const runs:TextRun[]=[];
  const rawToPlain=new Array<number>(raw.length+1);
  const earliest:number[]=[], latest:number[]=[];
  const record=(r:number,p:number)=>{rawToPlain[r]=p;if(earliest[p]===undefined)earliest[p]=r;latest[p]=r;};
  const append=(end:number)=>{
    if(end<=rawPos)return;
    const p=plain.length, text=raw.slice(rawPos,end);
    for(let i=0;i<=text.length;i++)record(rawPos+i,p+i);
    plain+=text;
    runs.push({from:p,to:plain.length,style:{...style}});
    rawPos=end;
  };
  for(const token of tokens){
    if(token.from<rawPos)continue;
    append(token.from);
    for(let i=token.from;i<=token.to;i++)record(i,plain.length);
    rawPos=token.to;
    if(token.kind==="inline"&&matched.has(token.from)){
      if(token.start){stack.push(style);style={...token.style};}
      else if(stack.length)style=stack.pop()!;
      else style=styleOf(formatOf(raw));
    }
  }
  append(raw.length);record(raw.length,plain.length);
  const lineFormat=formatOf(raw);
  return {plain,runs,rawToPlain,earliest,latest,lineFormat,inlines,
    // A mismatched marker is possible after manually editing or splitting a formatted line.
    balanced:inlines.reduce((depth,t)=>!t.start&&depth<=0?-999:depth+(t.start?1:-1),0)===0};
}
export type ParsedLine=ReturnType<typeof parseInlineLine>;

function merge(ranges:Interval[]):Interval[]{
  const result:Interval[]=[];
  for(const r of ranges.filter(r=>r.to>r.from).sort((a,b)=>a.from-b.from)){
    const last=result.at(-1);if(last&&r.from<=last.to)last.to=Math.max(last.to,r.to);else result.push({...r});
  }return result;
}
function subtract(ranges:Interval[],blocked:Interval[]):Interval[]{
  let out=merge(ranges);
  for(const b of blocked)out=out.flatMap(r=>b.to<=r.from||b.from>=r.to?[r]:[
    {from:r.from,to:Math.min(r.to,b.from)},{from:Math.max(r.from,b.to),to:r.to}
  ].filter(x=>x.to>x.from));
  return out;
}
// Protect inline syntax whose interior cannot safely contain our HTML markers.
// Ordinary words, punctuation, Arabic, English, and text within native emphasis are supported.
function blockedRanges(plain:string):Interval[]{
  const checks=[
    /(`+)[^\n]*?\1/g, // inline code
    /!?\[\[[^\n]*?\]\]/g, // Obsidian wiki links and embeds
    /!?\[[^\]\n]*\]\([^\n]*?\)/g, // links & images
    /<[^>\n]+>/g, // existing HTML/autolinks
    /\$[^$\n]+\$/g, // inline LaTeX
    /%%[^\n]*?%%/g,
    /(?:https?:\/\/|www\.)[^\s<>]+/g, // bare URLs
    /\\[^\n]/g, // escaped characters
    /&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]+);/gi, // HTML entities
    /\s\^[\w-]+\s*$/g, // Obsidian block ID
  ];
  const blocked=checks.flatMap(re=>Array.from(plain.matchAll(re),m=>({from:m.index!,to:m.index!+m[0].length})));
  // Preserve true opening/closing emphasis syntax while allowing literal names
  // like file_name to be formatted as one word.
  for(const m of plain.matchAll(/(\*{1,3}|_{1,3}|~~|==)(?=\S)(.+?)(?<=\S)\1/g)){
    const from=m.index!,delimiter=m[1],end=from+m[0].length;
    if(delimiter.startsWith("_")&&(/\w/.test(plain[from-1]??"")||/\w/.test(plain[end]??"")))continue;
    blocked.push({from,to:from+delimiter.length},{from:end-delimiter.length,to:end});
  }
  const suffix=syntaxSuffixStart(plain);
  if(suffix<plain.length)blocked.push({from:suffix,to:plain.length});
  return merge(blocked);
}
function syntaxSuffixStart(plain:string):number{
  let start=plain.length;
  const trailing=plain.match(/\s+$/);if(trailing)start=Math.min(start,trailing.index!);
  if(/^\s*(?:>\s*)*#{1,6}\s/.test(plain)){
    const closing=plain.match(/\s+#+\s*$/);if(closing)start=Math.min(start,closing.index!);
  }
  const hardBreak=plain.match(/\\$/);if(hardBreak)start=Math.min(start,hardBreak.index!);
  const blockId=plain.match(/\s+\^[\w-]+\s*$/);if(blockId)start=Math.min(start,blockId.index!);
  return start;
}
export function safeSelections(parsed:ParsedLine,rawSelections:Interval[]):Interval[]{
  const prefix=prefixLength(parsed.plain);
  const mapped=rawSelections.map(r=>({from:Math.max(prefix,parsed.rawToPlain[Math.max(0,Math.min(r.from,parsed.rawToPlain.length-1))]??0),
    to:parsed.rawToPlain[Math.max(0,Math.min(r.to,parsed.rawToPlain.length-1))]??0}));
  return subtract(mapped,blockedRanges(parsed.plain));
}
export function stylesIn(parsed:ParsedLine,ranges:Interval[]):InlineStyle[]{
  return parsed.runs.filter(run=>ranges.some(r=>r.from<run.to&&r.to>run.from)).map(r=>r.style);
}
export function inlineAttributes(style:InlineStyle):Record<string,string>{
  const classes=["mpd-inline-text"];
  if(style.bold)classes.push("mpd-inline-bold");
  if(style.color!=="default")classes.push("mpd-inline-color");
  if(style.size!=="default")classes.push(`mpd-inline-size-${style.size}`);
  if(normalizeFamily(style.family)!=="default")classes.push("mpd-inline-family");
  const attrs:Record<string,string>={class:classes.join(" ")};
  const color=normalizeColor(style.color);
  const declarations:string[]=[];
  if(color!=="default")declarations.push(`--mpd-inline-color: ${color}`);
  if(normalizeFamily(style.family)!=="default")declarations.push(`--mpd-inline-family: ${fontFamilyCSS(style.family)}`);
  if(declarations.length)attrs.style=declarations.join("; ");
  return attrs;
}

// Return contiguous visible runs after applying just the selection. Split at selected
// endpoints and merge adjacent equivalent styles; no Markdown characters are changed.
function patchRuns(parsed:ParsedLine,ranges:Interval[],patch:InlinePatch):TextRun[]{
  const suffix=syntaxSuffixStart(parsed.plain);
  const boundaries=new Set<number>([0,parsed.plain.length,prefixLength(parsed.plain),suffix]);
  for(const run of parsed.runs){boundaries.add(run.from);boundaries.add(run.to);}
  for(const r of ranges){boundaries.add(r.from);boundaries.add(r.to);}
  const positions=[...boundaries].sort((a,b)=>a-b);
  const out:TextRun[]=[];
  const prefix=prefixLength(parsed.plain);
  let j=0, k=0;
  for(let i=1;i<positions.length;i++){
    const from=positions[i-1],to=positions[i];
    if(to<=from)continue;
    while(j<parsed.runs.length-1&&parsed.runs[j].to<=from)j++;
    while(k<ranges.length&&ranges[k].to<=from)k++;
    let style=from<prefix||from>=suffix?{...DEFAULT_INLINE}:{...(parsed.runs[j]?.style??DEFAULT_INLINE)};
    if(from<suffix&&k<ranges.length&&ranges[k].from<=from&&ranges[k].to>=to)style={...style,...patch};
    const previous=out.at(-1);
    if(previous&&previous.to===from&&sameStyle(previous.style,style)&&from!==prefix)previous.to=to;
    else out.push({from,to,style});
  }return out;
}
export function renderPatchedLine(parsed:ParsedLine,ranges:Interval[],patch:InlinePatch):string{
  const runs=patchRuns(parsed,ranges,patch);
  const prefix=prefixLength(parsed.plain);
  // Legacy paragraph font formats migrate only on explicitly edited lines; their
  // visual styling is preserved as text runs aside from the chosen span.
  const para=encode({...parsed.lineFormat,bold:false,color:"default",size:"default",family:"default",spacing:"default"});
  let result="",lineMarkerWritten=false;
  for(const run of runs){
    if(!lineMarkerWritten&&run.from>=prefix){result+=para;lineMarkerWritten=true;}
    const text=parsed.plain.slice(run.from,run.to);
    if(sameStyle(run.style,DEFAULT_INLINE)||!text){result+=text;continue;}
    // Native formatting delimiters / markdown syntax cannot be safely tagged
    // internally. Existing non-default styles can be represented outside them.
    result+=inlineStart(run.style)+text+INLINE_END;
  }
  if(!lineMarkerWritten)result+=para;
  return result;
}
