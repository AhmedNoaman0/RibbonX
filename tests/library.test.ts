import {test} from "node:test";
import assert from "node:assert/strict";
import {PaletteLibrary} from "../src/library";
test("favorites, removal and only-favorites survive preference reload separately for color and fonts",()=>{
  let saved:unknown;
  const lib=new PaletteLibrary(undefined,value=>saved=value);
  lib.toggleFavorite("colors","#e53935");lib.toggleFavorite("colors","#2365ce");lib.setFavoritesOnly("colors",true);
  lib.remove("colors","#202124");lib.toggleFavorite("fonts","Noto Sans Arabic");
  lib.remove("fonts","Arial");
  const reread=new PaletteLibrary(saved);
  assert.deepEqual(reread.entries("colors").favorites.map(e=>e.value),["#e53935","#2365ce"]);
  assert.equal(reread.entries("colors").others.length,0);
  assert.deepEqual(reread.entries("colors").removed.map(e=>e.value),["#202124"]);
  assert.equal(reread.entries("fonts").favorites[0].value,"Noto Sans Arabic");
  assert.equal(reread.entries("fonts").removed[0].value,"Arial");
  assert.equal(reread.favoritesOnly("fonts"),false);
});
test("custom names and colors are validated, deduplicated case-insensitively and can be restored",()=>{
  const lib=new PaletteLibrary();
  assert.equal(lib.add("fonts",'bad"; color:red'),undefined);
  assert.equal(lib.add("fonts","  خط عربي  "),"خط عربي");
  assert.equal(lib.add("fonts","noto sans arabic"),"Noto Sans Arabic");
  assert.equal(lib.add("colors","#AABBCC"),"#aabbcc");lib.add("colors","#aabbcc");
  assert.equal(lib.entries("colors").others.filter(e=>e.value==="#aabbcc").length,1);
  lib.remove("fonts","خط عربي");assert.equal(lib.entries("fonts").removed[0].value,"خط عربي");
  lib.restore("fonts","خط عربي");assert.ok(lib.entries("fonts").others.some(e=>e.value==="خط عربي"));
  lib.remove("fonts","default");assert.equal(lib.entries("fonts").removed.length,0);
});
