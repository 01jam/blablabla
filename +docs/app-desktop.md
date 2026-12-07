# App desktop (`_apps/desktop`)

Ultimo consolidamento: 2026-12-07

Tauri 2 con frontend Vite + React 19 + TypeScript; UI con Mantine. L'app è colla:
il canvas sta in `@csuite/canvas` ([canvas.md](canvas.md)), il modello in
`@csuite/document` ([documento.md](documento.md)).

## Identità

| Campo        | Valore                         | Dove                        |
| ------------ | ------------------------------ | --------------------------- |
| productName  | `csuite`                       | `src-tauri/tauri.conf.json` |
| identifier   | `studio.hund.csuite`           | `src-tauri/tauri.conf.json` |
| finestra     | `main`, 1280×800, titolo nativo | `src-tauri/tauri.conf.json` |
| crate Rust   | `desktop` / lib `desktop_lib`  | `src-tauri/Cargo.toml`      |

## Script

| Script        | Effetto                                                            |
| ------------- | ------------------------------------------------------------------ |
| `dev`         | `tauri dev`; lancia `dev:web` come `beforeDevCommand`              |
| `build`       | `tauri build`; lancia `build:web` come `beforeBuildCommand`        |
| `dev:web`     | solo Vite (porta 1420): il frontend apribile nel browser, senza i plugin Tauri |
| `build:web`   | `tsc && vite build` in `dist/`                                     |
| `check-types` | `tsc --noEmit`                                                     |

`build` produce deb, rpm, AppImage e pacchetto pacman in
`src-tauri/target/release/bundle/`.

## Lato Rust

`src-tauri/src/lib.rs` registra i plugin `opener`, `dialog`, `fs`; nessun comando
proprio. Capability `default`: `core:default`, `opener:default`,
`dialog:allow-open`, `dialog:allow-save`, `fs:allow-read-file`,
`fs:allow-write-file` (i path scelti nei dialog entrano nello scope di `fs`).

## Frontend

| File                       | Ruolo                                                          |
| -------------------------- | -------------------------------------------------------------- |
| `src/main.tsx`             | `MantineProvider` (tema con `fontFamily` = `FONT_FAMILY` di `@csuite/canvas`, color scheme auto), `Notifications` |
| `src/App.tsx`              | crea il `ProjectStore`, possiede lo strumento attivo, scorciatoie, layout |
| `src/canvas/Canvas.tsx`    | crea l'`Editor` sull'elemento host, gli passa lo strumento      |
| `src/canvas/PressedKeys.tsx` | combinazione di tasti premuta con `Kbd`, in basso a sinistra; ignora i campi di testo |
| `src/toolbar/`             | `Toolbar` (card flottante) e `TOOLS` (id, etichetta, icona Tabler) |
| `src/project/files.ts`     | `openProject`, `saveProject` con i plugin `dialog` e `fs`; errori come notifiche |
| `postcss.config.cjs`       | `postcss-preset-mantine` + breakpoint Mantine                  |

Layout di `AppShell`, senza header:

| Zona    | Contenuto                                   |
| ------- | ------------------------------------------- |
| navbar  | 240px, "Livelli" (segnaposto)               |
| main    | `Box` relativo con canvas, toolbar e tasti premuti (il `Box` evita il padding laterale di `Main`) |
| aside   | 280px, "Proprietà" (segnaposto)             |

Scorciatoie (`useHotkeys`, ignorate nei campi di testo):

| Tasti               | Effetto                         |
| ------------------- | ------------------------------- |
| Canc, Backspace     | elimina la selezione            |
| Esc                 | deseleziona                     |
| Ctrl+S / Ctrl+Shift+S | salva / salva con nome (`.csuite`) |
| Ctrl+O              | apri                            |

### Toolbar

`Paper` con bordo e ombra, in basso al centro sopra il canvas. Un `ActionIcon`
per strumento con `Tooltip`, `aria-label` e `aria-pressed`; un
`FloatingIndicator` segue lo strumento attivo. Strumenti: `select`, `hand`,
`rectangle`, `ellipse`, `line`, `text`. Nessuna scorciatoia da tastiera per gli
strumenti.
