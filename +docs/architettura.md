# Architettura

Ultimo consolidamento: 2026-12-07

csuite è un'app desktop Tauri per le funzioni di Figma di uso quotidiano, in un
monorepo Turborepo con npm workspaces.

## Workspace

| Path              | Cosa                                                   |
| ----------------- | ------------------------------------------------------ |
| `_apps/desktop`   | l'app desktop Tauri — [app-desktop.md](app-desktop.md) |
| `_packages/`      | package condivisi (vuoto)                              |
| `_tools/`         | tool di sviluppo (vuoto)                               |

## Comandi di root

Gli script di `package.json` delegano a turbo (`turbo.json`):

| Script        | Effetto                                                        |
| ------------- | -------------------------------------------------------------- |
| `dev`         | `tauri dev` di `desktop`: Vite su `localhost:1420` + finestra  |
| `build`       | `tauri build`: bundle installabili dell'app                    |
| `check-types` | `tsc --noEmit` nei workspace                                   |
| `lint`, `test`| delegati a turbo; nessun workspace li definisce                |
| `format`      | prettier su ts, tsx, md, json                                  |

Toolchain: Node ≥ 20 con npm 11, Rust stable (Cargo) per `src-tauri`. Su Linux
servono webkit2gtk 4.1 e libsoup 3.

## Persistenza

Nessun backend. Ogni progetto è un file binario locale, aperto e salvato
dall'app; il formato non è ancora definito.

## Git

`.gitignore` di root esclude `node_modules`, `dist`, `.turbo`, le env locali
(`/.env`, `/.env.local`, `/.env.prod`), `src-tauri/target/` e `/.claudecorner`.
