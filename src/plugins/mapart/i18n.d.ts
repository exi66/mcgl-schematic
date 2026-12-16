import type messages from './messages.ru.json';

declare global {
  interface PluginMessages {
    mapart: typeof messages;
  }
}
