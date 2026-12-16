# mcgl-schematic — notes for the agent

Static web app for Minecraft Galaxy (MCGL) MCEdit `.schematic` files: viewing and a basic editor.
Repo: github.com/exi66/mcgl-schematic, site: exi66.github.io/mcgl-schematic.
User-facing docs: `README.md`. Open work: `TODO.md`. UI text and docs are in Russian.

## Commands

```
pnpm dev                  # vite (runs build:icons first)
pnpm test                 # vitest: test/**/*.test.ts
pnpm typecheck            # tsc -b
pnpm lint                 # oxlint (also checks unused variables; src/components/ui is excluded)
pnpm format               # prettier --write (format:check in CI)
pnpm build                # tsc -b && vite build → dist/ (runs build:icons first)
pnpm build:icons          # scripts/build-icons.ts → public/assets/fx-icons.png
pnpm make:blocks-doc      # scripts/blocks-doc.ts → BLOCKS.md table
pnpm make:test-schematic  # scripts/test-scene.ts → test/fixtures/ + public/examples/all-blocks.schematic
```

Check every change with `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build` (what CI
runs); for anything visual also look at it in the
browser (Playwright): `?url=./examples/all-blocks.schematic`, the dev build exposes the viewer as
`window.__viewer`.

## Rules

- **Self-contained.** The game client and server may be read to learn mechanics, but the repo must not reference
  them (no absolute paths, no imports, no links in docs). Every resource used is copied in. Paths to the client
  and server sources are not stored here — ask the user.
  One exception at runtime: the skins of player heads are asked from the game's forum (`src/render/extras/skins.ts`),
  with the default skin of the race when there is none.
- **Faithful to the game client.** Rendering is ported from the client's code (RenderBlocks, block classes,
  texture FX, XML models), not invented. When adding a block, find its class in the client: texture per side and
  meta, render type, bounds, connections. Write down where a behaviour came from in a comment.
- **Atlas** `public/assets/terrain.png` is the client's `terrain.png`, copied as is. Slot →
  pixel: `src/render/atlas.ts` (two 16×32 halves). Animated slots are generated at runtime
  (`src/render/texfx.ts`, ported non-HD texture effects). `public/assets/terrain-hd.png` (2048×2048) is the built-in
  HD option of the texture pack menu (`BUILTIN_HD_PACK` in `src/lib/texturepacks.ts`). A custom terrain.png must be 512×512 or 2048×2048, nothing else. With an HD atlas the models that have
  `<name>_hd.png` use it (`src/render/model-textures.ts`, `HD_MODELS`; a test checks the list against the files).
- **Keep the client's own files and formats.** What the client has as a file is copied as it is and parsed here (item
  info, font, voxel models, XML models); do not convert it into a JSON of our own. A made-up format is
  only for what exists in the client as code (`public/assets/data/`, mapart's `colors.json`).
- **Names** of blocks and items shown to the user come from the client's `public/assets/media/ahiteminf.ini` (lines
  `id|meta|name|description`; the copy in an installed client may have `id:meta ` written before each name — take it
  out when copying). It is read before the first render (`src/blocks/game-data.ts`); scripts and tests read it through
  `scripts/game-data.ts`. Mob names are in `ru.json` (`record.mobs`, one for every mob of `data/mobs.json`): the client
  names only some of them, so its language file is not kept here.
- **shadcn components are generated, never hand-written or edited.** Add them with
  `pnpm dlx shadcn@latest add <name>` (preset `b1oVxvbE`, style `base-sera`, Base UI primitives) into
  `src/components/ui/`. Our own components live in `src/components/` and use them. If a shadcn component exists
  for a control (button, switch, toggle, toggle-group, slider, tooltip, popover, dialog, input, label, kbd,
  scroll-area, separator…), use it instead of a hand-made one.
- **Theme comes from the starter** (github.com/exi66/starter, shadcn registry `@exi/theme`). Never edit the theme
  part of `src/index.css` (everything above the "mcgl-schematic: project styles" comment); change it in the starter
  and reinstall: `pnpm dlx shadcn@latest add @exi/theme --overwrite`. The theme is the full
  palette (colours, radius, focus ring, font) and needs no preset applied first; the preset only sets component style.
  Project CSS goes below that comment.
  `src/index.css` is not formatted by prettier on purpose (the CLI would duplicate reformatted rules).
- **Every user-facing string goes through i18n** (`t()` from react-i18next; `i18next.t()` outside React).
  Source: `src/messages/ru.json`, keys are typed from it. Not translated: block names (game data from the client)
  and the material-list export text (it is forum content in Russian).
