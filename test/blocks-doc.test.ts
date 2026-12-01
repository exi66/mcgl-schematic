import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BLOCKS } from '../src/blocks/pool';

// BLOCKS.md is kept by hand; this keeps it honest: a block is "есть" or "частично" exactly when the pool has it.
const text = readFileSync(new URL('../BLOCKS.md', import.meta.url), 'utf-8');
const rows = text
  .split('\n')
  .map((l) => l.split('|').map((c) => c.trim()))
  .filter((c) => /^\d+$/.test(c[1] ?? '') && c.length >= 7 && ['есть', 'частично', 'нет'].includes(c[5]))
  .map((c) => ({ id: Number(c[1]), status: c[5] }));

describe('BLOCKS.md', () => {
  it('lists every block of the game once', () => {
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    expect(rows.length).toBeGreaterThan(240);
  });

  it('agrees with the pool: drawn blocks are in it, the others are not', () => {
    const wrong = rows.filter((r) => (r.status !== 'нет') !== BLOCKS.has(r.id)).map((r) => `${r.id} ${r.status}`);
    expect(wrong).toEqual([]);
  });

  it('has the totals of its header', () => {
    const m = /Всего блоков игры: (\d+)\. Рисуются полностью: (\d+), частично: (\d+), не рисуются[^:]*: (\d+)/.exec(
      text,
    )!;
    const n = (s: string) => rows.filter((r) => r.status === s).length;
    expect([rows.length, n('есть'), n('частично'), n('нет')]).toEqual(m.slice(1).map(Number));
  });
});
