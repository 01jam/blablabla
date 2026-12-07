# Canvas (`_packages/canvas`)

Ultimo consolidamento: 2026-12-07

Tutto il codice PixiJS v8. Dipende da `pixi.js`, `@csuite/document` e
`@fontsource-variable/inter`. Esporta `Editor`, `EditorOptions`, `Tool`,
`FONT_FAMILY`, `textSize`, `isCssColor`.

## Moduli

| File            | Ruolo                                                                 |
| --------------- | --------------------------------------------------------------------- |
| `editor.ts`     | `Editor`: monta Pixi nell'elemento host, si iscrive allo store, disegna la pagina aperta, gestisce puntatore, rotella, tastiera, cursori e modifica del testo |
| `camera.ts`     | `Camera` `{x, y, zoom}`: conversioni schermo↔mondo, `panBy`, `zoomAt` (zoom 0.02–256) |
| `scene.ts`      | `Scene`: un oggetto Pixi per nodo annidato come l'albero; rettangoli, ellissi e gruppi sono `BoxDisplay` (ombra, sfondo e bordo, contenuto, ritaglio); ridisegna un nodo solo se cambia la sua serializzazione senza figli |
| `overlay.ts`    | `Overlay`: contorni di hover e selezione, maniglie, rettangolo di selezione, in pixel dello schermo (accento `#0d99ff`) |
| `handles.ts`    | maniglie di un nodo (o del box di una selezione multipla): 8 di resize + rotazione (24px sopra il lato alto); per le linee 2 estremi; `cursorFor` |
| `geometry.ts`   | `toLocal`/`toWorld`, angoli, bounds, hit-test per tipo (un gruppo si prende solo se ha `background` o `border`) |
| `transforms.ts` | `Tool`, `createNode`, `spanned` (disegno), `resized`, `rotated`, `moved`, `lineThrough`, `withFixedSize`, `withFontSize` — funzioni pure sul nodo |
| `selection.ts`  | `selectionBox` (box allineato agli assi di più nodi, come rettangolo), `resizedMany`, `rotatedMany` |
| `paint.ts`      | `isCssColor` (`CSS.supports`, escluse le parole senza colore come `inherit`, `currentcolor`), `toPixiPaint`: qualunque colore CSS → `{color, alpha}` disegnando e leggendo un pixel, con cache |
| `text.ts`       | `FONT_FAMILY` (`'Inter Variable'`), `loadFont`, stile Pixi dal CSS del testo, `textSize` (misura con `CanvasTextMetrics`, cache per testo + stile: l'app la passa allo store come `measureText`) |
| `cursors.ts`    | i cursori del canvas (vedi sotto) |
| `yaru-cursors.ts` | immagini PNG 24px dei cursori Yaru in data URL, generato da `.claudecorner/yaru-cursors.py` dai file Xcursor installati; licenza in `yaru-cursors.LICENSE.md` |

## Coordinate

Lo store tiene coordinate relative al gruppo. L'editor lavora su `resolve()` dei
nodi della pagina aperta (`currentPage`, cache per riferimento dei nodi):
geometria, hit-test, maniglie e trasformazioni usano i nodi nel mondo; `commit`
riporta il risultato nel sistema del gruppo (`relativeTo(parentTransform, …)`) e
chiama `store.replace`. La vista (camera) è una sola per tutte le pagine.

## Rendering

Pixi con `backgroundAlpha: 0`. Sotto, sull'elemento host, sfondo e griglia della
pagina (`drawPage`): `background-color` della pagina (vuoto = quello dell'app) e,
con la griglia accesa, un `radial-gradient` ripetuto di puntini da 1px, passo 20
unità del mondo che raddoppia finché a schermo è sotto 12px, allineato ai multipli
del passo con `background-position`.

Il disegno viene da `style`: `background`, `border` (dentro il box,
`box-sizing: border-box`; `dashed` e `dotted` pieni), `border-radius`, `opacity`,
`box-shadow` (una, sfocata con `BlurFilter`), `overflow: hidden` (i figli del
gruppo ritagliati con la sua forma), `stroke`/`stroke-width` delle linee, `color`
e font dei testi. I colori sono testo CSS e passano da `toPixiPaint`; un colore non
valido non si disegna (un testo resta nero). Il container `world` ha posizione
`-camera * zoom` e scala `zoom`; l'overlay sta sopra, non scalato. I nodi nascosti
hanno `visible = false`. La risoluzione dei `Text` sale con lo zoom (fino a 8×
`devicePixelRatio`). `init` attende Inter prima di inizializzare Pixi.

Gli eventi DOM sono sul `<canvas>`; l'event system di Pixi non si usa. Hit-test
geometrico, tolleranza 4px dello schermo, nodo più in alto vince; nodi nascosti o
bloccati (anche per un antenato) non si prendono.

## Interazione

| Strumento / input             | Effetto                                                        |
| ----------------------------- | -------------------------------------------------------------- |
| `rectangle`, `ellipse`, `line`| trascinamento disegna alla radice; click crea 100×100 (linea lunga 100); Shift = 1:1 (non sulle linee); poi si torna a `select` |
| `text`                        | click crea un testo vuoto e apre la modifica; si torna a `select` |
| click (`select`)              | seleziona il gruppo di primo livello; dentro un gruppo in cui è selezionato qualcosa, i suoi figli |
| Shift+click                   | aggiunge/toglie dalla selezione                                |
| Ctrl/Meta+click               | il nodo più profondo                                           |
| doppio click                  | scende di un livello verso il nodo sotto il puntatore; su un testo già selezionato apre la modifica |
| trascinamento                 | sposta la selezione (non i figli di gruppi flex); su vuoto rettangolo di selezione, solo nodi di primo livello (AABB che interseca) |
| Alt+trascinamento             | al primo spostamento oltre 3px duplica (`store.duplicate`) e sposta le copie; gli originali restano |
| trascinamento di un figlio flex | riordina fra i fratelli confrontando il puntatore con i loro centri lungo la direzione (ignora le righe del wrap) |
| maniglie (selezione singola)  | resize con lato opposto fermo, Shift = proporzioni (sui lati l'altra dimensione cresce attorno al centro); su un gruppo scrive `width`/`height` dell'asse toccato; rotazione attorno al centro, Shift = scatti di 45° dell'angolo finale; estremi delle linee |
| maniglie (selezione multipla) | sul box della selezione, solo nodi non bloccati: resize (Shift = proporzioni) scala forme e gruppi non ruotati, gli estremi delle linee, il `font-size` dei testi; i nodi ruotati si spostano col box e tengono le misure. Rotazione di tutti attorno al centro del box (Shift = scatti di 45° della rotazione aggiunta). Il box resta allineato agli assi |
| `hand`, spazio, tasto centrale| pan                                                            |
| rotella / Shift+rotella       | pan verticale / orizzontale                                    |
| Ctrl/Meta + rotella, pinch    | zoom sul puntatore; per evento il delta è limitato a 20, così uno scatto della rotella zooma di circa il 22% |

Ogni gesto del puntatore (pointerdown → pointerup) è racchiuso in
`store.beginGesture`/`endGesture`: si annulla in un passo solo.

L'hover evidenzia il nodo che un click selezionerebbe; quello di `store.hovered`
vale quando il puntatore non è su un nodo. Lo strumento lo decide l'app
(`setTool`); l'editor chiede di tornare a `select` con `onToolChange` dopo aver
creato un nodo. Shift premuto o lasciato durante un gesto riapplica il gesto
all'ultima posizione. Resize di un testo scala `font-size`.

Modifica del testo: `textarea` assoluta sopra il nodo (nascosto nella scena),
aggiorna il nodo a ogni input; Esc, Ctrl+Invio o perdita del focus chiudono; un
testo vuoto si elimina.

## Cursori

Uguali su ogni sistema, impostati sul `<canvas>`, ognuno col cursore di sistema
come riserva. Dal tema Yaru di Ubuntu (CC BY-SA 4.0, © Sam Hewitt, attribuzione
in `yaru-cursors.LICENSE.md`), a 24px: freccia, croce (strumenti di disegno ed
estremi delle linee), mano aperta e chiusa (pan), i quattro resize delle maniglie,
duplicazione (freccia Yaru con dietro la sola punta, 6px a destra e 2px in
basso). La rotazione (freccia antioraria) è un SVG disegnato nel progetto. Il
cursore di duplicazione compare con Alt premuto su un nodo prendibile, fuori dalle
maniglie (Alt si legge da tastiera e da `pointermove`, si azzera perdendo il
focus della finestra); durante un gesto il cursore resta quello d'inizio.
