import { describe, expect, it, vi } from 'vitest';
import { DocumentStore } from '../src/app/document';
import { blankLike } from '../src/schematic/schematic';

const schematic = (warnings: string[] = []) => blankLike({ width: 2, height: 2, length: 2, warnings });

function make() {
  const log: string[] = [];
  const download = vi.fn(async () => undefined);
  const store = new DocumentStore({
    onOpened: (_s, first) => log.push(`opened:${first}`),
    onClosed: () => log.push('closed'),
    download,
  });
  return { store, log, download };
}

describe('DocumentStore', () => {
  it('opens a schematic, tells whether it is the first, and shows warnings as the error', async () => {
    const { store, log } = make();
    await store.open(async () => schematic(['w1', 'w2']), { name: 'a' });
    await store.open(async () => schematic(), { name: 'b' });
    expect(log).toEqual(['opened:true', 'opened:false']);
    expect(store.getSnapshot()).toMatchObject({ source: { name: 'b' }, loading: false, error: null });
    await store.open(async () => schematic(['w1', 'w2']), { name: 'c' });
    expect(store.getSnapshot().error).toBe('w1\nw2');
  });

  it('reports a failed open, but not an abort', async () => {
    const { store } = make();
    await store.open(async () => Promise.reject(new Error('bad file')), { name: 'x' });
    expect(store.getSnapshot()).toMatchObject({ schematic: null, error: 'bad file', loading: false });
    const abort = new DOMException('stop', 'AbortError');
    await store.open(async () => Promise.reject(abort), { name: 'y' });
    expect(store.getSnapshot().error).toBeNull();
  });

  it('guards unsaved work: asks first, runs on confirm, drops on cancel', async () => {
    const { store } = make();
    await store.open(async () => schematic(), { name: 'a' });
    const free = vi.fn();
    store.guard(free);
    expect(free).toHaveBeenCalledTimes(1); // saved: no question

    store.markUnsaved();
    expect(store.unsaved).toBe(true);
    const action = vi.fn();
    store.guard(action);
    expect(action).not.toHaveBeenCalled();
    expect(store.getSnapshot().pendingLeave).not.toBeNull();
    store.cancelLeave();
    expect(action).not.toHaveBeenCalled();
    store.guard(action);
    store.confirmLeave();
    expect(action).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().pendingLeave).toBeNull();
  });

  it('saving clears the unsaved mark; a failed save keeps it and shows the error', async () => {
    const { store, download } = make();
    await store.open(async () => schematic(), { name: 'a' });
    store.markUnsaved();
    expect(await store.save()).toBe(true);
    expect(download).toHaveBeenCalledWith(expect.anything(), 'a');
    expect(store.unsaved).toBe(false);
    store.markUnsaved();
    download.mockRejectedValueOnce(new Error('disk'));
    expect(await store.save()).toBe(false);
    expect(store.unsaved).toBe(true);
    expect(store.getSnapshot().error).toBe('disk');
  });

  it('closes: no schematic, and the app is told', async () => {
    const { store, log } = make();
    await store.open(async () => schematic(), { name: 'a' });
    store.close();
    expect(store.getSnapshot()).toMatchObject({ schematic: null, source: null });
    expect(log.at(-1)).toBe('closed');
  });
});
