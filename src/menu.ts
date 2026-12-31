import type {Format,Patch,FontColor,FontSize} from "./model";
import {normalizeColor,fontFamilyCSS} from "./model";
import {PaletteLibrary,LibraryKind,LibraryEntry} from "./library";
export type IconWriter=(target:HTMLElement,icon:string)=>void;
export type MenuPage="alignment"|"color"|"size"|"family";
export interface MenuOptions {
  anchor:HTMLElement;
  page:MenuPage;
  formats:()=>readonly Format[];
  apply:(patch:Patch)=>void;
  icon:IconWriter;
  library?:PaletteLibrary;
}
export class FormatMenu{
  readonly dom:HTMLElement;
  private doc:Document;
  private win:Window;
  private page:MenuPage;
  private options:MenuOptions;
  private library:PaletteLibrary;
  private openState=false;
  private context:HTMLElement|null=null;
  private restoreMode=false;
  constructor(options:MenuOptions){
    this.options=options;this.page=options.page;this.library=options.library??new PaletteLibrary();
    this.doc=options.anchor.ownerDocument;this.win=this.doc.defaultView!;
    this.dom=this.doc.createElement("div");this.dom.className="mpd-menu";
    this.dom.setAttribute("role","dialog");this.dom.setAttribute("aria-label",options.anchor.getAttribute("aria-label")??"Formatting options");this.dom.tabIndex=-1;
    this.dom.addEventListener("mousedown",e=>{if(!(e.target as HTMLElement).closest("input"))e.preventDefault();});
    this.dom.addEventListener("keydown",this.onKey);
  }
  get isOpen(){return this.openState;}
  toggle(){if(this.openState)this.close();else this.open();}
  open(){
    if(!this.openState){
      this.openState=true;this.restoreMode=false;this.doc.body.append(this.dom);
      this.options.anchor.setAttribute("aria-expanded","true");
      this.doc.addEventListener("pointerdown",this.onOutside,true);
      this.win.addEventListener("resize",this.position);
      this.doc.addEventListener("scroll",this.position,true);
    }
    this.render();this.dom.focus({preventScroll:true});
  }
  private closeContext(){this.context?.remove();this.context=null;}
  close(focusAnchor=false){
    this.closeContext();if(!this.openState)return;
    this.openState=false;this.restoreMode=false;this.dom.remove();this.options.anchor.setAttribute("aria-expanded","false");
    this.doc.removeEventListener("pointerdown",this.onOutside,true);this.win.removeEventListener("resize",this.position);this.doc.removeEventListener("scroll",this.position,true);
    if(focusAnchor)this.options.anchor.focus({preventScroll:true});
  }
  destroy(){this.close();}
  private onOutside=(e:Event)=>{
    const target=e.target as Node;
    if(this.context?.contains(target))return;
    this.closeContext();
    if(!this.dom.contains(target)&&!this.options.anchor.contains(target))this.close();
  };
  private position=()=>{
    if(!this.openState||!this.options.anchor.isConnected){this.close();return;}
    const rect=this.options.anchor.getBoundingClientRect(),margin=8,maxHeight=this.win.innerHeight-2*margin;
    this.dom.style.maxHeight=Math.max(80,maxHeight)+"px";this.dom.style.maxWidth=Math.max(160,this.win.innerWidth-2*margin)+"px";
    const w=this.dom.offsetWidth,h=this.dom.offsetHeight;
    const left=Math.max(margin,Math.min(rect.left,this.win.innerWidth-w-margin)),below=rect.bottom+5,above=rect.top-h-5;
    const top=below+h<=this.win.innerHeight-margin?below:above>=margin?above:Math.max(margin,Math.min(below,this.win.innerHeight-h-margin));
    this.dom.style.left=left+"px";this.dom.style.top=top+"px";
  };
  private onKey=(e:KeyboardEvent)=>{
    if(e.key==="Escape"){
      e.preventDefault();e.stopPropagation();
      if(this.context){this.closeContext();this.dom.focus({preventScroll:true});}
      else if(this.restoreMode){this.restoreMode=false;this.render();}
      else this.close(true);
      return;
    }
    if((e.target as HTMLElement).matches("input")&&e.key!=="Tab")return;
    if(!["ArrowDown","ArrowUp","Home","End","Tab"].includes(e.key))return;
    const scope=this.context??this.dom;
    const buttons=Array.from(scope.querySelectorAll<HTMLElement>("button:not([disabled]),input:not([disabled])"));if(!buttons.length)return;
    const active=buttons.indexOf(this.doc.activeElement as HTMLElement);e.preventDefault();
    const backwards=e.key==="ArrowUp"||(e.key==="Tab"&&e.shiftKey);
    const idx=e.key==="Home"?0:e.key==="End"?buttons.length-1:active<0?(backwards?buttons.length-1:0):((active+(backwards?-1:1)+buttons.length)%buttons.length);
    buttons[idx].focus({preventScroll:true});buttons[idx].scrollIntoView?.({block:"nearest"});
  };
  private all<K extends keyof Format>(key:K,value:Format[K]){
    const values=this.options.formats();return values.length>0&&values.every(v=>v[key]===value);
  }
  private apply(patch:Patch){this.close();this.options.apply(patch);}
  private icon(name:string){
    const node=this.doc.createElement("span");node.className="mpd-menu-icon";node.setAttribute("aria-hidden","true");
    if(name==="dir-ltr"||name==="dir-rtl"){
      node.classList.add("mpd-direction-icon");node.dir="ltr";node.textContent=name==="dir-ltr"?"▸¶":"¶◂";
    }else if(name==="font-color"){
      node.classList.add("mpd-font-color-icon");node.textContent="A";
      const colors=this.options.formats().map(f=>f.color);
      if(colors.length&&colors[0]!=="default"&&colors.every(c=>c===colors[0]))node.style.setProperty("--mpd-icon-color",colors[0]);
    }else this.options.icon(node,name);
    return node;
  }
  private separator(){
    const line=this.doc.createElement("div");line.className="mpd-menu-separator";line.setAttribute("role","separator");this.dom.append(line);
  }
  private section(label:string){
    const heading=this.doc.createElement("div");heading.className="mpd-menu-section";heading.textContent=label;this.dom.append(heading);
  }
  private row(label:string,icon:string,fn:()=>void,opts:{active?:boolean;parent?:HTMLElement}={}){
    const b=this.doc.createElement("button");b.type="button";b.className="mpd-menu-row";
    b.append(this.icon(icon));const text=this.doc.createElement("span");text.textContent=label;text.className="mpd-menu-label";b.append(text);
    if(opts.active!==undefined){b.setAttribute("aria-pressed",String(opts.active));if(opts.active)b.classList.add("is-selected");}
    if(opts.active)b.append(this.icon("check"));b.addEventListener("click",fn);(opts.parent??this.dom).append(b);return b;
  }
  private bindEntry(element:HTMLElement,kind:LibraryKind,entry:LibraryEntry){
    element.title=`${entry.label} · Right-click for options`;
    element.addEventListener("contextmenu",event=>{event.preventDefault();event.stopPropagation();this.showEntryActions(kind,entry,event.clientX,event.clientY);});
    element.addEventListener("keydown",event=>{
      if(event.key==="ContextMenu"||(event.shiftKey&&event.key==="F10")){
        event.preventDefault();event.stopPropagation();const rect=element.getBoundingClientRect();this.showEntryActions(kind,entry,rect.left,rect.bottom);
      }
    });
  }
  private showEntryActions(kind:LibraryKind,entry:LibraryEntry,x:number,y:number){
    this.closeContext();
    const context=this.doc.createElement("div");context.className="mpd-menu mpd-entry-context";context.setAttribute("role","dialog");context.setAttribute("aria-label",`${entry.label} options`);context.tabIndex=-1;
    this.context=context;this.doc.body.append(context);
    context.addEventListener("mousedown",e=>e.preventDefault());
    context.addEventListener("contextmenu",e=>e.preventDefault());
    context.addEventListener("keydown",this.onKey);
    const favorite=this.library.isFavorite(kind,entry.value);
    this.row(favorite?"Remove from Favorites":"Add to Favorites",favorite?"star-off":"star",()=>{
      this.library.toggleFavorite(kind,entry.value);this.closeContext();this.render();
    },{parent:context});
    this.row("Remove from list","trash-2",()=>{
      this.library.remove(kind,entry.value);this.closeContext();this.render();
    },{parent:context});
    context.style.left=Math.max(8,Math.min(x,this.win.innerWidth-context.offsetWidth-8))+"px";
    context.style.top=Math.max(8,Math.min(y,this.win.innerHeight-context.offsetHeight-8))+"px";
    context.focus({preventScroll:true});
  }
  private colorGrid(entries:LibraryEntry[],favorite=false){
    if(!entries.length)return;
    const grid=this.doc.createElement("div");grid.className="mpd-color-grid";grid.setAttribute("aria-label",favorite?"Favorite colors":"Text color palette");
    for(const entry of entries){
      const color=normalizeColor(entry.value),swatch=this.doc.createElement("button");swatch.type="button";swatch.className="mpd-color-swatch";
      swatch.style.setProperty("--mpd-swatch",color);swatch.setAttribute("aria-label",`${entry.label} ${color}`);
      swatch.setAttribute("aria-pressed",String(this.all("color",color)));
      swatch.addEventListener("click",()=>this.apply({color}));this.bindEntry(swatch,"colors",entry);grid.append(swatch);
    }
    this.dom.append(grid);
  }
  private fontRows(entries:LibraryEntry[]){
    for(const entry of entries){
      const button=this.row(entry.label,"type",()=>this.apply({family:entry.value}),{active:this.all("family",entry.value)});
      button.classList.add("mpd-font-row");const label=button.querySelector<HTMLElement>(".mpd-menu-label")!;
      label.style.fontFamily=fontFamilyCSS(entry.value);
      this.bindEntry(button,"fonts",entry);
    }
  }
  private restoreRows(kind:LibraryKind){
    this.row("Back","arrow-left",()=>{this.restoreMode=false;this.render();});this.separator();
    this.section("Restore removed items");const removed=this.library.entries(kind).removed;
    if(!removed.length){this.section("No removed items");return;}
    for(const entry of removed){
      const b=this.row(entry.label,"rotate-ccw",()=>{this.library.restore(kind,entry.value);this.render();});
      if(kind==="colors"){const swatch=this.doc.createElement("span");swatch.className="mpd-restore-swatch";swatch.style.setProperty("--mpd-swatch",entry.value);b.append(swatch);}
    }
  }
  private renderLibrary(kind:LibraryKind){
    if(this.restoreMode){this.restoreRows(kind);return;}
    const entries=this.library.entries(kind);
    const only=this.library.favoritesOnly(kind);
    const filter=this.row("Favorites only","star",()=>{this.library.setFavoritesOnly(kind,!only);this.render();},{active:only});
    filter.classList.add("mpd-favorites-filter");
    if(entries.favorites.length){
      this.section("Favorites");if(kind==="colors")this.colorGrid(entries.favorites,true);else this.fontRows(entries.favorites);
      this.separator();
    }else if(only)this.section("No favorites yet");
    if(kind==="colors"){
      this.row("Default Color","font-color",()=>this.apply({color:"default"}),{active:this.all("color","default")});
      if(entries.others.length){if(entries.favorites.length)this.section("Colors");this.colorGrid(entries.others);}
    }else{
      this.row("Default Font","type",()=>this.apply({family:"default"}),{active:this.all("family","default")});
      if(entries.others.length){if(entries.favorites.length)this.section("Fonts");this.fontRows(entries.others);}
    }
    this.separator();
    if(kind==="colors"){
      const custom=this.doc.createElement("div");custom.className="mpd-custom-color";
      const label=this.doc.createElement("label");label.textContent="Custom color";
      const input=this.doc.createElement("input");input.type="color";input.setAttribute("aria-label","Custom font color");
      const value=this.options.formats()[0]?.color;input.value=value&&value!=="default"?value:"#e53935";
      label.append(input);custom.append(label);
      const apply=this.doc.createElement("button");apply.type="button";apply.textContent="Apply";
      apply.addEventListener("click",()=>{const color=normalizeColor(input.value);this.library.add("colors",color);this.apply({color});});
      custom.append(apply);this.dom.append(custom);
    }else{
      const custom=this.doc.createElement("div");custom.className="mpd-custom-font";
      const input=this.doc.createElement("input");input.type="text";input.placeholder="Installed font name";input.maxLength=80;input.setAttribute("aria-label","Installed font name");
      const button=this.doc.createElement("button");button.type="button";button.textContent="Add";
      const add=()=>{const value=this.library.add("fonts",input.value);if(value){this.library.setFavoritesOnly("fonts",false);this.render();}else{input.setCustomValidity("Enter a valid installed font family name.");input.reportValidity();}};
      input.addEventListener("input",()=>input.setCustomValidity(""));input.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();add();}});
      button.addEventListener("click",add);custom.append(input,button);this.dom.append(custom);
    }
    if(entries.removed.length){
      this.separator();this.row(`Restore removed (${entries.removed.length})`,"rotate-ccw",()=>{this.restoreMode=true;this.render();});
    }
  }
  private render(){
    this.closeContext();this.dom.replaceChildren();this.dom.classList.toggle("mpd-menu-palette",this.page==="color");
    this.dom.classList.toggle("mpd-menu-fonts",this.page==="family");
    if(this.page==="alignment"){
      for(const [label,icon,value] of [["Align Left","align-left","left"],["Center","align-center","center"],["Align Right","align-right","right"],["Default Alignment","rotate-ccw","default"]] as const)
        this.row(label,icon,()=>this.apply({alignment:value}),{active:this.all("alignment",value)});
      this.separator();
      this.row("Left-to-Right","dir-ltr",()=>this.apply({direction:"ltr"}),{active:this.all("direction","ltr")});
      this.row("Right-to-Left","dir-rtl",()=>this.apply({direction:"rtl"}),{active:this.all("direction","rtl")});
      this.row("Default Direction","rotate-ccw",()=>this.apply({direction:"default"}),{active:this.all("direction","default")});
    }else if(this.page==="size"){
      for(const [value,label] of [["small","Small · 90%"],["default","Default · 100%"],["large","Large · 115%"],["larger","Larger · 130%"],["largest","Largest · 150%"]] as const satisfies readonly (readonly [FontSize,string])[])
        this.row(label,"type",()=>this.apply({size:value}),{active:this.all("size",value)});
    }else this.renderLibrary(this.page==="color"?"colors":"fonts");
    this.position();this.dom.focus({preventScroll:true});
  }
}
