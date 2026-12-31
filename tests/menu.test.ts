import {test} from "node:test";
import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
import {FormatMenu,MenuPage} from "../src/menu";
import {PaletteLibrary} from "../src/library";
import {DEFAULT,Patch,Format} from "../src/model";
function fixture(page:MenuPage,initial:Format={...DEFAULT},library=new PaletteLibrary()){
  const window=new JSDOM("<button id='anchor'>Tool</button>",{pretendToBeVisual:true}).window;
  const anchor=window.document.getElementById("anchor")!;
  let format={...initial};const applied:Patch[]=[];
  const menu=new FormatMenu({anchor,page,library,formats:()=>[format],apply:patch=>{format={...format,...patch};applied.push(patch);},icon:(el,name)=>{el.dataset.icon=name;}});
  const click=(text:string,root:ParentNode=menu.dom)=>{
    const button=Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find(b=>b.querySelector(".mpd-menu-label")?.textContent===text||b.textContent===text);
    assert.ok(button,"Missing control: "+text);button.click();
  };
  const rightClick=(element:Element)=>{
    element.dispatchEvent(new window.MouseEvent("contextmenu",{bubbles:true,cancelable:true,clientX:100,clientY:100}));
    const context=window.document.querySelector<HTMLElement>(".mpd-entry-context");assert.ok(context);return context;
  };
  return {window,anchor,menu,applied,click,rightClick,library};
}
const rows=(parent:ParentNode)=>Array.from(parent.querySelectorAll(".mpd-menu-label")).map(el=>el.textContent);
test("one alignment dropdown contains alignment AND direction commands",()=>{
  const {menu,anchor,window,click,applied}=fixture("alignment");menu.open();
  assert.deepEqual(rows(menu.dom),["Align Left","Center","Align Right","Default Alignment","Left-to-Right","Right-to-Left","Default Direction"]);
  assert.equal(menu.dom.querySelectorAll(".mpd-direction-icon").length,2);
  click("Center");assert.deepEqual(applied.at(-1),{alignment:"center"});
  menu.open();click("Right-to-Left");assert.deepEqual(applied.at(-1),{direction:"rtl"});
  assert.equal(anchor.getAttribute("aria-expanded"),"false");window.close();
});
test("size has its own dropdown",()=>{
  const {menu,click,applied,window}=fixture("size");menu.open();click("Larger · 130%");assert.deepEqual(applied.at(-1),{size:"larger"});window.close();
});
test("color palette has selectable colors, stored custom input, and default color",()=>{
  const {menu,click,applied,window,library}=fixture("color");menu.open();
  const swatches=menu.dom.querySelectorAll<HTMLButtonElement>(".mpd-color-swatch");assert.equal(swatches.length,25);
  swatches[7].click();assert.deepEqual(applied.at(-1),{color:"#ef6c00"});assert.equal(menu.isOpen,false);
  menu.open();menu.dom.querySelector<HTMLInputElement>("input[type=color]")!.value="#12abef";click("Apply");assert.deepEqual(applied.at(-1),{color:"#12abef"});
  assert.ok(library.entries("colors").others.some(e=>e.value==="#12abef"));
  menu.open();click("Default Color");assert.deepEqual(applied.at(-1),{color:"default"});menu.destroy();window.close();
});
test("right-click colors to favorite, show only two, remove and restore without applying formatting",()=>{
  const {menu,click,window,rightClick,applied,library}=fixture("color");menu.open();
  function red(){return menu.dom.querySelector('[aria-label="Red #e53935"]')!;}
  function blue(){return menu.dom.querySelector('[aria-label="Blue #2365ce"]')!;}
  click("Add to Favorites",rightClick(red()));click("Add to Favorites",rightClick(blue()));
  assert.equal(applied.length,0);
  const top=menu.dom.querySelector('[aria-label="Favorite colors"]')!;
  assert.deepEqual(Array.from(top.querySelectorAll("button")).map(b=>b.getAttribute("aria-label")),["Red #e53935","Blue #2365ce"]);
  assert.equal(menu.dom.querySelectorAll(".mpd-color-swatch").length,25);
  click("Favorites only");assert.equal(menu.dom.querySelectorAll(".mpd-color-swatch").length,2);
  click("Remove from list",rightClick(red()));assert.equal(menu.dom.querySelectorAll(".mpd-color-swatch").length,1);
  assert.equal(library.entries("colors").removed[0].value,"#e53935");
  click("Restore removed (1)");click("Red");click("Back");click("Favorites only");
  assert.equal(menu.dom.querySelectorAll(".mpd-color-swatch").length,25);
  assert.ok(red());assert.equal(applied.length,0);menu.destroy();window.close();
});
test("right-click font options, pinned first, custom installed font name, choose exact family",()=>{
  const {menu,click,window,rightClick,applied,library}=fixture("family");menu.open();
  const find=(name:string)=>Array.from(menu.dom.querySelectorAll(".mpd-font-row")).find(b=>b.querySelector(".mpd-menu-label")?.textContent===name)!;
  click("Add to Favorites",rightClick(find("Noto Sans Arabic")));
  assert.equal(menu.dom.querySelector(".mpd-font-row .mpd-menu-label")?.textContent,"Noto Sans Arabic");
  assert.equal(applied.length,0);
  click("Favorites only");assert.equal(menu.dom.querySelectorAll(".mpd-font-row").length,1);
  const input=menu.dom.querySelector<HTMLInputElement>('input[type=text]')!;input.value="My Installed Font";click("Add");
  assert.ok(find("My Installed Font"));assert.equal(library.favoritesOnly("fonts"),false);
  click("My Installed Font");assert.deepEqual(applied.at(-1),{family:"My Installed Font"});
  menu.open();click("Remove from list",rightClick(find("My Installed Font")));assert.ok(!find("My Installed Font"));
  menu.destroy();window.close();
});
test("Esc closes entry actions first, then the dropdown",()=>{
  const {menu,window,rightClick}=fixture("color");menu.open();rightClick(menu.dom.querySelector(".mpd-color-swatch")!);
  const context=window.document.querySelector(".mpd-entry-context")!;
  context.dispatchEvent(new window.KeyboardEvent("keydown",{key:"Escape",bubbles:true}));assert.equal(menu.isOpen,true);assert.equal(window.document.querySelector(".mpd-entry-context"),null);
  menu.dom.dispatchEvent(new window.KeyboardEvent("keydown",{key:"Escape",bubbles:true}));assert.equal(menu.isOpen,false);window.close();
});
