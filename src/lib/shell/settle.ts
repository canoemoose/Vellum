// Before a tab closes, or Vellum does: "Unsaved markups", then Save, Don't save or Cancel. The
// save goes to the tab that was asked about, even if another tab came to the front while the
// question was up (docs/review-full.md, 2). A tab that can't Save (a save whose reopen failed:
// its file isn't shown) is offered Save a copy instead, which works there; Save would fail with
// no word and cancel the close, leaving only Don't save (docs/review-full.md, 135). Pure: the
// app passes in what it does.

export const SAVE_COPY = "Save a copy…";

export interface SettleDeps<T> {
  /** Whether the tab has unsaved markups. */
  dirty: (t: T) => boolean;
  /** Whether Save can write the tab's file: not after a save whose reopen failed. */
  canSave: (t: T) => boolean;
  /** The id of the tab in front. */
  activeId: () => number | null;
  /** Bring a tab to the front. */
  activate: (id: number) => Promise<void>;
  /** Ask the question with these buttons; the label chosen, or null. */
  ask: (tabs: T[], buttons: string[]) => Promise<string | null>;
  /** Save the tab in front. True when saved. */
  saveActive: () => Promise<boolean>;
  /** Save the tab in front's markups into a copy. True when saved. */
  saveCopy: () => Promise<boolean>;
  /** Don't save: forget its recovery record. */
  discard: (t: T) => void | Promise<void>;
}

/** True to go ahead and close it. */
export async function settleTab<T extends { id: number }>(t: T, d: SettleDeps<T>): Promise<boolean> {
  if (!d.dirty(t)) return true;
  if (d.activeId() !== t.id) await d.activate(t.id);
  const a = await d.ask([t], [d.canSave(t) ? "Save" : SAVE_COPY, "Don't save", "Cancel"]);
  if (a === "Save" || a === SAVE_COPY) {
    if (d.activeId() !== t.id) await d.activate(t.id);
    // Still not in front (it couldn't be brought there): saving now would save another tab.
    if (d.activeId() !== t.id) return false;
    return saveOne(t, d);
  }
  if (a === "Don't save") {
    await d.discard(t);
    return true;
  }
  return false;
}

/** Every tab with unsaved markups, before Vellum closes (window close, update). True to go ahead. */
export async function settleAll<T extends { id: number }>(all: readonly T[], d: SettleDeps<T>): Promise<boolean> {
  const dirty = all.filter(d.dirty);
  if (!dirty.length) return true;
  const save = dirty.length > 1 ? "Save all" : d.canSave(dirty[0]) ? "Save" : SAVE_COPY;
  const a = await d.ask(dirty, [save, "Don't save", "Cancel"]);
  if (a === "Don't save") {
    for (const t of dirty) await d.discard(t);
    return true;
  }
  if (a !== save) return false;
  // Save all: a tab that can't Save is copied instead (its own file picker, titled for a copy).
  for (const t of dirty) {
    await d.activate(t.id);
    if (d.activeId() !== t.id || !(await saveOne(t, d))) return false;
  }
  return true;
}

/**
 * The tab in front, saved however it can be. A copy leaves its recovery record alone, as Save
 * a copy from File does: the markups are still unsaved in this file.
 */
function saveOne<T>(t: T, d: SettleDeps<T>): Promise<boolean> {
  return d.canSave(t) ? d.saveActive() : d.saveCopy();
}
