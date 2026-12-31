import {EditorView,ViewUpdate,Panel} from "@codemirror/view";
import {Format,Patch,selectedLines,formatOf} from "./model";
import {InlinePatch} from "./inline";
import {selectedTextFormats} from "./inline-editor";
import {FormatMenu,MenuPage,IconWriter} from "./menu";
import {PaletteLibrary} from "./library";
export interface ToolbarActions {
  icon:IconWriter;
  library?:PaletteLibrary;
  runParagraph:(view:EditorView,patch:Patch)=>void;
  runText:(view:EditorView,patch:InlinePatch)=>void;
  toggleBold:(view:EditorView)=>void;
}
function selectedParagraphFormats(view:EditorView):Format[]{
  return selectedLines(view.state.doc,view.state.selection.ranges).map(n=>formatOf(view.state.doc.line(n).text));
}
export class Toolbar implements Panel{
  readonly dom:HTMLElement;
  top=true;
  private menus=new Map<MenuPage,FormatMenu>();
  private buttons=new Map<MenuPage,HTMLButtonElement>();
  private bold:HTMLButtonElement;
  private colorIcon:HTMLElement;
  private sizeLabel:HTMLElement;
  private familyLabel:HTMLElement;
  constructor(private view:EditorView,private actions:ToolbarActions){
    const doc=view.dom.ownerDocument;
    this.dom=doc.createElement("div");this.dom.className="mpd-toolbar";
    this.dom.setAttribute("role","toolbar");this.dom.setAttribute("aria-label","Text formatting");
    this.bold=doc.createElement("button");this.bold.type="button";this.bold.className="mpd-tool mpd-bold-button";
    this.bold.title="Bold selected text";this.bold.setAttribute("aria-label","Bold");this.bold.setAttribute("aria-pressed","false");
    const boldIcon=doc.createElement("span");boldIcon.className="mpd-trigger-icon";this.actions.icon(boldIcon,"bold");
    this.bold.append(boldIcon);this.bold.addEventListener("mousedown",e=>e.preventDefault());
    this.bold.addEventListener("click",()=>{this.closeMenus();this.actions.toggleBold(this.view);});
    this.dom.append(this.bold);
    const family=this.dropdown("family","Font Family","type");
    this.familyLabel=family.querySelector(".mpd-trigger-label")!;
    const size=this.dropdown("size","Font Size","type");
    this.sizeLabel=size.querySelector(".mpd-trigger-label")!;
    const color=this.dropdown("color","Font Color","font-color");
    this.colorIcon=color.querySelector(".mpd-font-color-icon")!;
    const separator=doc.createElement("span");separator.className="mpd-tool-divider";separator.setAttribute("aria-hidden","true");this.dom.append(separator);
    this.dropdown("alignment","Text Alignment","align-left");
    this.refresh();
  }
  private dropdown(page:MenuPage,label:string,icon:string){
    const doc=this.dom.ownerDocument,button=doc.createElement("button");
    button.type="button";button.className="mpd-tool mpd-dropdown";button.title=label;
    button.setAttribute("aria-label",label);button.setAttribute("aria-haspopup","dialog");button.setAttribute("aria-expanded","false");
    const glyph=doc.createElement("span");glyph.className="mpd-trigger-icon";
    if(icon==="font-color"){glyph.classList.add("mpd-font-color-icon");glyph.textContent="A";}
    else this.actions.icon(glyph,icon);
    const text=doc.createElement("span");text.className="mpd-trigger-label";text.textContent=label;
    const arrow=doc.createElement("span");arrow.className="mpd-trigger-chevron";this.actions.icon(arrow,"chevron-down");
    button.append(glyph,text,arrow);this.dom.append(button);
    const isText=page==="size"||page==="color"||page==="family";
    const menu=new FormatMenu({anchor:button,page,formats:()=>isText?selectedTextFormats(this.view):selectedParagraphFormats(this.view),
      apply:patch=>isText?this.actions.runText(this.view,patch):this.actions.runParagraph(this.view,patch),icon:this.actions.icon,library:this.actions.library});
    this.menus.set(page,menu);this.buttons.set(page,button);
    button.addEventListener("mousedown",e=>e.preventDefault());
    button.addEventListener("click",()=>{const was=menu.isOpen;this.closeMenus();if(!was)menu.open();});
    button.addEventListener("keydown",e=>{if(e.key==="ArrowDown"){e.preventDefault();this.openMenu(page);}});
    return button;
  }
  private closeMenus(){for(const menu of this.menus.values())menu.close();}
  openMenu(page:MenuPage){this.closeMenus();this.menus.get(page)?.open();}
  update(update:ViewUpdate){
    if(update.selectionSet||update.docChanged){this.closeMenus();this.refresh();}
  }
  private refresh(){
    const fonts=selectedTextFormats(this.view);
    const active=fonts.length>0&&fonts.every(f=>f.bold);
    this.bold.setAttribute("aria-pressed",String(active));
    const color=fonts.length&&fonts.every(f=>f.color===fonts[0].color)?fonts[0].color:"default";
    if(color!=="default")this.colorIcon.style.setProperty("--mpd-icon-color",color);
    else this.colorIcon.style.removeProperty("--mpd-icon-color");
    const size=fonts.length&&fonts.every(f=>f.size===fonts[0].size)?fonts[0].size:"default";
    const percents={default:"100%",small:"90%",large:"115%",larger:"130%",largest:"150%"};
    this.sizeLabel.textContent=size==="default"?"Font Size":percents[size];
    const family=fonts.length&&fonts.every(f=>f.family===fonts[0].family)?fonts[0].family:"default";
    this.familyLabel.textContent=family==="default"?"Font Family":family;
    const para=selectedParagraphFormats(this.view);
    const align=para.length&&para.every(f=>f.alignment===para[0].alignment)?para[0].alignment:"default";
    const alignIcon=this.buttons.get("alignment")?.querySelector<HTMLElement>(".mpd-trigger-icon");
    if(alignIcon){alignIcon.replaceChildren();this.actions.icon(alignIcon,align==="center"?"align-center":align==="right"?"align-right":"align-left");}
  }
  destroy(){for(const menu of this.menus.values())menu.destroy();}
}