- After `pnpm add`, check `pnpm-workspace.yaml`: pnpm may add `minimumReleaseAgeExclude` entries for fresh
  versions — remove them and use an older version instead.
- Commit only when asked. CI (`.github/workflows/ci.yml`) runs on pushes and PRs to `main`; tags `v*` deploy to
  GitHub Pages (`.github/workflows/pages.yml`, runs CI first).

## Layout

```
src/schematic/   the file and its cells, pure TS: NBT reader/writer, parsing and writing (write.ts, gzip), tile-entities.ts,
                 sides.ts (side numbers and names), voxels.ts (`Voxels`: cells read by coordinates), box.ts, crop.ts
src/blocks/      the block table, draws nothing (lint keeps it off render/): pool.ts — its public face (id → render kind,
                 textures, model, pass); defs/ — the definitions (one file per group of the client's code, loaded in
                 order); define.ts (`def()`, helpers), types.ts, shape.ts (boxes and other shapes definitions are made of),
                 biome.ts (tints); iteminfo.ts — game names from the client's file (game-data.ts loads it);
                 doc-notes.json — notes for BLOCKS.md
src/editor/      the editor, no UI: change.ts (`Change`: one changed cell), clip.ts (regions: copy, paste, fill, turn,
                 mirror, move → lists of changes), history.ts (undo/redo), meta.ts (what each `facing` of a definition does
                 when turned or mirrored), orient.ts (turning one block; directions kept in tile entities), record.ts,
                 palette.ts, tools.ts (per tool: cursor, hover, click), gestures.ts, keys.ts, controller.ts
                 (`EditorController`: tool, block in hand, selection, clipboard, paste; subscribed to by React)
src/render/      three.js and what feeds it: viewer.ts (scene, cameras, slicing), camera-rig.ts, asset-store.ts, assets.ts,
                 markers.ts, overlays.ts, paste-ghost.ts, explore.ts, pick.ts (pure), visibility.ts (pure), translucent.ts,
                 model.ts (XML models), texfx.ts (animated tiles), mipmaps.ts, atlas.ts
                 mesh/ — block geometry, pure (no three.js): mesher.ts (a render kind → its drawing), draw.ts (what they
                 share), faces.ts (client face/UV code), geometry.ts, fluid.ts, wires.ts, switches.ts (torch, lever,
                 repeater, piston), lamp.ts, stairs.ts, plants.ts, wedge.ts, mechanisms.ts (rails, tripwire), transport.ts
                 (pipes, port of render type 130), special.ts (shapes transcribed from the client's quad code)
                 extras/ — what tile entity records add: collect.ts (per block, ported from the client's tile entity
                 renderers), build.ts (geometry), layer.ts (three.js)
src/components/ui/  generated by the shadcn CLI (Base UI, Tailwind v4) — do not edit
src/components/  our React components only (hooks are in hooks/): Toolbar (+ DisplayMenu), Viewport (+ ViewportCards: the
                 cards over the scene), EditorPanel, SlicePanel, BlockList, dialogs, Tip (tooltip helper). The Viewport
                 (three.js) is lazy: loaded when a schematic is shown; model icons load three.js through
                 render/model-icons-lazy.ts
src/lib/         utils.ts cn(); app.ts APP_NAME; i18n.ts; storage.ts + standard-schema.ts (settings storage)
src/hooks/       every hook of the app: use-document, use-view-state (camera pose, slice, hidden / highlighted blocks),
                 use-display-settings, use-editor-bridge, use-plugin-host (plugin hosts, window, slots), use-hotkeys (viewer
                 and editor keys), use-viewport-pointer (mouse over the scene), use-stored (settings), use-dark-theme,
                 use-texture-packs, use-fullscreen, use-raf-throttle, use-can-edit
src/messages/    ru.json — UI strings
src/plugins/     api.ts (the contract: block-card actions, a panel, a 3D layer, `slots` — own content in the block card,
                 measure card, slice panel, block list — and a floating `Window` that works without a schematic and can open
                 one with `host.openSchematic`), registry.ts, index.ts (registers the built-in ones)
                 sdk/ — all a plugin may use of the app: index.ts (SchematicBuilder, runTask, BlockCounts, BlockSearchList,
                 BlockIcon, file pickers, Field/Segmented/NumberField, PathOverlay + TimeSlider, usePluginSettings /
                 createSession, registerPluginMessages), blocks.ts (names, importable without React), ui/ (its components)
                 Every plugin is laid out alike: index.tsx, messages.ru.json, README.md, ui/ (React), core/ (the rest).
                 mapart/ — picture → map. core/color: colors.json (the game's minimap colour table), palette, presets,
                 metrics; core/dither: gimp (GIMP's matching and ditherings, ported), dither; core: minimap (the map of a
                 schematic), convert (picture → palette), build (schematic), picture, session
                 simulated/ — server mechanics, now the BAK particle: rings in a terminal's card, a player in a source's card;
                 the flight is computed by a separate hidden simulation service, shared by future simulations (explosion,
                 water; `VITE_SIMULATED_API_URL`; do not put the simulation rules into this repo), off until the user agrees
                 in its window to send the schematic. Service: `POST /v1/bak/simulate`, a branch per simulation (answer
                 checked in core/api.ts), CORS for the published site and localhost:5173 only; the particle is the game's
                 `particle` model at 1.1; example: public/examples/bak.schematic
                 lhc/ — БАК import: a scheme of the LHCreator editor (mc.sinair.net) → a schematic (formats: comments in
                 core/scheme.ts and core/convert.ts)
src/app/         what the app does without React: loading, file picker, URL state (url.ts: every link parameter),
                 material list export (Markdown / forum BBCode), document.ts (`DocumentStore`: the open schematic, source,
                 unsaved, `guard`), record-rows.ts (a tile entity record in words), source.ts, save.ts
scripts/         test scene and icon generation (run with tsx)
public/assets/   terrain.png, fx-icons.png (generated); the client's files under the client's own paths:
                 media/graph/{block,mob,item}/ (its bin/media/graph; a model is <name>/<last part>.xml|png) and
                 mob/, gui/, fonts/ (from its jar); media/ahiteminf.ini, font.txt — as in the client; data/ — tables taken from the client's classes (items, mobs)
```

