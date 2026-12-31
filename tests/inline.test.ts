import {test} from "node:test";
import assert from "node:assert/strict";
import {EditorState,EditorSelection} from "@codemirror/state";
import type {EditorView} from "@codemirror/view";
import {applyTextFormat,selectedTextFormats} from "../src/inline-editor";
import {applyFormat} from "../src/editor-format";
import {parseInlineLine,DEFAULT_INLINE,inlineTokens,inlineStart,INLINE_END} from "../src/inline";
import {DEFAULT,cleanLine,encode,formatOf} from "../src/model";
import {JSDOM} from "jsdom";
import MarkdownIt from "markdown-it";
import {formatReadingView} from "../src/reading";

function fakeView(text:string,from:number,to:number){
  let state=EditorState.create({doc:text,selection:EditorSelection.range(from,to)});
  return {get state(){return state;},dispatch(spec:any){state=state.update(spec).state;}} as unknown as EditorView;
}
function selected(view:EditorView){
  const r=view.state.selection.main;return cleanLine(view.state.doc.sliceString(r.from,r.to));
}
function styled(raw:string){
  const parsed=parseInlineLine(raw);
  return parsed.runs.filter(r=>JSON.stringify(r.style)!==JSON.stringify(DEFAULT_INLINE)).map(r=>({text:parsed.plain.slice(r.from,r.to),style:r.style}));
}
test("one selected Arabic or English word changes font without changing adjacent characters",()=>{
  for(const word of ["شرح","Git"]){
    const source="First line\nشرح Git هنا\nLast line",from=source.indexOf(word);
    const view=fakeView(source,from,from+word.length);
    assert.equal(applyTextFormat(view,{color:"#e53935",size:"larger",bold:true}).changed,1);
    const doc=view.state.doc;
    assert.equal(doc.line(1).text,"First line");assert.equal(doc.line(3).text,"Last line");
    assert.deepEqual(styled(doc.line(2).text),[{text:word,style:{...DEFAULT_INLINE,bold:true,color:"#e53935",size:"larger"}}]);
    assert.equal(doc.toString().split("\n").map(cleanLine).join("\n"),source);
    assert.equal(selected(view),word);
    assert.equal(selectedTextFormats(view)[0].color,"#e53935");
  }
});
test("multiple formatting actions on same word preserve exact selection, and reset removes all metadata",()=>{
  const view=fakeView("one two three",4,7);
  applyTextFormat(view,{color:"#12abef"});applyTextFormat(view,{size:"large"});applyTextFormat(view,{bold:true});
  assert.equal(selected(view),"two");
  assert.deepEqual(styled(view.state.doc.toString()),[{text:"two",style:{...DEFAULT_INLINE,bold:true,color:"#12abef",size:"large"}}]);
  assert.equal(inlineTokens(view.state.doc.toString()).length,2);
  applyTextFormat(view,DEFAULT_INLINE);
  assert.equal(view.state.doc.toString(),"one two three");assert.equal(selected(view),"two");
});
test("partial overlap splits existing run instead of altering other characters",()=>{
  const view=fakeView("before abcdef after",7,13);applyTextFormat(view,{color:"#e53935"});
  const raw=view.state.doc.toString(),parsed=parseInlineLine(raw);
  const from=parsed.latest[9],to=parsed.earliest[11];
  view.dispatch({selection:EditorSelection.range(from,to)});
  applyTextFormat(view,{color:"#12abef",bold:true});
  assert.deepEqual(styled(view.state.doc.toString()).map(r=>[r.text,r.style.color,r.style.bold]),[["ab","#e53935",false],["cd","#12abef",true],["ef","#e53935",false]]);
  assert.equal(selected(view),"cd");
});
test("legacy paragraph font settings migrate only edited line; direction stays unchanged",()=>{
  const old=encode({...DEFAULT,direction:"rtl",alignment:"right",bold:true,color:"#e53935"});
  const source=old+"شرح Git هنا";const view=fakeView(source,source.indexOf("Git"),source.indexOf("Git")+3);
  applyTextFormat(view,{color:"#12abef"});
  assert.deepEqual(formatOf(view.state.doc.toString()),{...DEFAULT,direction:"rtl",alignment:"right"});
  assert.deepEqual(styled(view.state.doc.toString()).map(r=>[r.text,r.style.color]),[["شرح ","#e53935"],["Git","#12abef"],[" هنا","#e53935"]]);
});
test("alignment/direction remain line-scoped and don't remove inline font markup",()=>{
  const view=fakeView("before\nhello world\nafter",7,12);
  applyTextFormat(view,{color:"#e53935"});applyFormat(view,{direction:"rtl",alignment:"right"});
  assert.equal(view.state.doc.line(1).text,"before");assert.equal(view.state.doc.line(3).text,"after");
  assert.equal(formatOf(view.state.doc.line(2).text).direction,"rtl");
  assert.equal(styled(view.state.doc.line(2).text)[0].text,"hello");
});
test("multiline text selection styles partial first/last lines but not surrounding text",()=>{
  const source="before first\nsecond after\nuntouched";
  const from=source.indexOf("first"),to=source.indexOf("after")-1;
  const view=fakeView(source,from,to);applyTextFormat(view,{bold:true});
  assert.deepEqual(styled(view.state.doc.line(1).text).map(r=>r.text),["first"]);
  assert.deepEqual(styled(view.state.doc.line(2).text).map(r=>r.text),["second"]);
  assert.equal(view.state.doc.line(3).text,"untouched");
  assert.equal(selected(view),source.slice(from,to));
});
test("no selection means no formatting",()=>{
  const view=fakeView("one two",5,5);
  assert.equal(applyTextFormat(view,{bold:true}).empty,true);assert.equal(view.state.doc.toString(),"one two");
});
test("protected inline code/links are skipped; native markdown intact",()=>{
  const source="a `code` [link](https://example.com) normal";
  const view=fakeView(source,0,source.length);applyTextFormat(view,{color:"#12abef"});
  const result=view.state.doc.toString();assert.equal(cleanLine(result),source);
  assert.ok(result.includes("`code`"));assert.ok(result.includes("[link](https://example.com)"));
  const html=new MarkdownIt({html:true}).render(result);
  assert.match(html,/<code>code<\/code>/);assert.match(html,/<a href="https:\/\/example.com">link<\/a>/);
});
test("reading view covers only the selected span, preserving adjacent text and direction",()=>{
  const source="before target after";
  const view=fakeView(source,7,13);applyTextFormat(view,{color:"#12abef",bold:true,size:"large"});
  applyFormat(view,{direction:"rtl"});
  const root=new JSDOM("<main>"+new MarkdownIt({html:true}).render(view.state.doc.toString())+"</main>").window.document.querySelector("main")!;
  formatReadingView(root);
  const span=root.querySelector<HTMLElement>(".mpd-inline-text")!;
  assert.equal(span.textContent,"target");assert.equal(root.textContent?.trim(),source);
  assert.ok(span.classList.contains("mpd-inline-bold"));assert.ok(span.classList.contains("mpd-inline-size-large"));
  assert.equal(span.style.getPropertyValue("--mpd-inline-color"),"#12abef");
  assert.equal(root.querySelector("p")?.getAttribute("dir"),"rtl");
  assert.equal(root.querySelectorAll(".mpd-inline-marker").length,0);
});
test("unpaired metadata after manual split does not spill formatting or prevent repair",()=>{
  const raw="a "+inlineStart({...DEFAULT_INLINE,bold:true})+"word";
  assert.equal(styled(raw).length,0);
  const view=fakeView(raw,raw.indexOf("word"),raw.length);
  applyTextFormat(view,{bold:true});
  assert.equal(inlineTokens(view.state.doc.toString()).length,2);
  assert.deepEqual(styled(view.state.doc.toString()).map(r=>r.text),["word"]);
});

