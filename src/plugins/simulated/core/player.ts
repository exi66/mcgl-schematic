// The player of a source: asks the service for the launches, plays one of them, holds the rings the user has set. It
// lives outside the block card (the card is gone with the selection, the particle keeps flying) and has no React in it.

import i18next from 'i18next';
import type { PluginHost } from '../../api';
import { createSession } from '../../sdk';
import type { Schematic } from '../../../schematic/schematic';
import { ApiError, simulate, type Cell, type ErrorCode, type Launch, type SimulateResponse } from './api';
import type { createOverlay, EndMarker } from './overlay';
import { cellKey, terminalList } from './rings';
import { frameAt, lengthOf, toFrames, type Frame } from './timeline';

/** Cells a second on the screen. */
export const VIEW_SPEED = 10;
/** A held rewind button: the multiplier at first, doubled every HOLD_DOUBLE seconds, up to HOLD_MAX. */
const HOLD_START = 4;
const HOLD_DOUBLE = 0.6;
const HOLD_MAX = 64;

export interface Run {
  source: Cell;
  status: 'loading' | 'ready' | 'error';
  error: ErrorCode | null;
  chances: SimulateResponse['chances'] | null;
  launches: Launch[];
  /** The launch being played (of those from this source). */
  selected: number;
  /** The particle is in the scene (after "stop" it is not). */
  started: boolean;
  playing: boolean;
  /** A held rewind button: 1 forward, −1 back. */
  hold: -1 | 0 | 1;
  distance: number;
}

export interface PlayerState {
  schematic: Schematic | null;
  /** Rings the user has set, by terminal cell. */
  rings: ReadonlyMap<string, number>;
  run: Run | null;
}

export const session = createSession<PlayerState>({ schematic: null, rings: new Map(), run: null });

// What belongs to the current run and is not state to draw.
let host: PluginHost | null = null;
let frames: Frame[] = [];
let overlay: ReturnType<typeof createOverlay> | null = null;
/** Counts the runs: an answer for an old one is dropped. */
let generation = 0;
let animation = 0;
let holdTime = 0;

const patch = (change: Partial<Run>) => {
  const { run } = session.get();
  if (run) session.set({ run: { ...run, ...change } });
};

function dropOverlay(): void {
  if (overlay) host?.setOverlay(null);
  overlay = null;
  frames = [];
}

function stopAnimation(): void {
  if (animation) cancelAnimationFrame(animation);
  animation = 0;
}

/** Takes the particle away and forgets the run. */
export function stop(): void {
  generation++;
  stopAnimation();
  dropOverlay();
  session.set({ run: null });
}

/** The host of the open schematic: another schematic than before forgets the rings and the run. */
export function attach(next: PluginHost): void {
  const { schematic } = session.get();
  if (schematic !== next.schematic) {
    if (schematic) stop();
    session.set({ schematic: next.schematic, rings: new Map() });
  }
  host = next;
}

/** A run made with other rings is no longer true: it goes. */
export function setRings(terminal: Cell, rings: number): void {
  const next = new Map(session.get().rings);
  next.set(cellKey(terminal), rings);
  if (session.get().run) stop();
  session.set({ rings: next });
}

const END_COLORS = {
  lead: '#9aa7b8',
  plutonium: '#3ddc5a',
  titanium: '#7fd8ff',
  reaction: '#ffd23a',
  dead: '#ff4040',
};

function endMarker(launch: Launch): EndMarker | null {
  if (!launch.cell) return null;
  const kind = launch.status === 'reaction' ? (launch.window ?? 'reaction') : 'dead';
  return { ...launch.cell, label: i18next.t(`simulated.marker.${kind}`), color: END_COLORS[kind] };
}

/** Builds the 3D layer of the selected launch; false when it did not start (or the run is gone). */
async function showLaunch(mine: number): Promise<boolean> {
  const [{ createOverlay }, model] = await Promise.all([
    import('./overlay'),
    host?.model('particle').catch(() => null) ?? null,
  ]);
  const { run } = session.get();
  const launch = run?.launches[run.selected];
  if (mine !== generation || !launch?.path) return false;
  dropOverlay();
  frames = toFrames(launch.path);
  overlay = createOverlay(frames, endMarker(launch), model);
  return true;
}

function draw(): void {
  const { run } = session.get();
  if (!overlay || !run?.started) return;
  overlay.show(run.distance, run.distance >= lengthOf(frames));
  host?.setOverlay(overlay.object);
}

