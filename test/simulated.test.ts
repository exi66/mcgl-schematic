import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PluginHost } from '../src/plugins/api';
import { ApiError, simulate, type ErrorCode } from '../src/plugins/simulated/core/api';
import { consent, setEnabled } from '../src/plugins/simulated/core/consent';
import * as player from '../src/plugins/simulated/core/player';
import { terminalList, tileRings } from '../src/plugins/simulated/core/rings';
import { frameAt, lengthOf, toFrames } from '../src/plugins/simulated/core/timeline';
import { blankLike, blockIndex, parseSchematic, type Schematic } from '../src/schematic/schematic';

function schematic(): Schematic {
  const s = blankLike({ width: 4, height: 1, length: 1, warnings: [] });
  s.blocks[blockIndex(s, 0, 0, 0)] = 160;
  s.blocks[blockIndex(s, 1, 0, 0)] = 160;
  s.blocks[blockIndex(s, 2, 0, 0)] = 159;
  s.tileEntities = [{ id: 'NuclearTerminal', x: 0, y: 0, z: 0, Items: [{ Slot: 0, Count: 5 }] }];
  return s;
}

const PATH = {
  y: 0.5,
  points: [
    [0, 0.5, 0.5, 0.02, 0],
    [1, 2.5, 0.5, 0.03, 0],
    [2, 2.5, 4.5, 0.04, 1],
  ] as [number, number, number, number, number][],
};

const LAUNCH = {
  terminal: { x: 0, y: 0, z: 0 },
  rings: 2,
  uranium: 2,
  assembly: { ok: true, terminals: 1, sources: 1, iron: 9 },
  status: 'reaction',
  reason: null,
  cell: { x: 3, y: 0, z: 0 },
  window: 'plutonium',
  speed: 1.7,
  path: PATH,
};

const CHANCES = { lead: 0.032, plutonium: 0.032, titanium: 0.04 };

const answer = (body: unknown, status = 200) =>
  vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));

afterEach(() => {
  player.stop();
  vi.unstubAllGlobals();
});

describe('rings', () => {
  it('come from tile entities and are overridden by the user; only terminals are sent', () => {
    const s = schematic();
    expect(tileRings(s).get('0,0,0')).toBe(5);
    const own = new Map([
      ['1,0,0', 3],
      ['2,0,0', 4], // a source, not a terminal
      ['9,0,0', 4], // outside
    ]);
    expect(terminalList(s, own)).toEqual([
      { x: 0, y: 0, z: 0, rings: 5 },
      { x: 1, y: 0, z: 0, rings: 3 },
    ]);
    expect(terminalList(s, new Map([['0,0,0', 0]]))).toEqual([{ x: 0, y: 0, z: 0, rings: 0 }]);
  });
});

describe('timeline', () => {
  it('runs over the distance, in cells centred on whole numbers', () => {
    const frames = toFrames(PATH);
    expect(frames[0]).toMatchObject({ x: 0, y: 0, z: 0, t: 0 });
    expect(lengthOf(frames)).toBe(6);
    expect(frameAt(frames, 1.9).tick).toBe(0);
    expect(frameAt(frames, 2).tick).toBe(1);
    expect(frameAt(frames, 100)).toMatchObject({ tick: 2, laps: 1 });
  });
});

describe('request', () => {
  // `at` as the app gives it: a whole block
  const at = { x: 2, y: 0, z: 0, id: 159, meta: 0 };
  const request = { schematic: new Uint8Array([1, 2, 3]), at, terminals: [] };

  it('sends base64 and only the cell of `at`', async () => {
    const fetch = answer({ chances: CHANCES, launches: [] });
    vi.stubGlobal('fetch', fetch);
    await simulate(request);
    expect(JSON.parse(fetch.mock.calls[0][1].body as string)).toEqual({
      schematic: 'AQID',
      at: { x: 2, y: 0, z: 0 },
      terminals: [],
    });
  });

  it('turns failures into codes', async () => {
    const cases: [unknown, number, ErrorCode][] = [
      [{ error: { code: 'too_slow' } }, 422, 'too_slow'],
      [{ error: { code: 'bad_request' } }, 400, 'server'],
      [null, 413, 'too_large'],
      [{ unexpected: true }, 200, 'server'],
    ];
    for (const [body, status, code] of cases) {
      vi.stubGlobal('fetch', answer(body, status));
      await expect(simulate(request)).rejects.toEqual(new ApiError(code));
    }
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    await expect(simulate(request)).rejects.toEqual(new ApiError('network'));
  });
});

