import i18next from 'i18next';
import '@/lib/i18n';

/**
 * A plugin's own strings. They live in the plugin's folder (`messages.<lang>.json`) and are added under the plugin id,
 * so the keys are `<id>.…` and `t('<id>.key')` works as for the app's own strings. Call it once, when the plugin is
 * loaded (the language files of the app are the source of the languages: a plugin may offer fewer).
 */
export function registerPluginMessages(id: string, byLanguage: Record<string, object>): void {
  for (const [lng, messages] of Object.entries(byLanguage)) {
    i18next.addResourceBundle(lng, 'translation', { [id]: messages }, true, true);
  }
}
