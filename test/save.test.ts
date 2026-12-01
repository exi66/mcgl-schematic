import { describe, expect, it } from 'vitest';
import { schematicFileName } from '../src/app/save';

describe('schematicFileName', () => {
  it('keeps the name and gives it the .schematic extension once', () => {
    expect(schematicFileName('build')).toBe('build.schematic');
    expect(schematicFileName('build.schematic')).toBe('build.schematic');
    expect(schematicFileName('Build.SCHEMATIC')).toBe('Build.schematic');
  });
  it('removes what a file name cannot have, and never gives an empty name', () => {
    expect(schematicFileName('a/b:c*d')).toBe('a_b_c_d.schematic');
    expect(schematicFileName('')).toBe('schematic.schematic');
    expect(schematicFileName('???')).toBe('_.schematic');
  });
});
