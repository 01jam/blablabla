# Canvas (`_packages/canvas`)

Ultimo consolidamento: 2026-12-07

Tutto il codice PixiJS v8. Dipende da `pixi.js`, `@csuite/document` e
`@fontsource-variable/inter`. Esporta `Editor`, `EditorOptions`, `Tool`,
`FONT_FAMILY`.

## Moduli

| File            | Ruolo                                                                 |
| --------------- | --------------------------------------------------------------------- |
| `editor.ts`     | `Editor`: monta Pixi nell'elemento host, si iscrive allo store, gestisce puntatore, rotella, tastiera e modifica del testo |
| `camera.ts`     | `Camera` `{x, y, zoom}`: conversioni schermo↔mondo, `panBy`, `zoomAt` (zoom 0.02–256) |
| `scene.ts`      | `Scene`: un `Graphics`/`Text` per nodo, ridisegnato solo se il nodo cambia per riferimento |
| `overlay.ts`    | `Overlay`: contorni di hover e selezione, maniglie, rettangolo di selezione, in pixel dello schermo (accento `#0d99ff`) |
| `handles.ts`    | maniglie del nodo selezionato da solo: 8 di resize + rotazione (24px sopra il lato alto); per le linee 2 estremi |
| `geometry.ts`   | `toLocal`/`toWorld`, angoli, bounds, hit-test per tipo                 |
| `transforms.ts` | `Tool`, `createNode`, `spanned` (disegno), `resized`, `rotated`, `moved`, `lineThrough` — funzioni pure sul modello |
| `text.ts`       | `FONT_FAMILY` (`'Inter Variable'`), `loadFont`, `measured` (misura con `CanvasTextMetrics`) |

## Rendering

Pixi con `backgroundAlpha: 0`: sotto si vede lo sfondo dell'app. Il container
`world` ha posizione `-camera * zoom` e scala `zoom`; l'overlay sta sopra, non
scalato. La risoluzione dei `Text` sale con lo zoom (fino a 8× `devicePixelRatio`).
`init` attende Inter prima di inizializzare Pixi.

Gli eventi DOM sono sul `<canvas>`; l'event system di Pixi non si usa. Hit-test
geometrico nel box locale, tolleranza 4px dello schermo, nodo più in alto vince.

## Interazione

| Strumento / input             | Effetto                                                        |
| ----------------------------- | -------------------------------------------------------------- |
| `rectangle`, `ellipse`, `line`| trascinamento disegna; click crea 100×100 (linea lunga 100); Shift = 1:1 (non sulle linee) |
| `text`                        | click crea un testo vuoto e apre la modifica                   |
| `select`                      | click seleziona, Shift+click aggiunge/toglie, trascinamento sposta, su vuoto rettangolo di selezione (AABB che interseca) |
| maniglie (selezione singola)  | resize con lato opposto fermo, Shift = proporzioni (sui lati l'altra dimensione cresce attorno al centro); rotazione attorno al centro; estremi delle linee |
| doppio click su testo         | modifica                                                       |
| `hand`, spazio, tasto centrale| pan                                                            |
| rotella / Shift+rotella       | pan verticale / orizzontale                                    |
| Ctrl/Meta + rotella, pinch    | zoom sul puntatore                                             |

Dopo aver creato un nodo l'editor chiama `onToolChange("select")`. Shift premuto
o lasciato durante un gesto riapplica il gesto all'ultima posizione. Resize di
un testo scala `fontSize`. Selezioni multiple: solo spostamento.

Modifica del testo: `textarea` assoluta sopra il nodo (nascosto nella scena),
aggiorna il nodo a ogni input; Esc, Ctrl+Invio o perdita del focus chiudono; un
testo vuoto si elimina.
