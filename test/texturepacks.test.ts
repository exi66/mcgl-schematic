import { describe, expect, it } from 'vitest';
import { isValidTerrainSize } from '../src/lib/texturepacks';

describe('isValidTerrainSize', () => {
  it('accepts only the standard 512x512 and the HD 2048x2048', () => {
    expect(isValidTerrainSize(512, 512)).toBe(true);
    expect(isValidTerrainSize(2048, 2048)).toBe(true);
  });

  it('rejects every other size', () => {
    expect(isValidTerrainSize(1024, 1024)).toBe(false);
    expect(isValidTerrainSize(1536, 1536)).toBe(false);
    expect(isValidTerrainSize(256, 256)).toBe(false);
    expect(isValidTerrainSize(512, 2048)).toBe(false);
    expect(isValidTerrainSize(513, 513)).toBe(false);
    expect(isValidTerrainSize(0, 0)).toBe(false);
    expect(isValidTerrainSize(4096, 4096)).toBe(false);
  });
});
