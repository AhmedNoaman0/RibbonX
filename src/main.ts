import {Plugin,Notice,setIcon,Editor,Menu} from "obsidian";
import {EditorView,showPanel,getPanel} from "@codemirror/view";
import {Patch} from "./model";
import {formatReadingView} from "./reading";
import {applyFormat} from "./editor-format";
import {applyTextFormat,selectedTextFormats} from "./inline-editor";
import {InlinePatch} from "./inline";
import {decorationPlugin} from "./decorations";
import {MenuPage} from "./menu";
import {Toolbar} from "./toolbar";
import {PaletteLibrary} from "./library";

function runParagraph(view:EditorView,patch:Patch){
  const result=applyFormat(view,patch);
  if(result.skipped)new Notice(`${result.skipped} protected or empty line${result.skipped===1?"":"s"} skipped.`);
  view.focus();
}
function runText(view:EditorView,patch:InlinePatch){
  const result=applyTextFormat(view,patch);
  if(result.empty)new Notice("Select the text you want to format first.");
  else if(result.skipped)new Notice("Some protected Markdown text was skipped.");
  view.focus();
}
function toggleBold(view:EditorView){
  const formats=selectedTextFormats(view);
  runText(view,{bold:!(formats.length>0&&formats.every(f=>f.bold))});
}
function getCM(editor:Editor):EditorView|undefined{
  const view=(editor as unknown as {cm?:EditorView}).cm;return view&&typeof view.dispatch==="function"&&view.state?view:undefined;
}
export default class ManualParagraphDirection extends Plugin{
  async onload(){
    let saveQueue=Promise.resolve();
    const library=new PaletteLibrary(await this.loadData(),snapshot=>{
      saveQueue=saveQueue.catch(()=>{}).then(()=>this.saveData(snapshot)).catch(()=>{new Notice("Could not save formatting preferences.");});
    });
    const toolbarFactory=(view:EditorView)=>new Toolbar(view,{icon:setIcon,runParagraph,runText,toggleBold,library});
    const openMenu=(view:EditorView,page:MenuPage)=>(getPanel(view,toolbarFactory) as Toolbar|null)?.openMenu(page);
    this.registerEditorExtension([decorationPlugin,EditorView.perLineTextDirection.of(true),showPanel.of(toolbarFactory)]);
    this.registerMarkdownPostProcessor(element=>formatReadingView(element));
    const action=(id:string,name:string,fn:(view:EditorView)=>void)=>this.addCommand({
      id,name,editorCallback:editor=>{const view=getCM(editor);if(view)fn(view);else new Notice("Open a Markdown note in editing mode.");}
    });
    const command=(id:string,name:string,patch:Patch)=>action(id,name,view=>runParagraph(view,patch));
    command("rtl","Set selected lines to right-to-left",{direction:"rtl"});
    command("ltr","Set selected lines to left-to-right",{direction:"ltr"});
    command("reset-direction","Reset selected lines' direction",{direction:"default"});
    command("align-left","Align selected lines left",{alignment:"left"});
    command("align-center","Center selected lines",{alignment:"center"});
    command("align-right","Align selected lines right",{alignment:"right"});
    command("reset-alignment","Reset selected lines' alignment",{alignment:"default"});
    action("bold","Toggle bold on selected text",toggleBold);
    action("font-color","Choose selected text color",view=>openMenu(view,"color"));
    action("font-size","Choose selected text size",view=>openMenu(view,"size"));
    action("font-family","Choose selected font family",view=>openMenu(view,"family"));
    action("reset-family","Reset selected font family",view=>runText(view,{family:"default"}));
    action("reset-color","Reset selected text color",view=>runText(view,{color:"default"}));
    action("reset-size","Reset selected text size",view=>runText(view,{size:"default"}));
    this.registerEvent(this.app.workspace.on("editor-menu",(menu:Menu,editor:Editor)=>{
      const view=getCM(editor);if(!view)return;
      const item=(title:string,icon:string,fn:()=>void)=>menu.addItem(i=>i.setTitle(title).setIcon(icon).onClick(fn));
      menu.addSeparator();
      item("Bold","bold",()=>toggleBold(view));
      item("Font Family","type",()=>openMenu(view,"family"));
      item("Font Size","type",()=>openMenu(view,"size"));
      item("Font Color","palette",()=>openMenu(view,"color"));
      item("Text Alignment","align-left",()=>openMenu(view,"alignment"));
    }));
  }
}
