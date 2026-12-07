---
Tipo: feature
Stato: in corso
Aperta il: 2026-12-07
Primo commit:
Docs impattati: +docs/architettura.md, +docs/app-desktop.md, +docs/ui.md
Regole rilevanti: —
---

# Bootstrap di csuite

## Obiettivo

Il monorepo Turborepo esiste e l'app desktop Tauri si avvia in sviluppo e si
builda, pronta a ospitare le prime funzioni di uso quotidiano che oggi si fanno in
Figma.

## Stato attuale

Tutte le fasi (F0–F4) fatte; mancano il primo commit e la chiusura.

- Root: repo git su `main` (nessun commit), `package.json` con workspace
  `_apps/*`, `_packages/*`, `_tools/*` e script che delegano a turbo, `turbo.json`,
  `.gitignore` (Node, Tauri, `/.claudecorner`). Dev deps: `turbo`, `prettier`,
  `typescript`.
- `_apps/desktop`: Tauri 2 + Vite + React + TS, identifier `studio.hund.csuite`,
  productName `csuite`, finestra 1280×800. Script: `dev` = `tauri dev`, `build` =
  `tauri build`, `dev:web`/`build:web` per il solo frontend (usati da
  `beforeDevCommand`/`beforeBuildCommand`), `check-types`.
- UI: Mantine (`MantineProvider`, color scheme auto, postcss preset). `App.tsx` è
  uno scheletro `AppShell` senza header: navbar "Livelli", aside "Proprietà", main
  "Canvas" segnaposto. Sopra il canvas, in basso al centro, una card flottante
  (`src/toolbar/`) con gli strumenti come `ActionIcon` e un `FloatingIndicator`
  sullo strumento attivo: selezione, mano, rettangolo, ellisse, linea, testo
  (icone `@tabler/icons-react`). Lo strumento attivo è stato di `App`. Rimossi il demo `greet` e gli asset del template.
- Verificato: `npm run check-types`, `build:web`, `cargo build`; `npm run dev`
  dalla root apre la finestra; `npm run build` produce deb, rpm, AppImage e
  pacchetto pacman in `_apps/desktop/src-tauri/target/release/bundle/`.

## Decisioni

- **Monorepo Turborepo** con workspace `_apps/`, `_packages/`, `_tools/`, anche se
  oggi il pezzo è uno solo: package condivisi (motore del canvas, formato file)
  sono in vista.
- **Storage dei progetti (F3): file binario locale.** Ogni progetto si salva e si
  apre come file binario sul disco dell'utente, tramite l'app. Nessun service di
  storage: scartato il service Express + Prisma per condivisione e sync, non
  serve al primo rilascio. Il formato del file si definisce insieme al modello del
  documento, nella feature del canvas.
- **Primo rilascio (F1): canvas infinito + forme** — pan/zoom, rettangoli,
  ellissi, linee, testo, selezione e trasformazioni. Scartati per ora: frame e
  auto-layout, import immagini ed export, ispezione per sviluppo.
- **Frontend: Vite + React + TS** (template ufficiale Tauri). Scartato Next in
  export statico: in Tauri il server Next non gira, si perderebbero route handler
  e SSR senza guadagni.
- **UI: Mantine**, anche se l'app è un prodotto e non un manager (la regola
  hund-stack per i prodotti sarebbe React Aria): scelta esplicita dell'utente.
  Il tema e i composti stanno nell'app finché non c'è un secondo consumatore.
- **Niente header** nell'`AppShell`: non serve. La barra del titolo nativa resta.
- **Strumenti in una card flottante sopra il canvas**, in basso, con
  `FloatingIndicator` sull'attivo: lascia libere le colonne laterali per livelli e
  proprietà.
- **Rendering del canvas: WebGL/WebGPU.** Più lavoro di SVG o Canvas 2D (testo,
  hit-testing, tessellazione da scrivere), scelto per le prestazioni con molti
  oggetti. Libreria o motore scritto a mano: da decidere nella feature del canvas.

## Fasi aperte

- [x] F0 — `git init`, monorepo Turborepo in root, script npm di root.
- [x] F1 — elencare le funzioni Figma "day to day" da coprire nel primo rilascio.
- [x] F2 — scaffolding dell'app Tauri in `_apps/`, frontend web scelto e avvio in dev.
- [x] F3 — decidere lo storage dei progetti (locale vs service); se service, crearlo in `_apps/`.
- [x] F4 — build dell'app desktop per la piattaforma di sviluppo.
