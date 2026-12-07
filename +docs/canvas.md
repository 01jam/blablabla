# Canvas (`_packages/canvas`)

Ultimo consolidamento: 2026-12-07

Tutto il codice PixiJS v8. Dipende da `pixi.js`, `@csuite/document` e
`@fontsource-variable/inter`. Esporta `Editor`, `Tool`,
`FONT_FAMILY`, `isCssColor`.

## Moduli

| File            | Ruolo                                                                 |
| --------------- | --------------------------------------------------------------------- |
| `editor.ts`     | `Editor`: monta Pixi nell'elemento host, si iscrive allo store, gestisce puntatore, rotella, tastiera e modifica del testo |
| `camera.ts`     | `Camera` `{x, y, zoom}`: conversioni schermo↔mondo, `panBy`, `zoomAt` (zoom 0.02–256) |
| `scene.ts`      | `Scene`: un oggetto Pixi per nodo annidato come l'albero (`GroupDisplay` = sfondo + contenuto); ridisegna un nodo solo se cambia la sua serializzazione senza figli |
| `overlay.ts`    | `Overlay`: contorni di hover e selezione, maniglie, rettangolo di selezione, in pixel dello schermo (accento `#0d99ff`) |
| `handles.ts`    | maniglie di un nodo (o del box di una selezione multipla): 8 di resize + rotazione (24px sopra il lato alto); per le linee 2 estremi |
| `geometry.ts`   | `toLocal`/`toWorld`, angoli, bounds, hit-test per tipo (un gruppo si prende solo se ha fill o stroke) |
| `transforms.ts` | `Tool`, `createNode`, `spanned` (disegno), `resized`, `rotated`, `moved`, `lineThrough` — funzioni pure sul nodo |
| `selection.ts`  | `selectionBox` (box allineato agli assi di più nodi, come rettangolo), `resizedMany`, `rotatedMany` |
| `paint.ts`      | `isCssColor` (`CSS.supports`, escluse le parole senza colore come `inherit`, `currentcolor`), `toPixiPaint`: qualunque colore CSS → `{color, alpha}` disegnando e leggendo un pixel, con cache |
| `text.ts`       | `FONT_FAMILY` (`'Inter Variable'`), `loadFont`, `measured` (misura con `CanvasTextMetrics`) |

## Coordinate

Lo store tiene coordinate relative al gruppo. L'editor lavora su `resolve()`
(cache per riferimento di `project.nodes`): geometria, hit-test, maniglie e
trasformazioni usano i nodi nel mondo; `commit` riporta il risultato nel sistema
del gruppo (`relativeTo(parentTransform, …)`) e chiama `store.replace`.

## Rendering

Pixi con `backgroundAlpha: 0`: sotto si vede lo sfondo dell'app. I colori dei
nodi sono testo CSS e passano da `toPixiPaint`; un colore non valido non si
disegna (un testo resta nero). Il container
`world` ha posizione `-camera * zoom` e scala `zoom`; l'overlay sta sopra, non
scalato. I nodi nascosti hanno `visible = false`. La risoluzione dei `Text` sale
con lo zoom (fino a 8× `devicePixelRatio`). `init` attende Inter prima di
inizializzare Pixi.

Gli eventi DOM sono sul `<canvas>`; l'event system di Pixi non si usa. Hit-test
geometrico, tolleranza 4px dello schermo, nodo più in alto vince; nodi nascosti o
bloccati (anche per un antenato) non si prendono.

## Interazione

| Strumento / input             | Effetto                                                        |
| ----------------------------- | -------------------------------------------------------------- |
| `rectangle`, `ellipse`, `line`| trascinamento disegna alla radice; click crea 100×100 (linea lunga 100); Shift = 1:1 (non sulle linee); lo strumento resta attivo |
| `text`                        | click crea un testo vuoto e apre la modifica; lo strumento resta attivo |
| click (`select`)              | seleziona il gruppo di primo livello; dentro un gruppo in cui è selezionato qualcosa, i suoi figli |
| Shift+click                   | aggiunge/toglie dalla selezione                                |
| Ctrl/Meta+click               | il nodo più profondo                                           |
| doppio click                  | scende di un livello verso il nodo sotto il puntatore; su un testo già selezionato apre la modifica |
| trascinamento                 | sposta la selezione (non i figli di gruppi flex); su vuoto rettangolo di selezione, solo nodi di primo livello (AABB che interseca) |
| trascinamento di un figlio flex | riordina fra i fratelli confrontando il puntatore con i loro centri lungo la direzione (ignora le righe del wrap) |
| maniglie (selezione singola)  | resize con lato opposto fermo, Shift = proporzioni (sui lati l'altra dimensione cresce attorno al centro); su un gruppo rende `fixed` l'asse toccato; rotazione attorno al centro; estremi delle linee |
| maniglie (selezione multipla) | sul box della selezione, solo nodi non bloccati: resize (Shift = proporzioni) scala forme e gruppi non ruotati, gli estremi delle linee, il font dei testi; i nodi ruotati si spostano col box e tengono le misure. Rotazione di tutti attorno al centro del box. Il box resta allineato agli assi |
| `hand`, spazio, tasto centrale| pan                                                            |
| rotella / Shift+rotella       | pan verticale / orizzontale                                    |
| Ctrl/Meta + rotella, pinch    | zoom sul puntatore                                             |

L'hover evidenzia il nodo che un click selezionerebbe; quello di `store.hovered`
vale quando il puntatore non è su un nodo. Lo strumento lo decide l'app
(`setTool`); l'editor non lo cambia mai. Shift premuto o lasciato durante un
gesto riapplica il gesto all'ultima posizione. Resize di un testo scala
`fontSize`.

Modifica del testo: `textarea` assoluta sopra il nodo (nascosto nella scena),
aggiorna il nodo a ogni input; Esc, Ctrl+Invio o perdita del focus chiudono; un
testo vuoto si elimina.
