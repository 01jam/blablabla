# Documento (`_packages/document`)

Ultimo consolidamento: 2026-12-07

Modello del progetto, albero, layout, store e formato file. Nessuna dipendenza da
Pixi né da Tauri; unica dipendenza `@msgpack/msgpack`. Nessun test automatico nel
package.

## Modello (`src/model.ts`)

`Project = { nodes: SceneNode[] }`: albero in ordine di disegno (in ogni lista il
primo sta sotto, l'ultimo sopra).

Campi comuni: `id` (UUID), `name`, `x`, `y`, `width`, `height`, `rotation`
(radianti), `visible`, `locked`, `grow`, `alignSelf`. Il nodo vive nel box locale
`[0, width] × [0, height]`, con l'origine in `(x, y)` e ruotato attorno
all'origine; `x`, `y`, `rotation` sono **relativi al gruppo genitore**. `grow` e
`alignSelf` contano solo dentro un gruppo flex. `NODE_DEFAULTS` dà i valori di un
nodo nuovo.

| `type`                 | Campi propri                                        | Note                                          |
| ---------------------- | --------------------------------------------------- | --------------------------------------------- |
| `rectangle`, `ellipse` | `fill`, `stroke` (`#rrggbb` o `null`), `strokeWidth` | ellisse inscritta nel box                    |
| `line`                 | `stroke`, `strokeWidth`                             | segmento `(0,0)→(width,0)`, `height` sempre 0 |
| `text`                 | `text`, `fontSize`, `fill`                          | `width`/`height` = misura del testo renderizzato |
| `group`                | `children`, `layout`, `sizing`, `fill`, `stroke`, `strokeWidth`, `cornerRadius` | mai vuoto |

`GroupLayout`: `mode` (`free` | `flex`), `direction` (`row` | `column`), `wrap`,
`gap`, `rowGap`, `padding` (4 lati), `justify` (`start` | `center` | `end` |
`space-between`), `align` (`start` | `center` | `end` | `stretch`). I parametri
flex restano anche in modalità `free`. `sizing`: per asse `hug` o `fixed`.

`nextName(project, type)` conta i nodi del tipo in tutto l'albero: "Rettangolo
N", "Ellisse N", "Linea N", "Testo N", "Gruppo N".

## Albero e trasformazioni (`src/tree.ts`)

| Funzione                         | Cosa                                                        |
| -------------------------------- | ----------------------------------------------------------- |
| `resolve(project)`               | tutti i nodi in ordine di disegno con `world` (il nodo con `x`, `y`, `rotation` nel mondo), `parent`, `parentTransform`, `depth`, `hidden` e `locked` ereditati |
| `apply`, `unapply`, `compose`, `relativeTo` | trasformazioni `{x, y, rotation}` fra sistemi di coordinate |
| `frameOf(nodes, groupId)`        | sistema dei figli di un gruppo (`null` = radice) nel mondo  |
| `findNode`, `parentOf`, `ancestorsOf`, `childrenOf` | ricerca                                  |
| `mapTree`, `removeFromTree`, `insertIntoTree` | modifiche immutabili                           |
| `pruneEmptyGroups`               | toglie i gruppi senza figli, a catena                      |

## Layout (`src/layout.ts`)

`layoutProject` ricalcola dal basso dimensioni dei gruppi e posizioni dei figli
dei gruppi flex; i risultati sono salvati nei nodi.

- **Gruppo libero**: sugli assi `hug` il box abbraccia i figli visibili (box
  allineati agli assi dei figli ruotati); i figli restano fermi nel mondo, si
  sposta l'origine del gruppo.
- **Gruppo flex**: sottoinsieme di CSS flexbox. I figli nascosti non partecipano.
  Si va a capo solo con `wrap` e dimensione principale `fixed`. `grow` divide lo
  spazio libero della riga; `stretch` porta il figlio all'altezza della riga (con
  una sola riga e asse trasversale `fixed`, all'intero spazio interno).
  `align-content` è sempre `start`. Sugli assi `hug` il gruppo misura contenuto +
  padding. `grow` e `stretch` ridimensionano solo rettangoli, ellissi e gruppi non
  ruotati; un gruppo ridimensionato così viene ridisposto con quella dimensione.

## Store (`src/store.ts`)

`ProjectStore`: stato immutabile `{ project, selection, hovered, filePath }`,
`getState`/`subscribe` compatibili con `useSyncExternalStore`. A ogni modifica del
progetto: `pruneEmptyGroups`, poi `layoutProject`, poi la selezione perde gli id
spariti.

| Metodo        | Effetto                                                        |
| ------------- | -------------------------------------------------------------- |
| `add`         | aggiunge in cima alla radice e seleziona                       |
| `replace`     | sostituisce i nodi con lo stesso id ovunque; un gruppo tiene i suoi figli |
| `update`      | `replace` con una funzione sul nodo attuale                    |
| `remove`      | elimina (con i discendenti)                                    |
| `select`      | selezione, id a qualunque profondità                           |
| `hover`       | nodo evidenziato da fuori dal canvas (pannello Livelli)        |
| `group`       | gruppo libero `hug` attorno ai nodi con lo stesso genitore del primo, al posto del più alto; lo seleziona |
| `ungroup`     | sostituisce il gruppo con i figli, fermi nel mondo; li seleziona |
| `move`        | sposta nodi nei figli di un gruppo (o radice) a un indice contato prima dello spostamento, fermi nel mondo; rifiuta un gruppo dentro se stesso o un discendente |
| `load`        | progetto da file, selezione vuota                              |
| `setFilePath` | dopo un salvataggio                                            |

Niente undo/redo.

## Formato `.csuite` (`src/file.ts`)

| Byte | Contenuto                                    |
| ---- | -------------------------------------------- |
| 0–3  | magic `CSUI` (`43 53 55 49`)                 |
| 4–5  | `FORMAT_VERSION`, uint16 big-endian (oggi 2) |
| 6–   | `Project` in MessagePack                     |

Versione 1: nodi piatti senza `visible`, `locked`, `grow`, `alignSelf`; in
lettura si completano con `NODE_DEFAULTS`. `decodeProject` lancia
`InvalidProjectFileError` se manca il magic, se la versione supera
`FORMAT_VERSION` o se `nodes` non è un array. Nessuna altra validazione dei nodi.
