import {test} from "node:test";
import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
import MarkdownIt from "markdown-it";
import {encode,DEFAULT} from "../src/model";
import {formatReadingView} from "../src/reading";
const rtl = encode({...DEFAULT,direction:"rtl"});
const ltr = encode({...DEFAULT,direction:"ltr",alignment:"center"});
const md = new MarkdownIt({html:true});
function render(markdown:string, breaks=false) {
  const parser = new MarkdownIt({html:true,breaks});
  const dom = new JSDOM("<main>"+parser.render(markdown)+"</main>");
  const root = dom.window.document.querySelector("main")!;
  formatReadingView(root);
  return root;
}
test("selected paragraph only is formatted; bold and links remain", () => {
  const root = render("Left\n\n"+rtl+"**شرح** [link](https://example.com)\n\nRight");
  const p = root.querySelectorAll("p");
  assert.equal(p[0].getAttribute("dir"),null);
  assert.equal(p[1].getAttribute("dir"),"rtl");
  assert.equal(p[2].getAttribute("dir"),null);
  assert.equal(p[1].querySelector("strong")?.textContent,"شرح");
  assert.equal(p[1].querySelector("a")?.textContent,"link");
  assert.equal(root.querySelectorAll(".mpd-marker").length,0);
});
for (const breaks of [false,true]) {
  test("soft/hard reading lines stay independent; breaks="+breaks, () => {
    const root = render("before\n"+rtl+"شرح Git\nafter\n"+ltr+"English\nlast",breaks);
    const formatted = root.querySelectorAll<HTMLElement>(".mpd-reading-formatted");
    assert.equal(formatted.length,2);
    assert.equal(formatted[0].textContent,"شرح Git");
    assert.equal(formatted[0].getAttribute("dir"),"rtl");
    assert.equal(formatted[1].textContent,"English");
    assert.equal(formatted[1].getAttribute("dir"),"ltr");
    assert.equal(root.querySelector("p")?.getAttribute("dir"),null);
    assert.equal(root.querySelectorAll(".mpd-marker").length,0);
  });
}
test("marker shifted by typing does not omit preceding text", ()=>{
  const root=render("first\ntext before "+rtl+"نص\nlast");
  assert.equal(root.querySelector(".mpd-reading-formatted")?.textContent,"text before نص");
});
test("heading and list styles do not affect unmatched siblings",()=>{
  const root=render("# "+rtl+"Heading\n\n- "+rtl+"first\n- second");
  assert.equal(root.querySelector("h1")?.getAttribute("dir"),"rtl");
  const li=root.querySelectorAll("li");
  assert.equal(li[0].getAttribute("dir"),"rtl");
  assert.equal(li[1].getAttribute("dir"),null);
});

test("new formatting is applied only to marked reading lines and preserves native Markdown", ()=>{
  const rich=encode({...DEFAULT,direction:"rtl",bold:true,color:"#124abc",size:"larger",spacing:12});
  const root=render("before\n"+rich+"**شرح** Git\nafter");
  const line=root.querySelector<HTMLElement>(".mpd-reading-formatted")!;
  assert.equal(line.textContent,"شرح Git");
  assert.equal(line.querySelector("strong")?.textContent,"شرح");
  for(const c of ["mpd-d-rtl","mpd-b-bold","mpd-color","mpd-s-larger"])assert.ok(line.classList.contains(c));
  assert.equal(line.style.getPropertyValue("--mpd-text-color"),"#124abc");
  assert.equal(line.classList.contains("mpd-p-12"),false);
  assert.equal(root.querySelectorAll(".mpd-reading-formatted").length,1);
  assert.ok(!root.querySelector("p")?.classList.contains("mpd-color"));
});
