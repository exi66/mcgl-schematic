# Сторонние плагины

Плагин — это ES-модуль, который приложение загружает по ссылке (меню «Плагины» → «Подключить по ссылке…»). Типы
всего, что ему даётся, и формат модуля — [public/plugin-api.d.ts](public/plugin-api.d.ts) (опубликован вместе с сайтом:
`https://exi66.github.io/mcgl-schematic/plugin-api.d.ts`).

## Модуль

```ts
const { Button } = window.mcglSchematic.ui;

function Window() {
  return <div className="p-4"><Button>…</Button></div>;
}

export default {
  apiVersion: 1,
  plugin: { id: 'my-plugin', name: 'Мой плагин', Window },
  styles: '[data-plugin="my-plugin"] { … }',
};
```

Что плагин может добавить: своё окно (`Window`), действия и панель для выбранного блока (`blockActions`, `Panel`),
содержимое окон приложения (`slots`), 3D-слой в сцене (`host.setOverlay`).

## Правила

- **Общие библиотеки.** React, i18next, react-i18next и three берутся из `window.mcglSchematic.modules` — свои копии
  в модуль не собирать (две копии React не работают вместе). Остальное (значки, zod…) собирается в модуль.
- **Стили.** Приложение не знает классов плагина: свой CSS он несёт в `styles`, ограничив его своим
  `[data-plugin="<id>"]`. Цвета темы — переменные `--foreground`, `--primary`, `--muted-foreground` и остальные. То, что
  плагин выносит порталом за пределы своих окон, помечает этим атрибутом сам.
- **Адрес** — `https://` (или `http://localhost` при разработке), сервер разрешает загрузку с другого сайта (CORS,
  GitHub Pages это делает). Модуль обновляется по тому же адресу.
- **`id`** — латиница, цифры и `-`, не занятый другим плагином. Под ним лежат строки (`t('<id>.…')`) и настройки.
- **Версия API** — `apiVersion: 1`. Несовместимые изменения контракта получат новую версию.

## Сборка Vite

Общие библиотеки подменяются на этапе сборки, так что в коде они импортируются как обычно:

```ts
import { createRequire } from 'node:module';
import { defineConfig, type Plugin } from 'vite';

const SHARED = ['react', 'react/jsx-runtime', 'react-i18next', 'i18next', 'three'];

function appModules(): Plugin {
  const require = createRequire(import.meta.url);
  return {
    name: 'mcgl-app-modules',
    apply: 'build',
    enforce: 'pre',
    resolveId: (id) => (SHARED.includes(id) ? `\0app:${id}` : undefined),
    load(id) {
      if (!id.startsWith('\0app:')) return;
      const name = id.slice('\0app:'.length);
      // i18next даётся объектом: у него есть только экспорт по умолчанию
      const names = name === 'i18next' ? [] : Object.keys(require(name)).filter((k) => k !== 'default');
      return [
        `const m = window.mcglSchematic.modules[${JSON.stringify(name)}];`,
        'export default m.default ?? m;',
        ...names.map((n) => `export const ${n} = m.${n};`),
      ].join('\n');
    },
  };
}

export default defineConfig({
  plugins: [appModules()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: { lib: { entry: 'src/main.tsx', formats: ['es'], fileName: () => 'plugin.js' } },
});
```

Tailwind в плагине: `@import 'tailwindcss/theme.css' theme(inline reference);`, свои переменные цветов
(`--color-primary: var(--primary)`…), а утилиты — внутри `[data-plugin="<id>"] { @tailwind utilities; }`. Получившийся
CSS импортируется строкой (`./style.css?inline`) и отдаётся в `styles`.

## Что видит пользователь

Плагин получает те же права, что и приложение, поэтому подключается только вручную, после предупреждения; ссылкой на
страницу подключить плагин нельзя. Список подключённых хранится в браузере. «Симуляция механик» подключена по
умолчанию, её можно удалить и вернуть.