## Adding a block

After a change to the pool run `pnpm make:blocks-doc` (it remakes the table of the game's blocks in `BLOCKS.md`; the client render type, "partly drawn" and the notes are hand-kept in `src/blocks/doc-notes.json`; a test checks the file) and, for new variants, run `pnpm make:test-schematic`.

1. Find the block class in the client: texture slots per side/meta (`getBlockTextureFromSideAndMetadata`),
   render type, opacity, bounds; for models — the client's model table (id → model per meta).
2. Add it to `src/blocks/pool.ts` (`def({...})`). New shapes go to `src/render/mesh/mesher.ts` as a render kind.
   Every client render type already has a sample block (table "Типы отрисовки и образцы" in `BLOCKS.md`): copy its
   `def` and change textures/bounds; `src/render/mesh/special.ts` keeps the client's quad code for shapes without a helper.
3. Models: copy `<model>.xml` and `.png` into `public/assets/media/graph/block/<name>/`; `MODEL_NAMES` picks them up.
   If the model declares a `run` animation (`<animations>` in the xml), also copy `<model>_run.xml`: it plays in a loop
   (`animatePositions` in `src/render/model.ts`, driven by the viewer's animation loop and the "animation" display
   switch). Other animations (`open` of chests, cupboards, nodes) need a player and are not played on purpose.
4. Add its meaningful metas to `variants()` in `scripts/test-scene.ts`, run `pnpm make:test-schematic`,
   check it in the browser.

## Conventions

- Sides as in the game: 0 bottom, 1 top, 2 −Z, 3 +Z, 4 −X, 5 +X. Block index `(y * length + z) * width + x`.
- Block metadata is a whole byte, not 4 bits (the game has metas above 15, e.g. barrels 159:16–18).
- Never mirror the scene: plan view is a rotation, oriented as the map of the game and the Mapart preview (screen up
  = −Z, right = +X, down = +Z).
- The file format is `SCHEMATIC.md`: the whole `.schematic`, direction metas and tile entity records (keep it in step
  with the code; it is written for people who do not read the code). `src/schematic/tile-entities.ts` ties a record to the block of its cell; the mesher reads it
  through `Voxels.te`. Blocks without a record (schematics exported by the game have none) are drawn as the client
  draws them without it; connections that the client stores there (transport pipes) are derived from neighbours.
- Block 159 in the world: meta 13 is any wooden barrel, 14 the metal one (13…18 are item metas).
- UI: shadcn `@exi/theme`.
- Settings: `useStored(key, init, { schema, override })` → localStorage `mcgl-schematic:<key>`; always pass a zod
  schema. The theme is `useDarkTheme` → localStorage `theme` = `light | dark` (plain string, the starter's format,
  shared by all projects on the domain; the old `theme-dark` is migrated once). Link parameters (`list`, `theme`)
  override settings without saving; the inline script in `index.html` reads `?theme=` too (no flash).
- i18n: `src/lib/i18n.ts` is the starter's file, kept identical (change it in the starter, copy it here). It reads
  the shared `i18nextLng` and never writes it. `src/messages/en.json` is an empty placeholder, so only Russian is
  offered for now; filling it in (every key of ru.json, see `test/messages.test.ts`) enables English — then add a
  language toggle that calls `setLanguage()`.
- Plugin strings live in the plugin's folder (`messages.ru.json`, added under the plugin id by `registerPluginMessages`; typed by `i18n.d.ts` of the folder). A plugin window is lazy (`React.lazy` in the plugin's `index.tsx`).
- A plugin is a folder of `src/plugins` (rules: src/plugins/README.md), found by `import.meta.glob` in index.ts: nothing
  outside the folder names it. No plugins are loaded by URL (for now: they would run with the rights of the page).
