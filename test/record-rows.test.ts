import { describe, expect, it } from 'vitest';
import { recordRows } from '../src/components/record-rows';

const values = (id: number, meta: number, te: Record<string, string | number>) =>
  recordRows(id, meta, te).map((r) => r.value);

describe('a record in words', () => {
  it('names what it knows and shows the rest as in the file', () => {
    expect(values(52, 0, { EntityId: 'Pig' })).toEqual(['Поросёнок']);
    expect(values(52, 0, { EntityId: 'NewMob' })).toEqual(['NewMob']);
    expect(values(159, 13, { liquid: 'honey', variant: 7 })).toEqual(['7', 'honey']);
  });

  it('does not show keys it does not know', () => {
    expect(values(52, 0, { somethingNew: 1 })).toEqual([]);
  });
});
