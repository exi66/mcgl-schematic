import 'i18next';
import type ru from '@/messages/ru.json';

// Typed keys: t('...') is checked against ru.json (the source language) and the plugins' own source files, which are
// added under the plugin id (src/plugins/index.ts). Each plugin adds its own to PluginMessages (i18n.d.ts in its folder).
declare global {
  interface PluginMessages {}
}

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof ru & PluginMessages };
  }
}
