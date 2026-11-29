// Runs async tasks at most `n` at a time. Title-block reads use it: each holds PDFium while it
// reads, and Print on a 200-page set asks for every page at once, which would hold up the
// preview's renders behind them.

export type Task = () => Promise<unknown>;

export interface Limit {
  /** Queue a task; `first` puts it at the front of the queue. */
  (task: Task, first?: boolean): void;
  /** Move a task still waiting to the front (the same function that was queued); no-op once it has started. */
  promote(task: Task): void;
}

/** A queue running at most `n` tasks at once. */
export function limiter(n: number): Limit {
  const waiting: Task[] = [];
  let running = 0;
  const pump = () => {
    while (running < n && waiting.length) {
      const task = waiting.shift()!;
      running++;
      let p: Promise<unknown>;
      try {
        p = Promise.resolve(task());
      } catch (e) {
        p = Promise.reject(e);
      }
      void p
        .catch(() => {})
        .finally(() => {
          running--;
          pump();
        });
    }
  };
  const add = (task: Task, first = false) => {
    if (first) waiting.unshift(task);
    else waiting.push(task);
    pump();
  };
  add.promote = (task: Task) => {
    const i = waiting.indexOf(task);
    if (i > 0) waiting.unshift(...waiting.splice(i, 1));
  };
  return add;
}

/**
 * `f`, but a call while an earlier one is still running gets that one's result instead of
 * starting another: Ctrl+S pressed twice is one save, not two writing over each other (the
 * roadmap's "Ctrl+S pressed twice isn't guarded"). Only for entry points (a key, a menu): a
 * call from inside `f` itself would wait for itself.
 */
export function single<T>(f: () => Promise<T>): () => Promise<T> {
  let running: Promise<T> | null = null;
  return () => {
    if (running) return running;
    const p = Promise.resolve()
      .then(f)
      .finally(() => {
        if (running === p) running = null;
      });
    running = p;
    return p;
  };
}

/**
 * Run each `f` only once the one before has settled, in the order asked; with nothing before
 * it, at once (synchronously). For the shell's questions: a second `ask()` replaced the one on
 * screen, whose answer then never came, so a "Restore them?" asked over another was neither
 * restored nor discarded, and the next record written for that file went over it
 * (docs/review-full.md, 133). Never for a call made from inside an earlier `f`: it would wait
 * for itself.
 */
export function inTurn(): <T>(f: () => Promise<T>) => Promise<T> {
  let tail: Promise<void> | null = null;
  return <T>(f: () => Promise<T>): Promise<T> => {
    const p = tail ? tail.then(f) : f();
    const done = p.then(
      () => {},
      () => {},
    );
    tail = done;
    void done.then(() => {
      if (tail === done) tail = null;
    });
    return p;
  };
}
