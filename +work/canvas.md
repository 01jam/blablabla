---
Tipo: feature
Stato: in corso
Aperta il: 2026-12-07
Primo commit:
Docs impattati: +docs/app-desktop.md, +docs/architettura.md, +docs/canvas.md, +docs/formato-file.md
Regole rilevanti: —
---

# Canvas e file dei progetti

## Obiettivo

Sul canvas infinito si creano rettangoli, ellissi, linee e testi con gli strumenti
della toolbar, si selezionano, spostano, ridimensionano, ruotano ed eliminano, e
il progetto si salva e si riapre come file binario locale `.csuite`.

## Stato attuale

F0–F4 scritte. Non committate.

- `_packages/document` (`@csuite/document`, nessuna dipendenza da Pixi): modello
  (`model.ts`), `ProjectStore` immutabile con subscribe (`store.ts`), formato
  `.csuite` (`file.ts`).
- `_packages/canvas` (`@csuite/canvas`, dipende da `pixi.js` e `@csuite/document`):
  `Editor` (monta Pixi, gesture), `Camera`, `Scene` (un oggetto Pixi per nodo),
  `Overlay` (contorni, maniglie, rettangolo di selezione in pixel dello schermo),
  `handles.ts`, `geometry.ts`, `transforms.ts` (creazione, resize, rotate),
  `text.ts` (misura del testo).
- App: `src/canvas/Canvas.tsx` monta l'`Editor`; `App.tsx` possiede store e
  strumento, scorciatoie Canc/Backspace (elimina), Esc (deseleziona), Ctrl+S,
  Ctrl+Shift+S, Ctrl+O; `src/project/files.ts` apre e salva coi plugin Tauri
  `dialog` e `fs` (permessi `allow-open`, `allow-save`, `allow-read-file`,
  `allow-write-file`), errori come notifiche Mantine.

Verificato nel browser (`dev:web`): creazione di rettangolo, ellisse, linea e
testo, selezione con click e rettangolo, resize da angolo, rotazione, Canc, zoom
con Ctrl+rotella, pan con lo strumento mano. Round-trip del formato e rifiuto di
file estranei o di versione futura verificati con
`.claudecorner/file-roundtrip.ts`. `check-types`, `build:web` e `cargo build` ok.
Shift (quadrato in creazione, proporzioni nel resize) e `Kbd` verificati nel
browser con eventi sintetici.
**Non verificati**: apri/salva dentro l'app Tauri (nel browser i plugin non
esistono), maniglie degli estremi della linea, doppio click per modificare un
testo, pan con spazio e tasto centrale.

## Decisioni

- **Motore: PixiJS v8.** 2D su WebGL (WebGPU dove c'è), forme e testo pronti.
  Scartati CanvasKit (WASM ~7MB, API a basso livello) e WebGL2 a mano (tessellazione,
  testo, antialiasing tutti da scrivere).
- **Formato del file in questa feature**, insieme al modello del documento:
  scelta dell'utente.
- **Codice Pixi in un package a parte** (`_packages/canvas`), modello e formato in
  `_packages/document`: l'app resta colla React + Tauri. Package esportati da
  sorgente (`exports: ./src/index.ts`), senza build.
- **Interazione senza l'event system di Pixi**: hit-test geometrico nel box locale
  di ogni nodo (`geometry.ts`), più semplice da far coincidere con maniglie e
  rettangolo di selezione.
- **Modello a box locale ruotato attorno all'origine** (come Figma): una linea è
  un box alto 0 lungo `width`, ruotato. Rotazione dall'interfaccia attorno al
  centro.
- **Testo**: `width`/`height` sono misurati con `CanvasTextMetrics` e salvati nel
  modello; il resize scala `fontSize`. Si modifica in una `textarea` sopra il
  canvas; un testo lasciato vuoto si elimina.
- **Formato `.csuite`**: magic `CSUI`, versione uint16 big-endian, `Project` in
  MessagePack. File di versione maggiore rifiutati.
- **Sfondo del canvas trasparente**: sotto si vede lo sfondo dell'app, che segue il
  tema. Linee e testi neri di default si leggono male sul tema scuro: per renderli
  visibili si mettono su un frame bianco (frame non ancora previsti). Scartato lo
  sfondo fisso `#f5f5f5`.
- **Shift**: disegnando un rettangolo o un'ellisse dà un box 1:1; nel resize
  mantiene le proporzioni del nodo (dalle maniglie dei lati l'altra dimensione
  cresce attorno al centro). Premuto o lasciato a puntatore fermo aggiorna subito.
  Sulle linee non fa nulla.
- **Combinazione di tasti premuta** mostrata con `Kbd` di Mantine in basso a
  sinistra sul canvas (`src/canvas/PressedKeys.tsx`); ignorata mentre si scrive in
  un campo.
- **Il canvas sta in un `Box` relativo dentro `AppShell.Main`**: `Main` ha il
  padding delle colonne laterali, e un canvas in `inset: 0` finiva sotto la navbar.
- **Font Inter incluso** (`@fontsource-variable/inter`, importato da
  `_packages/canvas/src/text.ts`), usato dal canvas e dal tema Mantine
  (`FONT_FAMILY` esportato dal package). Il font di default di Mantine su Linux
  cade su Nimbus Sans, le cui metriche spostano il testo in alto (tooltip non
  centrati); Inter non era installato, quindi anche i testi del canvas cadevano su
  un font di sistema diverso da macchina a macchina. L'`Editor` attende il font
  prima di misurare.
- **Fuori scope**: undo/redo, scorciatoie degli strumenti, Shift sulle linee,
  resize e rotazione di selezioni multiple, pannelli Livelli e Proprietà, titolo
  della finestra col nome del file, avviso di modifiche non salvate.

## Fasi aperte

- [x] F0 — modello del documento e store.
- [x] F1 — canvas Pixi: camera, pan e zoom.
- [x] F2 — creazione di rettangoli, ellissi, linee e testi.
- [x] F3 — selezione (click, shift, rettangolo), spostamento, ridimensionamento, rotazione, eliminazione.
- [x] F4 — formato binario `.csuite`, apri e salva con i dialog di Tauri.
