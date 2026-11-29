// Crash recovery: which records this session may delete, and where a restore can go. Pure;
// App.svelte does the reading, writing and asking.
//
// A tab with no unsaved markups used to delete its file's record a second after any change in
// the tab, opening included, so a record a crash left was gone while "Restore them?" was still
// showing (docs/review-0.2.0.md, 2). Now a clean tab deletes only a record this session wrote;
// one left by a crash goes only when the user answers Discard, or a save makes it redundant.

export interface RecoveryIo {
  write(key: string, json: string): void;
  remove(key: string): Promise<void> | void;
}

export class RecoveryRecords {
  /** Keys of the records this session wrote and hasn't deleted since. */
  private readonly mine = new Set<string>();

  constructor(private readonly io: RecoveryIo) {}

  /**
   * Keep a tab's record in step with it: with unsaved markups, write them; without, delete the
   * record only if this session wrote it (a crash's record waits for the user's answer).
   */
  keep(key: string, dirty: boolean, json: () => string): void {
    if (dirty) {
      this.mine.add(key);
      this.io.write(key, json());
    } else if (this.mine.delete(key)) {
      void this.io.remove(key);
    }
  }

  /** Delete the record whoever wrote it: the user said Discard or Don't save, or a save made it redundant. */
  drop(key: string): Promise<void> {
    this.mine.delete(key);
    return Promise.resolve(this.io.remove(key));
  }

  /** Whether this session wrote the record (for tests and diagnostics). */
  wrote(key: string): boolean {
    return this.mine.has(key);
  }
}

/**
 * Where restored markups go once the file's annotations have been read: `here`, into the tab on
 * the canvas; `background`, into the tab's own markups, drawn when it's next shown (possible
 * once the file's annotations are known, since nothing needs hiding in PDFium yet); `keep`,
 * nowhere for now, leaving the record on disk to be offered on the next open. Never dropped.
 */
export function restoreTarget(t: { exists: boolean; active: boolean; docOpen: boolean; read: boolean }): "here" | "background" | "keep" {
  if (!t.exists) return "keep";
  if (t.active && t.docOpen) return "here";
  return t.read ? "background" : "keep";
}

/**
 * What a restore makes the present, once the file's annotations have been read: the record's
 * markups, plus any of the file's annotations the record never knew of (it was written before
 * they were read, so they're in neither its markups nor its `saved`). One in its `saved` but
 * not its markups was deleted before the crash, and stays deleted. Without this, restoring an
 * early record and saving deleted every annotation the file came with (docs/review-0.2.0.md, 8).
 */
export function restoredMarkups<M extends { id: string }>(rec: { markups: M[]; saved: string[] }, file: M[]): M[] {
  const known = new Set([...rec.markups.map((m) => m.id), ...rec.saved]);
  const unknown = file.filter((m) => !known.has(m.id));
  return unknown.length ? [...rec.markups, ...unknown] : rec.markups;
}

/**
 * Whether a record a crash left is offered back, and with what warning. A record whose file has
 * changed since (another size or date), or whose stamp couldn't be read on either side, used to
 * be deleted with no word, losing the markups in it (docs/review-full.md, 131). Now it is offered
 * with a warning that the markups may no longer sit where they did; only a record that can't be
 * read at all (not JSON, no markups) is dropped, as there is nothing in it to offer.
 */
export function recoveryOffer(
  rec: { stamp?: { size: number; mtimeMs: number } | null; markups?: unknown } | null,
  stamp: { size: number; mtimeMs: number } | null,
): { offer: false } | { offer: true; warning: string | null } {
  if (!rec || typeof rec !== "object" || !Array.isArray(rec.markups)) return { offer: false };
  const was = rec.stamp;
  if (!was || !stamp) {
    return { offer: true, warning: "Vellum couldn't tell whether the file has changed since, so they may not sit where they did." };
  }
  if (was.size !== stamp.size || was.mtimeMs !== stamp.mtimeMs) {
    return { offer: true, warning: "The file has changed since, so they may not sit where they did." };
  }
  return { offer: true, warning: null };
}
