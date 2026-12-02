import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import '../src/plugins';

describe('plugin messages', () => {
  it('are added under the plugin id when the plugin is registered', () => {
    expect(i18next.t('mapart.name')).not.toBe('mapart.name');
    expect(i18next.t('lhc.name')).not.toBe('lhc.name');
    expect(i18next.t('bak.name')).not.toBe('bak.name');
  });
});
