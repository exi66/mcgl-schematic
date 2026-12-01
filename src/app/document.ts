import type { Schematic } from '../schematic/schematic';
import type { Source } from './source';

// The open document as one object: the schematic, where it came from, whether it is saved, what is loading, and the
// guard against losing unsaved work. A store without React (subscribe / getSnapshot), so that the rules are tested
// apart from the UI; `useDocument` (use-document.ts) is its hook.

export interface DocumentState {
  schematic: Schematic | null;
  source: Source | null;
  loading: boolean;
  error: string | null;
  /** What the user wanted to do while the schematic is not saved, waiting for the answer of the dialog. */
  pendingLeave: (() => void) | null;
}

export interface DocumentHooks {
  /** Runs after a schematic is shown. `first` is true for the first one of the page (the one a link may ask for). */
  onOpened(s: Schematic, first: boolean): void;
  /** Runs after the document is closed (back to the main page). */
  onClosed(): void;
  /** Saves the schematic to a file under the name. */
  download(s: Schematic, name: string): Promise<void>;
}

export class DocumentStore {
  private state: DocumentState = { schematic: null, source: null, loading: false, error: null, pendingLeave: null };
  private readonly listeners = new Set<() => void>();
  private first = true;

  constructor(private hooks: DocumentHooks) {}

  /** The app gives new hooks on every render (they close over its state); the store keeps the last. */
  setHooks(hooks: DocumentHooks): void {
    this.hooks = hooks;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  getSnapshot = (): DocumentState => this.state;

  private set(patch: Partial<DocumentState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  get unsaved(): boolean {
    return this.state.schematic !== null && this.state.source?.unsaved === true;
  }

  setError(error: string | null): void {
    this.set({ error });
  }

  /** Shows the schematic `job` makes. A job aborted on purpose (AbortError) is not an error. */
  async open(job: () => Promise<Schematic>, source: Source): Promise<void> {
    this.set({ loading: true, error: null });
    try {
      const s = await job();
      this.set({ schematic: s, source });
      this.hooks.onOpened(s, this.first);
      this.first = false;
      if (s.warnings.length) this.set({ error: s.warnings.join('\n') });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') this.set({ error: (e as Error).message });
    } finally {
      this.set({ loading: false });
    }
  }

  /** Back to the main page: no schematic. */
  close(): void {
    this.set({ schematic: null, source: null, error: null });
    this.hooks.onClosed();
  }

  /** The blocks were changed in the app: the schematic is not saved any more. */
  markUnsaved(): void {
    const { source } = this.state;
    if (source && !source.unsaved) this.set({ source: { ...source, unsaved: true } });
  }

  /** Saves the open schematic to a file; true if it was. */
  async save(): Promise<boolean> {
    const { schematic, source } = this.state;
    if (!schematic || !source) return false;
    try {
      await this.hooks.download(schematic, source.name);
      const now = this.state.source;
      if (now) this.set({ source: { ...now, unsaved: false } });
      return true;
    } catch (e) {
      this.set({ error: (e as Error).message });
      return false;
    }
  }

  /** Runs `action` now, or after the user has decided what to do with the unsaved schematic. */
  guard(action: () => void): void {
    if (this.unsaved) this.set({ pendingLeave: action });
    else action();
  }

  cancelLeave(): void {
    this.set({ pendingLeave: null });
  }

  /** The user chose to lose the unsaved schematic: runs what was waiting. */
  confirmLeave(): void {
    const action = this.state.pendingLeave;
    this.set({ pendingLeave: null });
    action?.();
  }
}
