// Which dialogs are up: the one list both the keyboard's modal check and the hold on arriving
// files use. Pure: the app passes in what's open.

export interface OpenDialogs {
  /** A question (ask): Unsaved markups, Couldn't save, ... */
  question: boolean;
  /** A dialog of the shell's (properties, settings, ...). */
  dialog: boolean;
  /** The password prompt for a protected file. */
  password: boolean;
  /** Signatures, or its drawing pad. */
  signatures: boolean;
  /** Manage stamps. */
  stamps: boolean;
  /** Calibrate's length dialog, on the tab in front (on another tab it's hidden). */
  calibrating: boolean;
}

/**
 * True while a dialog owns the keyboard and the drawing behind it. Every one of them: the
 * password, Signatures, Manage stamps and Calibrate dialogs once weren't counted, so with focus
 * out of the box Delete, Ctrl+Z and Ctrl+Tab acted on the drawing behind (docs/review-full.md, 59).
 */
export function dialogOpen(d: OpenDialogs): boolean {
  return d.question || d.dialog || d.password || d.signatures || d.stamps || d.calibrating;
}
