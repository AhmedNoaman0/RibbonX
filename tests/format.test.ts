import {test} from "node:test";
import assert from "node:assert/strict";
import {EditorState, EditorSelection, Text} from "@codemirror/state";
import type {EditorView} from "@codemirror/view";
import {applyFormat} from "../src/editor-format";
import {cleanLine, DEFAULT, encode, formatOf, markers, protectedLines, selectedLines} from "../src/model";

function fakeView(text: string, selection?: EditorSelection) {
  let state = EditorState.create({doc:text, selection, extensions:[EditorState.allowMultipleSelections.of(true)]});
  const view = {
    get state(){ return state; },
    dispatch(spec: any){ state = state.update(spec).state; }
  } as unknown as EditorView;
  return view;
}
const lines = (view: EditorView) => view.state.doc.toString().split("\n");

test("caret changes exactly one line and preserves mixed-language content", () => {
  const text = "English introduction\nشرح ال Git هنا\nNext English line";
  const view = fakeView(text, EditorSelection.create([EditorSelection.cursor(25)]));
  assert.deepEqual(applyFormat(view,{direction:"rtl"}), {changed:1, skipped:0});
  const after = lines(view);
  assert.equal(after[0], "English introduction");
  assert.deepEqual(formatOf(after[1]), {...DEFAULT,direction:"rtl"});
  assert.equal(cleanLine(after[1]), "شرح ال Git هنا");
  assert.equal(after[2], "Next English line");
});
test("selection excludes endpoint at column zero; reversed selection equivalent", () => {
  const source = "one\ntwo\nthree\nfour\nfive";
  const doc = Text.of(source.split("\n"));
  for (const selection of [EditorSelection.range(4, 14), EditorSelection.range(14, 4)]) {
    const view = fakeView(source, EditorSelection.create([selection]));
    applyFormat(view,{direction:"rtl"});
    assert.deepEqual(lines(view).map(s => formatOf(s).direction), ["default","rtl","rtl","default","default"]);
    assert.deepEqual(lines(view).map(cleanLine), source.split("\n"));
  }
  assert.deepEqual(selectedLines(doc,[{from:4,to:14}]), [2,3]);
});
test("disjoint selections affect only selected lines", () => {
  const view = fakeView("A\nB\nC\nD\nE", EditorSelection.create([EditorSelection.cursor(0),EditorSelection.cursor(6)]));
  applyFormat(view,{direction:"ltr"});
  assert.deepEqual(lines(view).map(s => formatOf(s).direction), ["ltr","default","default","ltr","default"]);
});
test("direction and alignment independent; default removes metadata", () => {
  const view = fakeView("# **Arabic**");
  applyFormat(view,{direction:"rtl"});
  assert.match(lines(view)[0], /^# <span/);
  applyFormat(view,{alignment:"center"});
  assert.equal(markers(lines(view)[0]).length,1);
  assert.deepEqual(formatOf(lines(view)[0]), {...DEFAULT,direction:"rtl",alignment:"center"});
  applyFormat(view,{direction:"default"});
  assert.deepEqual(formatOf(lines(view)[0]), {...DEFAULT,alignment:"center"});
  applyFormat(view,DEFAULT);
  assert.equal(lines(view)[0], "# **Arabic**");
});
test("reload reads persisted marker from Markdown", () => {
  const view = fakeView("hello\nworld", EditorSelection.create([EditorSelection.cursor(6)]));
  applyFormat(view,{direction:"rtl"});
  const reopened = fakeView(view.state.doc.toString());
  assert.equal(formatOf(lines(reopened)[1]).direction, "rtl");
  assert.equal(formatOf(lines(reopened)[0]).direction, "default");
});
test("new line does not inherit selected line direction", () => {
  const view = fakeView("ABC");
  applyFormat(view,{direction:"rtl"});
  let end = view.state.doc.length;
  view.dispatch({changes: {from:end,insert:"\nnew"},selection:{anchor:end+4}});
  assert.deepEqual(lines(view).map(s => formatOf(s).direction), ["rtl","default"]);
});
test("Markdown structural prefixes remain intact", () => {
  const source = "# Header\n- list\n1. item\n- [ ] checkbox\n> quote\n> - nested list";
  const view = fakeView(source, EditorSelection.create([EditorSelection.range(0,source.length)]));
  applyFormat(view,{direction:"rtl"});
  const after = lines(view);
  for (const [i,prefix] of ["# ","- ","1. ","- [ ] ","> ","> - "].entries()) {
    assert.ok(after[i].startsWith(prefix + "<span"), after[i]);
  }
  assert.equal(after.map(cleanLine).join("\n"),source);
});
test("frontmatter, code blocks, table rows, math and blank lines are not modified", () => {
  const source = ["---","tag: sample","---","ordinary","```js","let x=1;","```","| Col | Col |","| --- | --- |","| a | b |","$$","a+b","$$","","    indented","last"].join("\n");
  const view = fakeView(source, EditorSelection.create([EditorSelection.range(0,source.length)]));
  const result = applyFormat(view,{direction:"rtl"});
  assert.equal(result.changed,2);
  assert.equal(result.skipped,14);
  assert.deepEqual(lines(view).map((s,i) => markers(s).length ? i : -1).filter(i=>i>=0),[3,15]);
  assert.equal(lines(view).map(cleanLine).join("\n"), source);
});
test("repeated direction command is idempotent", () => {
  const view = fakeView("hello world");
  applyFormat(view,{direction:"rtl"});
  const first = view.state.doc.toString();
  assert.deepEqual(applyFormat(view,{direction:"rtl"}), {changed:0,skipped:0});
  assert.equal(view.state.doc.toString(),first);
});
test("typing before marker and merging lines does not lose reset ability", () => {
  const tag = encode({...DEFAULT,direction:"rtl"});
  const view = fakeView("prefix"+tag+"text"+tag+"merged");
  applyFormat(view,DEFAULT);
  assert.equal(view.state.doc.toString(),"prefixtextmerged");
});

test("v1.0 markers still decode and keep their original direction when color is added", () => {
  const old='<span class="mpd-marker mpd-d-rtl mpd-a-right"></span>شرح Git';
  const view=fakeView("before\n"+old+"\nafter",EditorSelection.create([EditorSelection.cursor(7)]));
  assert.deepEqual(formatOf(old),{...DEFAULT,direction:"rtl",alignment:"right"});
  applyFormat(view,{color:"#e53935",bold:true,size:"large",spacing:12});
  assert.deepEqual(formatOf(lines(view)[1]),{...DEFAULT,direction:"rtl",alignment:"right",color:"#e53935",bold:true,size:"large",spacing:12});
  assert.equal(lines(view)[0],"before");
  assert.equal(lines(view)[2],"after");
  assert.equal(cleanLine(lines(view)[1]),"شرح Git");
  const reopened=fakeView(view.state.doc.toString(),EditorSelection.create([EditorSelection.cursor(7)]));
  applyFormat(reopened,{color:"default"});
  assert.equal(formatOf(lines(reopened)[1]).bold,true);
  assert.equal(formatOf(lines(reopened)[1]).spacing,12);
  assert.equal(formatOf(lines(reopened)[1]).direction,"rtl");
  applyFormat(reopened,DEFAULT);
  assert.equal(reopened.state.doc.toString(),"before\nشرح Git\nafter");
});

test("bold, size, color and spacing affect only chosen lines and preserve Markdown text", () => {
  const original="ก่อน\n**شرح** Git\n- selected item\nlast";
  const start=original.indexOf("**"),end=original.indexOf("last");
  const view=fakeView(original,EditorSelection.create([EditorSelection.range(start,end)]));
  const patch={bold:true,color:"#124abc",size:"larger",spacing:18} as const;
  applyFormat(view,patch);
  assert.deepEqual(lines(view).map(formatOf),[DEFAULT,{...DEFAULT,...patch},{...DEFAULT,...patch},DEFAULT]);
  assert.equal(lines(view).map(cleanLine).join("\n"),original);
  applyFormat(view,{bold:false,color:"default",size:"default",spacing:"default"});
  assert.equal(view.state.doc.toString(),original);
});
