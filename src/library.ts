import {normalizeColor,normalizeFamily} from "./model";
export type LibraryKind="fonts"|"colors";
export interface ListPreferences {
  custom:string[];
  favorites:string[];
  hidden:string[];
  favoritesOnly:boolean;
}
export interface PalettePreferences {fonts:ListPreferences;colors:ListPreferences;}
export type LibraryEntry={value:string;label:string};
export const PRESET_FONTS=[
  "Arial","Aptos","Calibri","Cambria","Times New Roman","Georgia","Verdana","Tahoma",
  "Trebuchet MS","Courier New","Consolas","DejaVu Sans","DejaVu Serif","DejaVu Sans Mono",
  "Liberation Sans","Liberation Serif","Liberation Mono","Noto Sans","Noto Serif","Noto Sans Arabic",
  "Noto Naskh Arabic","Cairo","Tajawal","Amiri","IBM Plex Sans Arabic","Scheherazade New",
  "Ubuntu","Roboto","Inter","JetBrains Mono"
] as const;
export const PRESET_COLORS:readonly [string,string][]=[
  ["Black","#202124"],["Charcoal","#4b5563"],["Gray","#808080"],["Silver","#b9bdc4"],["White","#ffffff"],
  ["Dark red","#9c1b30"],["Red","#e53935"],["Orange","#ef6c00"],["Gold","#d7a117"],["Yellow","#f0d649"],
  ["Forest green","#167747"],["Green","#2eaa65"],["Teal","#008c95"],["Cyan","#13b2cf"],["Sky blue","#4098e8"],
  ["Blue","#2365ce"],["Navy","#3449a8"],["Purple","#7445b8"],["Magenta","#ba3b9b"],["Pink","#eb77a7"],
  ["Brown","#9c633c"],["Sand","#c0a071"],["Olive","#7b853c"],["Mint","#81d4ac"],["Lavender","#a793e1"]
];
const empty=():ListPreferences=>({custom:[],favorites:[],hidden:[],favoritesOnly:false});
function normalize(kind:LibraryKind,value:unknown):string {
  if(typeof value!=="string")return "default";
  return kind==="colors"?normalizeColor(value):normalizeFamily(value);
}
const key=(kind:LibraryKind,value:string)=>kind==="fonts"?value.toLowerCase():value;
function unique(kind:LibraryKind,values:unknown):string[]{
  if(!Array.isArray(values))return [];
  const seen=new Set<string>(),out:string[]=[];
  for(const item of values.slice(0,1000)){
    const v=normalize(kind,item),k=key(kind,v);
    if(v==="default"||seen.has(k))continue;
    seen.add(k);out.push(v);
  }
  return out;
}
function parse(kind:LibraryKind,value:unknown):ListPreferences{
  if(!value||typeof value!=="object")return empty();
  const v=value as Partial<ListPreferences>;
  return {custom:unique(kind,v.custom),favorites:unique(kind,v.favorites),hidden:unique(kind,v.hidden),favoritesOnly:v.favoritesOnly===true};
}
export class PaletteLibrary {
  private prefs:PalettePreferences;
  constructor(saved?:unknown,private onChange?:(value:PalettePreferences)=>void){
    const s=saved&&typeof saved==="object"?saved as Partial<PalettePreferences>:{};
    this.prefs={fonts:parse("fonts",s.fonts),colors:parse("colors",s.colors)};
  }
  snapshot():PalettePreferences{return JSON.parse(JSON.stringify(this.prefs)) as PalettePreferences;}
  private changed(){this.onChange?.(this.snapshot());}
  private stock(kind:LibraryKind):LibraryEntry[]{
    return kind==="fonts"?PRESET_FONTS.map(value=>({value,label:value})):PRESET_COLORS.map(([label,value])=>({value,label}));
  }
  private all(kind:LibraryKind):LibraryEntry[]{
    const out=this.stock(kind),seen=new Set(out.map(e=>key(kind,e.value)));
    for(const v of this.prefs[kind].custom){
      if(!seen.has(key(kind,v))){out.push({label:kind==="colors"?v.toUpperCase():v,value:v});seen.add(key(kind,v));}
    }
    return out;
  }
  isFavorite(kind:LibraryKind,value:string){return this.prefs[kind].favorites.some(v=>key(kind,v)===key(kind,value));}
  private hidden(kind:LibraryKind,value:string){return this.prefs[kind].hidden.some(v=>key(kind,v)===key(kind,value));}
  favoritesOnly(kind:LibraryKind){return this.prefs[kind].favoritesOnly;}
  setFavoritesOnly(kind:LibraryKind,on:boolean){if(this.prefs[kind].favoritesOnly!==on){this.prefs[kind].favoritesOnly=on;this.changed();}}
  entries(kind:LibraryKind):{favorites:LibraryEntry[];others:LibraryEntry[];removed:LibraryEntry[]}{
    const all=this.all(kind),p=this.prefs[kind];
    const visible=all.filter(e=>!this.hidden(kind,e.value));
    const favorites=p.favorites.flatMap(v=>{const item=visible.find(e=>key(kind,e.value)===key(kind,v));return item?[item]:[];});
    const others=p.favoritesOnly?[]:visible.filter(e=>!this.isFavorite(kind,e.value));
    return {favorites,others,removed:all.filter(e=>this.hidden(kind,e.value))};
  }
  add(kind:LibraryKind,value:string):string|undefined{
    const normalized=normalize(kind,value);if(normalized==="default")return undefined;
    const p=this.prefs[kind],k=key(kind,normalized);
    const existing=this.all(kind).find(e=>key(kind,e.value)===k);
    let dirty=false;
    if(!existing){p.custom.push(normalized);dirty=true;}
    if(this.hidden(kind,normalized)){p.hidden=p.hidden.filter(v=>key(kind,v)!==k);dirty=true;}
    if(dirty)this.changed();
    return existing?.value??normalized;
  }
  toggleFavorite(kind:LibraryKind,value:string){
    const normalized=normalize(kind,value);
    if(normalized==="default"||this.hidden(kind,normalized)||!this.all(kind).some(e=>key(kind,e.value)===key(kind,normalized)))return;
    const p=this.prefs[kind],k=key(kind,normalized);
    if(this.isFavorite(kind,normalized))p.favorites=p.favorites.filter(v=>key(kind,v)!==k);else p.favorites.push(normalized);
    this.changed();
  }
  remove(kind:LibraryKind,value:string){
    const normalized=normalize(kind,value);
    if(normalized==="default"||this.hidden(kind,normalized)||!this.all(kind).some(e=>key(kind,e.value)===key(kind,normalized)))return;
    const p=this.prefs[kind],k=key(kind,normalized);
    p.hidden.push(normalized);p.favorites=p.favorites.filter(v=>key(kind,v)!==k);this.changed();
  }
  restore(kind:LibraryKind,value?:string){
    const p=this.prefs[kind],next=value===undefined?[]:p.hidden.filter(v=>key(kind,v)!==key(kind,value));
    if(next.length===p.hidden.length)return;
    p.hidden=next;this.changed();
  }
}