- Plugin SDK (`src/plugins/sdk`): plugins import the app only through `api.ts` and `sdk/` (oxlint `no-restricted-imports` forbids render/, editor/, App). `SchematicBuilder` (ranked puts, conflict count, block counts), `runTask` (abort, timeout, progress, one error shape; never throws), `BlockCounts`, UI controls. The host also gives `schematicBytes()` / `selectionBytes()` (gzip .schematic of the whole thing / the editor selection) and closes the plugin window on a phone after `openSchematic`.
- Plugins (`src/plugins/api.ts`) get the schematic and their own scene layer through `PluginHost` (a window — through
  `PluginWindowHost`, which also works without a schematic); they never touch the viewer or React state directly.
- Floating windows and panels: everything that floats over the page uses `Frame` (src/components/Frame.tsx): a plugin
  window, the cards over the viewport (block info, measurement), the slice panel, the toolbar, the status plates and the
  hover hint. With a `title` it has a title bar (title, a close cross without a background, a separator); without one it
  is headless (hints and plates without controls). Dialogs use `DialogFrame`, the same frame on top of the shadcn dialog.
  Do not use the bare shadcn `DialogContent` (its close button floats) and do not hand-write a `border bg-card shadow`
  box: the surface and the title bar come from `FRAME_SURFACE` and `FRAME_BAR`.
- Phones: the app must be usable at 390 px wide (and 844 × 390 sideways). Rules: the header is one row, its buttons are
  icons below `sm` (the text stays as `sr-only`); the list of blocks starts closed on a touch screen
  (`wideScreen()` in App.tsx); the toolbar drops the explore mode and the hotkeys button (`max-sm:hidden
pointer-coarse:hidden`: they need a keyboard and a held mouse) and scrolls sideways if it still does not fit; below
  `lg` the status plates go to the top, below `sm` the cards (block info, measurement) are sheets above the toolbar and
  a plugin window is full screen (`PluginWindow`). Check a new floating panel at 390 px before you finish.
- Unsaved work: `Source.unsaved` (src/App.tsx) marks a schematic made or changed in the app and not downloaded yet. Any
  action that would lose it (home, opening another schematic, a plugin replacing it) goes through `guard()`, which asks
  (`UnsavedDialog`); `beforeunload` asks too. A schematic from a file or a link is saved by definition. The editor sets
  `unsaved: true` on every change (`EditorController.setOnEdit` in App.tsx); `saveSchematic()` (download) clears it. What a
  plugin makes goes the same way: `PluginWindowHost.openSchematic` opens an empty schematic and puts the plugin's blocks on
  it as one edit of the editor's history (`putBlocks`), so it is unsaved for the same reason and Ctrl+Z takes them away.
- Editor (`src/editor`, `EditorPanel`, the "Редактор" toolbar toggle): the schematic is changed in place, only through
  `EditHistory.commit` (one step per action, so Ctrl+Z undoes an action whole); `EditorController.onEdit` gets the box of
  the change, the viewport re-meshes just the chunks around it (`Viewer.refreshBox`), the block counts are taken again.
  The selection is the measuring box. The panel is a sidebar on the right (like the block list on the left). Not offered
  on a phone (`useCanEdit`: narrow or touch screen). Only blocks whose direction is known are turned or mirrored
  (a block says how it faces in its definition: `facing` when the meta does, `recordFacing` when the tile entity does;
  `src/editor/meta.ts` has one entry per kind of `facing`). Tile entity records move and turn with
  their blocks; their contents are not edited. The block card shows a record in words (`app/record-rows.ts`),
  never the file's keys.
- mapart: `colors.json` is a dump of the game's minimap colour table (colour and opacity per block id and meta); it
  is not generated by anything in the repo. After a new game release it must be taken again from the client
  (ask the user how); `core/color/palette.ts` lists the blocks a map can be built of (full opaque cubes, no containers).
