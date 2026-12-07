# Architettura

Ultimo consolidamento: 2026-12-07

csuite è un'app desktop Tauri per le funzioni di Figma di uso quotidiano, in un
monorepo Turborepo con npm workspaces.

## Workspace

| Path                 | Package            | Cosa                                                        |
| -------------------- | ------------------ | ----------------------------------------------------------- |
| `_apps/desktop`      | `desktop`          | app Tauri, colla React + Mantine — [app-desktop.md](app-desktop.md) |
| `_packages/canvas`   | `@csuite/canvas`   | tutto il codice Pixi: editor, scena, gesture — [canvas.md](canvas.md) |
| `_packages/document` | `@csuite/document` | modello, store e formato `.csuite`, senza Pixi — [documento.md](documento.md) |
| `_tools/`            | —                  | tool di sviluppo (vuoto)                                     |

Dipendenze: `desktop` → `@csuite/canvas` → `@csuite/document`; `desktop` usa anche
`@csuite/document` direttamente. I package sono esportati da sorgente
(`"exports": { ".": "./src/index.ts" }`), senza build: Vite li compila con l'app.
Ognuno ha `tsconfig.json` proprio e lo script `check-types`.

## Comandi di root

Gli script di `package.json` delegano a turbo (`turbo.json`):

| Script        | Effetto                                                        |
| ------------- | -------------------------------------------------------------- |
| `dev`         | `tauri dev` di `desktop`: Vite su `localhost:1420` + finestra  |
| `build`       | `tauri build`: bundle installabili dell'app                    |
| `check-types` | `tsc --noEmit` in ogni workspace                               |
| `lint`, `test`| delegati a turbo; nessun workspace li definisce                |
| `format`      | prettier su ts, tsx, md, json                                  |

Toolchain: Node ≥ 20 con npm 11, Rust stable (Cargo) per `src-tauri`. Su Linux
servono webkit2gtk 4.1 e libsoup 3. Un Vite già attivo sulla porta 1420 fa
fallire `dev`.

## Persistenza

Nessun backend. Ogni progetto è un file binario locale `.csuite`, con la sua
cronologia, aperto e salvato dall'app con i dialog di sistema — formato in
[documento.md](documento.md). In più l'app tiene la sessione di lavoro (il
progetto aperto, anche mai salvato) nella sua cartella dati — vedi
[app-desktop.md](app-desktop.md#sessione).

## Build macOS

Tauri non compila per macOS da Linux: il dmg si fa su macOS.
`.github/workflows/build-macos.yml` (avvio manuale dalla tab Actions, `macos-latest`)
esegue `npm ci` e `npx tauri build --target universal-apple-darwin --bundles dmg`
in `_apps/desktop`, e pubblica il dmg universale come artifact
`csuite-macos-dmg`. Firma solo ad-hoc, nessuna notarizzazione: al primo avvio
macOS chiede tasto destro → Apri (o `xattr -cr`). Il workflow deve stare sul
branch di default per comparire fra quelli avviabili; si lancia su qualunque
branch.

## Git

Remote `origin`: `github.com/01jam/blablabla` (pubblico). Nei messaggi di commit
nessuna riga `Co-Authored-By`.

`.gitignore` di root esclude `node_modules`, `dist`, `.turbo`, le env locali
(`/.env`, `/.env.local`, `/.env.prod`), `src-tauri/target/` e `/.claudecorner`.
`.claude/skills/` (skill Mantine) e `.mcp.json` (server MCP di Mantine) sono
versionati.
