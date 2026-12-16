import type messages from './messages.ru.json';

declare global {
  interface PluginMessages {
    simulated: typeof messages;
  }
}