/** One step of the animation, `dt` seconds. */
export function tick(dt: number): void {
  const { run } = session.get();
  if (!run?.started || (!run.playing && !run.hold)) return;
  const total = lengthOf(frames);
  let rate = 1;
  if (run.hold) {
    holdTime += dt;
    rate = run.hold * Math.min(HOLD_MAX, HOLD_START * 2 ** (holdTime / HOLD_DOUBLE));
  }
  const distance = Math.max(0, Math.min(total, run.distance + rate * VIEW_SPEED * dt));
  patch({ distance, playing: run.playing && (distance < total || run.hold !== 0) });
  draw();
}

function animate(): void {
  if (animation || typeof requestAnimationFrame === 'undefined') return;
  let last = performance.now();
  const step = (now: number) => {
    // A hidden tab gives one long step: the particle does not jump over the whole path.
    tick(Math.max(0, Math.min(0.1, (now - last) / 1000)));
    last = now;
    const { run } = session.get();
    animation = run?.playing || run?.hold ? requestAnimationFrame(step) : 0;
  };
  animation = requestAnimationFrame(step);
}

function begin(from: 'play' | 'end'): void {
  const end = from === 'end';
  patch({ started: true, playing: !end, distance: end ? lengthOf(frames) : 0 });
  draw();
  if (!end) animate();
}

/** Asks the service for the launches of a source (the schematic as it is now) and starts at `from`. */
async function start(source: Cell, from: 'play' | 'end'): Promise<void> {
  const current = host;
  if (!current) return;
  stop();
  const mine = generation;
  session.set({
    run: {
      source,
      status: 'loading',
      error: null,
      chances: null,
      launches: [],
      selected: 0,
      started: false,
      playing: false,
      hold: 0,
      distance: 0,
    },
  });
  try {
    const schematic = await current.schematicBytes();
    if (!schematic || mine !== generation) return;
    const terminals = terminalList(current.schematic, session.get().rings);
    const response = await simulate({ schematic, at: source, terminals });
    if (mine !== generation) return;
    // A launch that flies comes first: a source may be reached by terminals that do not start it.
    const launches = [...response.launches].sort((a, b) => Number(!a.path) - Number(!b.path));
    patch({ status: 'ready', chances: response.chances, launches });
    if (await showLaunch(mine)) begin(from);
  } catch (e) {
    if (mine === generation) patch({ status: 'error', error: e instanceof ApiError ? e.code : 'server' });
  }
}

/** The run, if it is the one of this source. */
export function runOf(state: PlayerState, source: Cell): Run | null {
  return state.run && cellKey(state.run.source) === cellKey(source) ? state.run : null;
}

/** Play or pause; from a stopped state (or the end) the launch is computed anew: the schematic may have changed. */
export function toggle(source: Cell): void {
  const run = runOf(session.get(), source);
  if (run?.status === 'loading') return;
  if (!run?.started || run.distance >= lengthOf(frames)) void start(source, 'play');
  else if (run.playing) patch({ playing: false });
  else {
    patch({ playing: true });
    animate();
  }
}

export function toStart(): void {
  patch({ distance: 0 });
  draw();
}

export function toEnd(source: Cell): void {
  const run = runOf(session.get(), source);
  if (run?.status === 'loading') return;
  if (!run?.started) {
    void start(source, 'end');
    return;
  }
  patch({ distance: lengthOf(frames), playing: false });
  draw();
}

export function seek(share: number): void {
  patch({ distance: lengthOf(frames) * Math.max(0, Math.min(1, share)) });
  draw();
}

export function holdStart(direction: -1 | 1): void {
  if (!session.get().run?.started) return;
  holdTime = 0;
  patch({ hold: direction });
  animate();
}

export function holdEnd(): void {
  if (session.get().run?.hold) patch({ hold: 0 });
}

/** Another of the source's launches. */
export function select(index: number): void {
  stopAnimation();
  dropOverlay();
  patch({ selected: index, started: false, playing: false, hold: 0, distance: 0 });
  void showLaunch(generation).then((shown) => {
    if (shown) begin('play');
  });
}

/** Where the particle of the run is, and the share of the path covered; null — there is no particle. */
export function position(run: Run): { frame: Frame; progress: number; finished: boolean } | null {
  if (!run.started || !frames.length) return null;
  const total = lengthOf(frames);
  return {
    frame: frameAt(frames, run.distance),
    progress: total ? run.distance / total : 1,
    finished: run.distance >= total,
  };
}
