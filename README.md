# RibbonX for Obsidian v1.3.0

Compact horizontal formatting toolbar for Obsidian. The five controls are **Bold**, **Font Family**, **Font Size**, **Font Color**, and **Text Alignment**. The Text Alignment dropdown also includes Left-to-Right, Right-to-Left and their independent default options. There is no separate direction button or Paragraph Spacing feature.

## Install or update

Close Obsidian or disable the old copy of the plugin. Extract the included `manual-paragraph-direction` directory into the vault's `.obsidian/plugins/` directory and overwrite files. Enable the plugin under Settings → Community plugins. The plugin ID is unchanged and the package includes its built main.js; no npm install is needed for normal use. Do not delete the plugin folder's data.json when updating.

## Text and paragraph controls

Select the words to format. Bold, Font Family, Font Size and Font Color affect only the selected characters, not neighboring words. Text Alignment and direction affect only the line(s) containing the cursor or selection. The plugin does not set formatting on unrelated paragraphs or automatically detect language.

Font Family includes common Arabic and Latin font family names. If a family is not listed, type the installed font's exact family name in **Installed font name** and click **Add**. The font must already exist on the user's system; the plugin does not download, install or delete fonts. Obsidian's theme font is the fallback for an unavailable font. Selecting Default Font resets the selected text's custom family.

## Favorites and shorter lists

Both Font Family and Font Color support:

- Right-click a font name or color swatch (or press Shift+F10 with the entry focused) to open its options.
- **Add to Favorites** pins the item in the Favorites section at the top.
- **Remove from Favorites** unpins it without removing the original.
- **Remove from list** hides the item from the dropdown only. It does not uninstall a system font, alter text already formatted or delete a note.
- **Favorites only** shows the pinned items instead of the full catalogue. Turn it off to show all unhidden items.
- **Restore removed (N)** opens a list of hidden entries; click an entry to restore it. Restoration returns an item to the ordinary list, not automatically to Favorites.
- Custom colors chosen using the color picker are retained in the color list. Added fonts are retained in the font list.

Preferences are saved per vault in the plugin's data.json using Obsidian's plugin storage. The two lists have independent favorites, hidden items and filters.

## Persistence and compatibility

The plugin saves formatting as hidden HTML marker spans in Markdown. Existing v1.0–1.2 notes remain compatible. The new family marker uses a hex-encoded, validated font name to preserve portable Markdown. Original text remains intact. Native Markdown syntax is preserved; protected syntax such as code, links, tables, frontmatter and inline math is skipped where markers could damage it. The Bold button controls the plugin's font-weight formatting, not native Markdown bold syntax.

Earlier paragraph font formatting is migrated to character-range styling when an explicit word-level formatting edit is made on that line. If a manually split inline marker pair no longer matches on the same line, its formatting is ignored instead of spreading to other lines; select the text again to repair the range.

The plugin has no runtime external service or network dependency. Font availability and unusual third-party theme rendering can differ.

## Development

Built main.js, source, styles, manifest and automated tests are included.

```bash
npm ci --legacy-peer-deps
npm run typecheck
npm test
npm run build
```

40 automated tests passed, including the actual toolbar on a CodeMirror view in jsdom, exact word styling with a font family, backwards compatibility, merged alignment/direction, favoriting and hiding colors/fonts via context menus, favorites-only filtering, individual restoration, and settings reload. Native Obsidian, the system's installed font availability and device-specific theme rendering have not been tested here.
