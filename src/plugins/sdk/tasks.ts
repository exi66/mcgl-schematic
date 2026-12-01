import i18next from 'i18next';

// The task runner: one way for a plugin to do slow work (a request, a long computation) so that it can be cancelled,
// times out, reports progress, and fails in one shape. A task is a function of a context; the runner never throws.

export interface TaskContext {
  /** Aborted by `cancel()`, by the timeout, or by the caller's own signal. Pass it to `fetch`. */
  readonly signal: AbortSignal;
  /** Reports progress, 0…1 (the last value is kept). */
  progress(fraction: number): void;
}

export type TaskState = 'running' | 'done' | 'failed' | 'cancelled' | 'timeout';

/** What a failed task says: a message for the user, and the original error. */
export class TaskError extends Error {
  constructor(
    message: string,
    readonly kind: 'failed' | 'timeout',
    readonly original?: unknown,
  ) {
    super(message);
  }
}

export type TaskResult<T> =
  { ok: true; value: T } | { ok: false; state: 'failed' | 'cancelled' | 'timeout'; error: TaskError | null };

export interface TaskOptions {
  /** Milliseconds before the task is aborted (default: none). */
  timeout?: number;
  /** An outer signal (the window closing, say): aborting it cancels the task. */
  signal?: AbortSignal;
  onProgress?(fraction: number): void;
}

export interface Task<T> {
  /** Settles with the outcome; never rejects. */
  readonly result: Promise<TaskResult<T>>;
  readonly state: TaskState;
  readonly progress: number;
  cancel(): void;
}

/** The message of an error for the user: the text of an Error, or a general one. */
export function errorMessage(e: unknown): string {
  if (e instanceof Error && e.message) return e.message;
  return i18next.t('plugins.taskFailed');
}

export function runTask<T>(work: (ctx: TaskContext) => Promise<T>, options: TaskOptions = {}): Task<T> {
  const controller = new AbortController();
  let state: TaskState = 'running';
  let progress = 0;
  let timedOut = false;

  const aborted = new Promise<never>((_, reject) =>
    controller.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), {
      once: true,
    }),
  );
  aborted.catch(() => {});

  const timer =
    options.timeout === undefined
      ? null
      : setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, options.timeout);
  const onOuterAbort = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  else options.signal?.addEventListener('abort', onOuterAbort, { once: true });

  const ctx: TaskContext = {
    signal: controller.signal,
    progress(fraction) {
      if (state !== 'running') return;
      progress = Math.min(1, Math.max(0, fraction));
      options.onProgress?.(progress);
    },
  };

  const result = (async (): Promise<TaskResult<T>> => {
    try {
      // A task that ignores the signal does not hold the runner: the abort wins the race.
      const value = await Promise.race([work(ctx), aborted]);
      // A task that ignores the signal still ends cancelled when it was cancelled.
      if (controller.signal.aborted) throw new DOMException('aborted', 'AbortError');
      state = 'done';
      progress = 1;
      return { ok: true, value };
    } catch (e) {
      if (timedOut) {
        state = 'timeout';
        return { ok: false, state, error: new TaskError(i18next.t('plugins.taskTimeout'), 'timeout', e) };
      }
      if (controller.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) {
        state = 'cancelled';
        return { ok: false, state, error: null };
      }
      state = 'failed';
      return { ok: false, state, error: e instanceof TaskError ? e : new TaskError(errorMessage(e), 'failed', e) };
    } finally {
      if (timer !== null) clearTimeout(timer);
      options.signal?.removeEventListener('abort', onOuterAbort);
    }
  })();

  return {
    result,
    get state() {
      return state;
    },
    get progress() {
      return progress;
    },
    cancel() {
      if (state === 'running') controller.abort();
    },
  };
}