test("literal underscore identifier stays one formatted word; native emphasis and hard breaks intact",()=>{
  const word="file_name",source="Use file_name now";
  const view=fakeView(source,4,4+word.length);applyTextFormat(view,{color:"#12abef"});
  assert.deepEqual(styled(view.state.doc.toString()).map(r=>r.text),[word]);
  const native="**hello** world  ";
  const second=fakeView(native,0,native.length);applyTextFormat(second,{bold:true});
  assert.ok(second.state.doc.toString().endsWith("  "));
  assert.match(new MarkdownIt({html:true}).render(second.state.doc.toString()+"\nnext"),/<strong>/);
  assert.match(new MarkdownIt({html:true}).render(second.state.doc.toString()+"\nnext"),/<br>/);
});

test("font family is persisted and applies to a selected word, combines with color, then resets independently",()=>{
  const source="كلمة Git تانية";const from=source.indexOf("Git");
  const view=fakeView(source,from,from+3);
  applyTextFormat(view,{family:"Noto Sans Arabic"});applyTextFormat(view,{color:"#12abef"});
  assert.equal(selected(view),"Git");
  assert.deepEqual(styled(view.state.doc.toString()),[{text:"Git",style:{...DEFAULT_INLINE,family:"Noto Sans Arabic",color:"#12abef"}}]);
  assert.equal(cleanLine(view.state.doc.toString()),source);
  const root=new JSDOM("<main>"+new MarkdownIt({html:true}).render(view.state.doc.toString())+"</main>").window.document.querySelector("main")!;
  formatReadingView(root);
  const span=root.querySelector<HTMLElement>(".mpd-inline-family")!;
  assert.equal(span.textContent,"Git");
  assert.ok(span.style.getPropertyValue("--mpd-inline-family").includes("Noto Sans Arabic"));
  assert.equal(root.textContent?.trim(),source);
  applyTextFormat(view,{family:"default"});
  assert.deepEqual(styled(view.state.doc.toString()),[{text:"Git",style:{...DEFAULT_INLINE,color:"#12abef"}}]);
});
test("Unicode font name survives an encoded marker without raw CSS injection",()=>{
  const source="one two",view=fakeView(source,4,7);applyTextFormat(view,{family:"خط عربي"});
  assert.equal(styled(view.state.doc.toString())[0].style.family,"خط عربي");
  assert.ok(!view.state.doc.toString().includes("خط عربي"));assert.equal(cleanLine(view.state.doc.toString()),source);
});
