# App desktop (`_apps/desktop`)

Ultimo consolidamento: 2026-12-07

Tauri 2 con frontend Vite + React 19 + TypeScript; UI con Mantine.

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
| `dev:web`     | solo Vite (porta 1420), il frontend apribile anche nel browser     |
| `build:web`   | `tsc && vite build` in `dist/`                                     |
| `check-types` | `tsc --noEmit`                                                     |

`build` produce deb, rpm, AppImage e pacchetto pacman in
`src-tauri/target/release/bundle/`.

## Lato Rust

`src-tauri/src/lib.rs` registra solo il plugin `opener`; nessun comando
`invoke`. Capability `default`: `core:default`, `opener:default`.

## Frontend

| File                          | Ruolo                                                          |
| ----------------------------- | -------------------------------------------------------------- |
| `src/main.tsx`                | monta `MantineProvider` (`defaultColorScheme="auto"`) e gli stili di `@mantine/core` |
| `src/App.tsx`                 | layout `AppShell` senza header; possiede lo strumento attivo (`useState<Tool>`) |
| `src/toolbar/tools.ts`        | tipo `Tool` e lista `TOOLS` (id, etichetta, icona Tabler)      |
| `src/toolbar/Toolbar.tsx`     | card flottante con gli strumenti                               |
| `postcss.config.cjs`          | `postcss-preset-mantine` + breakpoint Mantine                  |

Layout di `AppShell`:

| Zona    | Contenuto                                   |
| ------- | ------------------------------------------- |
| navbar  | 240px, "Livelli" (segnaposto)               |
| main    | il canvas (segnaposto), `position: relative` |
| aside   | 280px, "Proprietà" (segnaposto)             |

### Toolbar

`Paper` con bordo e ombra, in posizione assoluta in basso al centro del main.
Contiene un `ActionIcon` per strumento con `Tooltip`, `aria-label` e
`aria-pressed`; un `FloatingIndicator` (sfondo `--mantine-primary-color-light`)
segue lo strumento attivo. Strumenti: `select`, `hand`, `rectangle`, `ellipse`,
`line`, `text`. La scelta aggiorna solo lo stato di `App`: il canvas non esiste
ancora e nessuno strumento ha effetto. Nessuna scorciatoia da tastiera.

## Dipendenze notevoli

`@mantine/core`, `@mantine/hooks`, `@tabler/icons-react`, `@tauri-apps/api`,
`@tauri-apps/plugin-opener`.
