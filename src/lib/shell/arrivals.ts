// One thing at a time on the tab in front (docs/review-full.md, 2 to 5). Files arriving
// (dropped on the window, forwarded from Explorer, the launch file, Open) wait while a
// question, a dialog, a password prompt or a save is waiting on the tab in front, and open one
// by one afterwards, in the order they came. Each waits for the one before it to settle too: a
// protected file's password prompt holds the files behind it. Pure; the app says what "busy"
// is and pokes the queue whenever it might have stopped being.

export class Arrivals {
  private waiting: string[] = [];
  private running = false;
  private idle: Array<() => void> = [];

  /**
   * `busy`: whether something is waiting on the tab in front. `open`: open one file as a tab
   * (or switch to it), resolving once it has opened or failed or asked for a password.
   */
  constructor(
    private readonly busy: () => boolean,
    private readonly open: (path: string) => Promise<void>,
  ) {}

  /** Files have arrived: open them in turn once nothing is waiting. Resolves when all have opened. */
  push(paths: string[]): Promise<void> {
    this.waiting.push(...paths);
    const done = new Promise<void>((r) => this.idle.push(r));
    void this.pump();
    return done;
  }

  /** Something may have stopped waiting: carry on with the files held. */
  poke(): void {
    void this.pump();
  }

  /** Files waiting to open. */
  get held(): readonly string[] {
    return this.waiting;
  }

  private async pump(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      while (this.waiting.length && !this.busy()) {
        const path = this.waiting.shift()!;
        await this.open(path).catch((e) => console.error("open failed:", String((e as Error)?.message ?? e)));
      }
    } finally {
      this.running = false;
    }
    if (!this.waiting.length) {
      const idle = this.idle;
      this.idle = [];
      for (const r of idle) r();
    }
  }
}
