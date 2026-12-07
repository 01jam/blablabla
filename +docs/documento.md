# Documento (`_packages/document`)

Ultimo consolidamento: 2026-12-07

Modello del progetto, proprietà CSS, albero, layout, variabili e preset,
collegamenti, store con cronologia e formato file. Nessuna dipendenza da Pixi né
da Tauri né dal DOM; unica dipendenza `@msgpack/msgpack`. Nessun test automatico
nel package (test ad hoc in `.claudecorner/`, non versionati).

## Modello (`src/model.ts`)

`Project = { pages, presets, variables }`. `pages`: almeno una, nell'ordine in cui
si elencano. `Page = { id, name, nodes, background, grid }`: `nodes` è l'albero in
ordine di disegno (in ogni lista il primo sta sotto, l'ultimo sopra);
`background` colore CSS o `null` (segue il tema dell'app); `grid = { visible,
color }` per la griglia a puntini. `PAGE_DEFAULTS`: sfondo `null`, griglia spenta
`rgba(128, 128, 128, 0.1)`; `newPage(name)`; `emptyProject()` ha una pagina
"Pagina 1". Preset e variabili valgono in tutte le pagine.

Campi comuni dei nodi: `id` (UUID), `name`, `x`, `y`, `width`, `height`,
`rotation` (radianti), `visible`, `locked`, `style` (proprietà CSS → valore come
testo CSS), `presets` (id in ordine di cascata), `bindings` (proprietà CSS → nome
di variabile). Il nodo vive nel box locale `[0, width] × [0, height]`, con
l'origine in `(x, y)` e ruotato attorno all'origine; `x`, `y`, `rotation` sono
**relativi al gruppo genitore**. Tutto l'aspetto e il layout stanno in `style`.
`NODE_DEFAULTS` dà i valori di un nodo nuovo.

| `type`                 | Campi propri | Note                                             |
| ---------------------- | ------------ | ------------------------------------------------ |
| `rectangle`, `ellipse` | —            | ellisse inscritta nel box                        |
| `line`                 | —            | segmento `(0,0)→(width,0)`, `height` sempre 0    |
| `text`                 | `text`       | `width`/`height` = misura del testo renderizzato |
| `group`                | `children`   | mai vuoto                                        |

`nextName(page, type)` conta i nodi del tipo nella pagina: "Rettangolo N",
"Ellisse N", "Linea N", "Testo N", "Gruppo N".

## Proprietà CSS (`src/css.ts`)

Lo stile di un nodo è CSS valido, 1:1: nomi e valori del CSS. Le shorthand
(`padding`, `margin`, `border`) sono una proprietà sola; le longhand non ci sono.
`CSS_PROPERTIES` è il registro, nell'ordine delle card nel pannello. Ogni voce:
`family` (`box`, `appearance`, `text`, `layout`, etichette in
`CSS_FAMILY_LABELS`), `types` (tipi di nodo su cui ha senso), `where`
(`flex-child`: solo dentro un gruppo flex), `editor` (come si modifica e convalida:
`length`, `number`, `color`, `select`, `sides`, `border`, `shadow`, `text`),
`initial` (valore con cui si aggiunge), `card` e `cssDefault`.

| Famiglia   | Proprietà                                                                                     |
| ---------- | --------------------------------------------------------------------------------------------- |
| Box        | `width`, `height`, `min-width`, `max-width`, `min-height`, `max-height` (gruppi), `padding` (gruppi), `margin` (figli flex), `overflow` (gruppi) |
| Aspetto    | `background`, `border`, `box-shadow` (rettangoli, ellissi, gruppi), `border-radius` (rettangoli, gruppi), `opacity` (tutti), `stroke`, `stroke-width` (linee) |
| Testo      | `color`, `font-family`, `font-size`, `font-weight`, `line-height`, `letter-spacing`, `text-align`, `text-transform` |
| Layout     | `display` (`block`, `flex`), `flex-direction`, `flex-wrap`, `gap`, `row-gap`, `justify-content`, `align-items` (gruppi); `flex-grow`, `align-self` (figli flex) |

- `card: "size"` (`width`, `height`) e `card: "display"` (`display` e i parametri
  flex del gruppo, `DISPLAY_PROPERTIES`) stanno in una card del pannello e non si
  offrono in "Aggiungi proprietà"; `cssDefault` è il valore del CSS quando manca.
- `applicableProperties(node, parent)`: le proprietà che valgono sul nodo.
- Lettura: `parseLength` (`16`, `16px`; non `auto`), `parseNumber`,
  `parseSides`/`formatSides` (1–4 valori, forma più corta), `parseBorder`/
  `formatBorder` (`BORDER_STYLES`), `parseShadow`/`formatShadow` (un'ombra, niente
  `inset`). `isValidFor(name, value, isColor)` convalida per tipo di editor.
- Per layout e disegno: `isFlex` (`display: flex`), `sizingOf` (per asse `fixed`
  con una lunghezza in px, altrimenti `hug`), `flexLayoutOf`, `flexItemOf`,
  `sizeLimitsOf`. Default del CSS: `align-items: stretch`, `flex-wrap: nowrap`,
  `row-gap` = `gap`.

## Variabili e preset (`src/model.ts`, `src/variables.ts`)

- `Variable = { id, name, value, values }`: **senza tipo**, il valore è testo e lo
  interpreta la proprietà che lo usa. `value` è il valore base (vuoto = nessuno);
  `values` per id di preset, un preset senza voce non definisce la variabile.
  `valueIn(variable, presetId | null)`: il valore scritto (base con `null`).
- `Preset = { id, name }`: un insieme parziale di valori, agisce solo dove è
  assegnato. Un documento può non averne.
- Nomi nella forma dei nomi CSS: minuscole, cifre e trattini.
  `variableNameInput`/`presetNameInput` filtrano il testo mentre si scrive (spazi
  e `_` → `-`, accenti tolti, il resto sparisce); `normalizeVariableName`/
  `normalizePresetName` danno il nome da salvare (niente trattini in testa e in
  coda né doppi). Le variabili hanno segmenti separati da `/` (`colori/primario`):
  i gruppi si ricavano dai nomi (`variableTree`, gruppi prima, ordine alfabetico
  numerico); i preset no. `variableNameError` rifiuta nomi vuoti, duplicati,
  uguali a un gruppo o dentro una variabile; `presetNameError` vuoti o duplicati.
  `nextFreeName(taken, base, valid, separator)` per i nomi nuovi.
- **Cascata** (`presetCascade`, `resolveVariable`): per un nodo valgono i preset
  dei gruppi che lo contengono dal più esterno, poi i suoi, nella sua pagina; a
  parità di variabile vince l'ultimo, come nel CSS. Se nessun preset la definisce
  vale il valore base; senza nemmeno quello, nessun valore.

## Collegamenti (`src/bindings.ts`)

Una proprietà CSS si collega a una variabile **per nome**, anche di una variabile
che non esiste.

- `bindingState(project, nodeId, property, name, { isColor })`: `ok` (valore
  usabile), `unassigned` (la variabile esiste ma non ha valore per il nodo),
  `invalid` (il valore non va bene per la proprietà, `isValidFor`), `missing`
  (nessuna variabile con quel nome). `isColor` lo passa l'app (il documento non
  conosce il CSS; default: testo non vuoto).
- `applyBindings(project, nodes, options)`: scrive nelle proprietà collegate il
  valore della variabile; un collegamento non `ok` toglie la proprietà, che prende
  il valore del CSS (come `var()` senza valore valido). Le proprietà che il tipo
  di nodo non ha si ignorano.

## Albero e trasformazioni (`src/tree.ts`)

| Funzione                         | Cosa                                                        |
| -------------------------------- | ----------------------------------------------------------- |
| `resolve({ nodes })`             | tutti i nodi in ordine di disegno con `world` (il nodo con `x`, `y`, `rotation` nel mondo), `parent`, `parentTransform`, `depth`, `hidden` e `locked` ereditati |
| `apply`, `unapply`, `compose`, `relativeTo` | trasformazioni `{x, y, rotation}` fra sistemi di coordinate |
| `frameOf(nodes, groupId)`        | sistema dei figli di un gruppo (`null` = radice) nel mondo  |
| `findNode`, `parentOf`, `ancestorsOf`, `childrenOf` | ricerca                                  |
| `mapTree`, `removeFromTree`, `insertIntoTree` | modifiche immutabili                           |
| `cloneNode`                      | copia con id nuovi, anche del contenuto                    |
| `pruneEmptyGroups`               | toglie i gruppi senza figli, a catena                      |

## Layout (`src/layout.ts`)

`layoutNodes(nodes)` ricalcola dal basso dimensioni dei gruppi e posizioni dei
figli dei gruppi flex; i risultati sono salvati nei nodi.

- **Misure del gruppo**: per asse, `width`/`height` in px fissano la misura;
  senza (o `auto`) il gruppo abbraccia il contenuto. `min-*`/`max-*` limitano
  entrambi i casi.
- **Gruppo non flex**: sugli assi che abbracciano, il box contiene i figli
  visibili (box allineati agli assi dei figli ruotati); i figli restano fermi nel
  mondo, si sposta l'origine del gruppo.
- **Gruppo flex** (`display: flex`): sottoinsieme di CSS flexbox. I figli nascosti
  non partecipano. Si va a capo solo con `flex-wrap: wrap` e misura principale
  fissa. `flex-grow` divide lo spazio libero della riga; `stretch` porta il figlio
  all'altezza della riga (con una sola riga e asse trasversale fisso, all'intero
  spazio interno). `margin` dei figli, `padding` e `gap`/`row-gap` del gruppo.
  `align-content` è sempre `start`. Sugli assi che abbracciano il gruppo misura
  contenuto + padding. `flex-grow` e `stretch` ridimensionano solo rettangoli,
  ellissi e gruppi non ruotati; un gruppo ridimensionato così viene ridisposto con
  quella misura.

## Store (`src/store.ts`)

`new ProjectStore({ isColor, measureText })`: stato immutabile `{ project, pageId,
selection, hovered, filePath, timeline }`, `getState`/`subscribe` compatibili con
`useSyncExternalStore`. `pageId` è la pagina aperta: `currentPage(state)` la dà (la
prima se `pageId` non c'è più). I metodi sui nodi lavorano sulla pagina aperta.
A ogni modifica (`commit`), in **ogni pagina**: `pruneEmptyGroups`,
`applyBindings`, misura dei testi con `measureText` (passata dall'app: cambiare
`font-size` cambia il box), `layoutNodes`; poi la selezione perde gli id spariti.

| Metodo        | Effetto                                                        |
| ------------- | -------------------------------------------------------------- |
| `getNode`     | un nodo della pagina aperta                                    |
| `add`         | aggiunge in cima alla radice e seleziona                       |
| `replace`     | sostituisce i nodi con lo stesso id ovunque; un gruppo tiene i suoi figli |
| `update`      | `replace` con una funzione sul nodo attuale                    |
| `remove`      | elimina (con i discendenti)                                    |
| `duplicate`   | copia ogni nodo subito sopra l'originale, nello stesso gruppo; seleziona le copie e ne restituisce gli id |
| `copy`, `paste` | `copy` dà i nodi con posizione e rotazione nel mondo; `paste` ne incolla copie nuove nello stesso punto, in cima al gruppo dell'elemento selezionato (o alla radice), e le seleziona |
| `select`      | selezione, id a qualunque profondità                           |
| `hover`       | nodo evidenziato da fuori dal canvas (pannello Livelli)        |
| `group`       | gruppo che abbraccia i nodi con lo stesso genitore del primo, al posto del più alto; lo seleziona |
| `ungroup`     | sostituisce il gruppo con i figli, fermi nel mondo; i figli prendono i preset del gruppo sotto i loro; li seleziona |
| `move`        | sposta nodi nei figli di un gruppo (o radice) a un indice contato prima dello spostamento, fermi nel mondo; rifiuta un gruppo dentro se stesso o un discendente |
| `setStyle`, `removeStyle` | aggiunge o cambia una proprietà CSS; toglie una o più proprietà coi loro collegamenti, in un passo |
| `bind`, `unbind` | collega una proprietà a un nome (vuoto = scollega); scollegata, tiene il valore che aveva, o prende quello del CSS se non ne aveva |
| `addVariable` | variabile `variabile-N` senza valori; ne restituisce l'id      |
| `renameVariable` | se il nome è valido; i collegamenti con il vecchio nome seguono, in tutte le pagine |
| `setVariableValue` | valore base (`presetId` `null`) o in un preset; nel preset vuoto = non definita |
| `removeVariable` | i collegamenti restano (diventano `missing`)                |
| `addPreset`   | preset `preset-N` vuoto; ne restituisce l'id                   |
| `renamePreset`, `removePreset` | eliminare toglie valori e assegnazioni, in tutte le pagine |
| `setPage`     | sfondo e griglia della pagina aperta                           |
| `setCurrentPage` | apre una pagina; la selezione si svuota                     |
| `addPage`, `renamePage`, `removePage` | pagina vuota in fondo, aperta; nome non vuoto; l'ultima pagina resta, eliminando quella aperta si apre la vicina |
| `load`        | progetto da file, con la sua cronologia se c'è; apre la prima pagina, selezione vuota |
| `setFilePath` | dopo un salvataggio                                            |

### Cronologia (`src/store.ts`, `src/history.ts`)

Ogni modifica del progetto mette in cronologia lo stato di prima (progetto,
selezione, ora: `HistoryStep`), fino a 200 passi; una modifica nuova scarta i
passi annullati. Aprire una pagina, selezionare o evidenziare non sono passi.

- Un gesto (`beginGesture` … `endGesture`, dal pointerdown al pointerup del
  canvas) è un passo solo; un gesto che non cambia il progetto non lo è.
- Fuori dai gesti, modifiche a meno di 500 ms l'una dall'altra sono un passo solo
  (scrivere in un campo).
- `undo`, `redo` (dicono se c'era un passo), `goTo(index)` per saltare a un passo;
  la pagina aperta resta se esiste ancora.
- `getHistory()`: `History = { steps, index }`, dal più vecchio, da salvare col
  progetto; `load` la riprende. `state.timeline = { times, index }` è quel che
  serve per disegnarla.

## Formato `.csuite` (`src/file.ts`)

| Byte | Contenuto                                    |
| ---- | -------------------------------------------- |
| 0–3  | magic `CSUI` (`43 53 55 49`)                 |
| 4–5  | `FORMAT_VERSION`, uint16 big-endian (oggi 4) |
| 6–   | `Project` in MessagePack, più `history` facoltativa |

Versioni: 1 nodi piatti; 2 gruppi, `visible`, `locked`, `grow`, `alignSelf`; 3
`presets`, `variables`, `presets` e `bindings` dei nodi; 4 aspetto e layout in
`style` come proprietà CSS (i campi propri dei formati 1–3 si convertono in
lettura, con `align-items: flex-start` esplicito dove l'allineamento era
`start`), pagine, valore base delle variabili, cronologia.

`encodeProject(project, history?)`. `decodeFile(bytes)` → `{ project, history }`;
`decodeProject` solo il progetto. In lettura: i file con `nodes` e `page` alla
radice diventano una pagina sola (id `pagina-1`); i campi mancanti dei nodi si
completano con `NODE_DEFAULTS`, quelli delle pagine con `PAGE_DEFAULTS`, `value`
delle variabili è vuoto se manca; nomi di variabili, preset e collegamenti
prendono la forma CSS. Una cronologia illeggibile diventa `null`: il progetto si
apre lo stesso. Lancia `InvalidProjectFileError` se manca il magic, se la versione
supera `FORMAT_VERSION` o se non ci sono pagine (o `nodes`) leggibili.