describe('player', () => {
  const source = { x: 2, y: 0, z: 0 };
  const run = () => player.session.get().run!;

  function setup(launches: unknown[] = [LAUNCH]) {
    const fetch = answer({ chances: CHANCES, launches });
    vi.stubGlobal('fetch', fetch);
    const setOverlay = vi.fn();
    const host = {
      schematic: schematic(),
      setOverlay,
      schematicBytes: async () => new Uint8Array([1]),
      model: async () => Promise.reject(new Error('no models here')),
    } as unknown as PluginHost;
    player.attach(host);
    return { fetch, setOverlay, host };
  }

  it('asks once, then plays, pauses and rewinds by itself', async () => {
    const { fetch, setOverlay } = setup();
    player.setRings({ x: 0, y: 0, z: 0 }, 2);
    player.toggle(source);
    await vi.waitFor(() => expect(run().started).toBe(true));
    expect(JSON.parse(fetch.mock.calls[0][1].body as string).terminals).toEqual([{ x: 0, y: 0, z: 0, rings: 2 }]);
    expect(setOverlay).toHaveBeenLastCalledWith(expect.objectContaining({ isObject3D: true }));

    player.tick(0.2);
    expect(run().distance).toBeCloseTo(2);
    player.toggle(source);
    player.tick(1);
    expect(run().distance).toBeCloseTo(2);
    player.holdStart(-1);
    player.tick(0.1);
    player.holdEnd();
    expect(run().distance).toBe(0);
    player.toEnd(source);
    expect(player.position(run())).toMatchObject({ finished: true, progress: 1 });
    expect(fetch).toHaveBeenCalledTimes(1);

    player.stop();
    expect(player.session.get().run).toBeNull();
    expect(setOverlay).toHaveBeenLastCalledWith(null);
  });

  it('stops at the end of the path', async () => {
    setup();
    player.toggle(source);
    await vi.waitFor(() => expect(run().playing).toBe(true));
    player.tick(10);
    expect(run()).toMatchObject({ distance: 6, playing: false });
  });

  it('drops the run when the rings change, and the rings when the schematic does', async () => {
    const { host } = setup();
    player.toggle(source);
    await vi.waitFor(() => expect(run().started).toBe(true));
    player.setRings({ x: 0, y: 0, z: 0 }, 4);
    expect(player.session.get().run).toBeNull();
    player.attach({ ...host, schematic: schematic() } as PluginHost);
    expect(player.session.get().rings.size).toBe(0);
  });

  it('keeps a refusal and an error to show', async () => {
    setup([{ ...LAUNCH, status: 'not_launched', reason: 'no_iron', path: undefined }]);
    player.toggle(source);
    await vi.waitFor(() => expect(run().status).toBe('ready'));
    expect(run().started).toBe(false);

    vi.stubGlobal('fetch', answer({ error: { code: 'too_slow' } }, 422));
    player.toggle(source);
    await vi.waitFor(() => expect(run().error).toBe('too_slow'));
  });
});

describe('consent', () => {
  it('is off until given; withdrawing it takes the particle away', async () => {
    vi.stubGlobal('fetch', answer({ chances: CHANCES, launches: [LAUNCH] }));
    const setOverlay = vi.fn();
    player.attach({
      schematic: schematic(),
      setOverlay,
      schematicBytes: async () => new Uint8Array([1]),
      model: async () => Promise.reject(new Error('no')),
    } as never);
    expect(consent.get().enabled).toBe(false);
    setEnabled(true);
    player.toggle({ x: 2, y: 0, z: 0 });
    await vi.waitFor(() => expect(player.session.get().run?.started).toBe(true));
    setEnabled(false);
    expect(player.session.get().run).toBeNull();
    expect(setOverlay).toHaveBeenLastCalledWith(null);
  });
});

describe('example', () => {
  it('has five colliders, one of them with a target of plutonium', async () => {
    const file = await parseSchematic(new Uint8Array(readFileSync('public/examples/bak.schematic')));
    const count = (id: number) => file.blocks.filter((b) => b === id).length;
    expect([count(160), count(159), count(132), count(161)]).toEqual([5, 5, 4, 1]);
  });
});
