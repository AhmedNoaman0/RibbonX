import { EditorSelection } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { DEFAULT, Format, Patch, selectedLines, cleanLine, protectedLines, changesForLine } from "./model";

interface Outcome { changed: number; skipped: number; }
export function applyFormat(view: EditorView, patch: Patch): Outcome {
  const state = view.state;
  const doc = state.doc;
  const selected = selectedLines(doc, state.selection.ranges);
  const lines = Array.from({length: doc.lines}, (_, i) => doc.line(i + 1).text);
  const protectedSet = protectedLines(lines);
  const changes: {from: number; to: number; insert: string}[] = [];
  let changed = 0, skipped = 0;
  for (const n of selected) {
    const line = doc.line(n);
    // Removing our existing metadata is always possible, even if a line is now protected.
    const removing = Object.keys(patch).every(key => patch[key as keyof Format] === DEFAULT[key as keyof Format]);
    if (!removing && (protectedSet.has(n - 1) || !cleanLine(line.text).trim())) {
      skipped++;
      continue;
    }
    const edits = changesForLine(line.text, line.from, patch);
    if (edits.length) { changed++; changes.push(...edits); }
  }
  if (changes.length) {
    const changeSet = state.changes(changes);
    const mapped = state.selection.ranges.map(r => {
      // Keep caret on the text side of a newly inserted or replaced invisible marker.
      if (r.empty) return EditorSelection.cursor(changeSet.mapPos(r.head, 1));
      const low = changeSet.mapPos(r.from, -1);
      const high = changeSet.mapPos(r.to, 1);
      return r.anchor <= r.head ? EditorSelection.range(low, high) : EditorSelection.range(high, low);
    });
    view.dispatch({
      changes: changeSet,
      selection: EditorSelection.create(mapped, state.selection.mainIndex),
      userEvent: "input.mpd-format"
    });
  }
  return {changed, skipped};
}

