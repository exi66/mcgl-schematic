import 'i18next';
import type ru from '@/messages/ru.json';
import type mapart from '@/plugins/mapart/messages.ru.json';
import type lhc from '@/plugins/lhc/messages.ru.json';
import type bak from '@/plugins/bak/messages.ru.json';

// Typed keys: t('...') is checked against ru.json (the source language) and the plugins' own source files, which are
// added under the plugin id (see registerPluginMessages in src/plugins/sdk).
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof ru & { mapart: typeof mapart; lhc: typeof lhc; bak: typeof bak } };
  }
}
