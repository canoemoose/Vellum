// Before a tab closes: "Unsaved markups", then Save, Don't save or Cancel. The save goes to the
// tab that was asked about, even if another tab came to the front while the question was up
// (docs/review-full.md, 2). Pure: the app passes in what it does.

export interface SettleDeps<T> {
  /** Whether the tab has unsaved markups. */
  dirty: (t: T) => boolean;
  /** The id of the tab in front. */
  activeId: () => number | null;
  /** Bring a tab to the front. */
  activate: (id: number) => Promise<void>;
  /** Ask the question; the label chosen, or null. */
  ask: (t: T) => Promise<string | null>;
  /** Save the tab in front. True when saved. */
  saveActive: () => Promise<boolean>;
  /** Don't save: forget its recovery record. */
  discard: (t: T) => void;
}

/** True to go ahead and close it. */
export async function settleTab<T extends { id: number }>(t: T, d: SettleDeps<T>): Promise<boolean> {
  if (!d.dirty(t)) return true;
  if (d.activeId() !== t.id) await d.activate(t.id);
  const a = await d.ask(t);
  if (a === "Save") {
    if (d.activeId() !== t.id) await d.activate(t.id);
    // Still not in front (it couldn't be brought there): saving now would save another tab.
    if (d.activeId() !== t.id) return false;
    return d.saveActive();
  }
  if (a === "Don't save") {
    d.discard(t);
    return true;
  }
  return false;
}
