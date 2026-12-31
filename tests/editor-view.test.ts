import {test} from "node:test";
import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
import {EditorState, EditorSelection} from "@codemirror/state";
import {EditorView,showPanel} from "@codemirror/view";
import {decorationPlugin} from "../src/decorations";
import {applyFormat} from "../src/editor-format";
import {DEFAULT} from "../src/model";
import {applyTextFormat} from "../src/inline-editor";
import {DEFAULT_INLINE} from "../src/inline";
import {Toolbar} from "../src/toolbar";

test("real CodeMirror view applies direction attributes and hides markers on the selected line only", () => {
  const dom = new JSDOM("<div id='editor'></div>", {pretendToBeVisual:true});
  const w = dom.window as unknown as Window & typeof globalThis;
  const substitutions:Record<string,unknown> = {
    window:w,document:w.document,MutationObserver:w.MutationObserver,
    requestAnimationFrame:w.requestAnimationFrame.bind(w),
    cancelAnimationFrame:w.cancelAnimationFrame.bind(w),
    getComputedStyle:w.getComputedStyle.bind(w),HTMLElement:w.HTMLElement,
    DOMRect:w.DOMRect,Node:w.Node,Window:w.Window,Range:w.Range
  };
  const previous = new Map<string,PropertyDescriptor|undefined>();
  for (const [k,v] of Object.entries(substitutions)) {
    previous.set(k,Object.getOwnPropertyDescriptor(globalThis,k));
    Object.defineProperty(globalThis,k,{value:v,configurable:true,writable:true});
  }
  try {
    const view=new EditorView({
      parent:w.document.getElementById("editor")!,
      state:EditorState.create({doc:"before\nشرح Git\nafter", selection:EditorSelection.cursor(7),
        extensions:[decorationPlugin,EditorView.perLineTextDirection.of(true),showPanel.of(view=>new Toolbar(view,{icon:(el,name)=>el.dataset.icon=name,runParagraph:(v,patch)=>{applyFormat(v,patch);},runText:(v,patch)=>{applyTextFormat(v,patch);},toggleBold:v=>{applyTextFormat(v,{bold:true});}}))]})
    });
    try {
      assert.equal(view.dom.querySelectorAll(".mpd-line").length,0);
      applyFormat(view,{direction:"rtl"});
      let rows=Array.from(view.dom.querySelectorAll(".cm-line"));
      assert.equal(rows.length,3);
      assert.equal(rows[0].getAttribute("dir"),null);
      assert.equal(rows[1].getAttribute("dir"),"rtl");
      assert.equal(rows[2].getAttribute("dir"),null);
      assert.ok(!rows[1].textContent?.includes("mpd-marker"));
      assert.ok(rows[1].textContent?.includes("شرح Git"));
      applyFormat(view,DEFAULT);
      rows=Array.from(view.dom.querySelectorAll(".cm-line"));
      assert.equal(rows[1].getAttribute("dir"),null);
      assert.equal(view.state.doc.toString(),"before\nشرح Git\nafter");
      const from=view.state.doc.toString().indexOf("Git");
      view.dispatch({selection:EditorSelection.range(from,from+3)});
      applyTextFormat(view,{color:"#e53935",bold:true,size:"larger"});
      const marks=Array.from(view.dom.querySelectorAll<HTMLElement>(".mpd-inline-text"));
      assert.equal(marks.map(el=>el.textContent).join(""),"Git");
      assert.ok(marks.every(el=>el.classList.contains("mpd-inline-bold")&&el.classList.contains("mpd-inline-size-larger")));
      assert.ok(marks.every(el=>el.style.getPropertyValue("--mpd-inline-color")==="#e53935"));
      assert.ok(!view.dom.querySelector(".cm-content")?.textContent?.includes("mpd-inline-marker"));
      assert.equal(view.dom.querySelectorAll(".cm-line")[1].textContent,"شرح Git");
      applyTextFormat(view,DEFAULT_INLINE);
      assert.equal(view.state.doc.toString(),"before\nشرح Git\nafter");
      assert.equal(view.dom.querySelectorAll(".mpd-inline-text").length,0);
      const toolbar=view.dom.querySelector(".mpd-toolbar")!;
      const controls=Array.from(toolbar.querySelectorAll<HTMLButtonElement>("button"));
      assert.deepEqual(controls.map(b=>b.getAttribute("aria-label")),["Bold","Font Family","Font Size","Font Color","Text Alignment"]);
      assert.equal(toolbar.textContent?.includes("Paragraph Spacing"),false);
      const git=view.state.doc.toString().indexOf("Git");
      view.dispatch({selection:EditorSelection.range(git,git+3)});
      controls[3].click();
      const palette=w.document.querySelector(".mpd-menu-palette")!;
      assert.ok(palette);
      palette.querySelectorAll<HTMLButtonElement>(".mpd-color-swatch")[6].click();
      assert.equal(view.dom.querySelector(".mpd-inline-text")?.textContent,"Git");
      assert.equal(view.dom.querySelector<HTMLElement>(".mpd-inline-text")?.style.getPropertyValue("--mpd-inline-color"),"#e53935");
      controls[4].click();
      const alignment=w.document.querySelector(".mpd-menu")!;
      assert.deepEqual(Array.from(alignment.querySelectorAll(".mpd-menu-label")).map(el=>el.textContent),["Align Left","Center","Align Right","Default Alignment","Left-to-Right","Right-to-Left","Default Direction"]);
      (alignment.querySelectorAll("button")[1] as HTMLButtonElement).click();
      assert.equal(view.dom.querySelectorAll(".cm-line")[1].classList.contains("mpd-a-center"),true);
      assert.equal(view.dom.querySelectorAll(".cm-line")[0].classList.contains("mpd-a-center"),false);
      controls[1].click();
      const family=w.document.querySelector(".mpd-menu-fonts")!;
      const cairo=Array.from(family.querySelectorAll<HTMLButtonElement>(".mpd-font-row")).find(b=>b.querySelector(".mpd-menu-label")?.textContent==="Cairo")!;
      cairo.click();
      const word=view.dom.querySelector<HTMLElement>(".mpd-inline-family")!;
      assert.equal(word.textContent,"Git");
      assert.ok(word.style.getPropertyValue("--mpd-inline-family").includes("Cairo"));
      assert.equal(view.dom.querySelectorAll(".cm-line")[0].classList.contains("mpd-family"),false);



    } finally {view.destroy();}
  } finally {
    for (const [k,desc] of previous) {
      if (desc) Object.defineProperty(globalThis,k,desc);
      else delete (globalThis as Record<string,unknown>)[k];
    }
    dom.window.close();
  }
});
