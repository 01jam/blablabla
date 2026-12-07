# Documento (`_packages/document`)

Ultimo consolidamento: 2026-12-07

Modello del progetto, store e formato file. Nessuna dipendenza da Pixi né da
Tauri; unica dipendenza `@msgpack/msgpack`.

## Modello (`src/model.ts`)

`Project = { nodes: SceneNode[] }`, lista piatta in ordine di disegno (primo
sotto, ultimo sopra).

Campi comuni: `id` (UUID), `name`, `x`, `y`, `width`, `height`, `rotation`
(radianti). Il nodo vive nel box locale `[0, width] × [0, height]`, con l'origine
in `(x, y)` e ruotato attorno all'origine.

| `type`                   | Campi propri                              | Note                                       |
| ------------------------ | ----------------------------------------- | ------------------------------------------ |
| `rectangle`, `ellipse`   | `fill`, `stroke` (`#rrggbb` o `null`), `strokeWidth` | ellisse inscritta nel box       |
| `line`                   | `stroke`, `strokeWidth`                   | segmento `(0,0)→(width,0)`, `height` sempre 0 |
| `text`                   | `text`, `fontSize`, `fill`                | `width`/`height` = misura del testo renderizzato |

`nextName(project, type)` dà "Rettangolo N", "Ellisse N", "Linea N", "Testo N".

## Store (`src/store.ts`)

`ProjectStore`: stato immutabile `{ project, selection: string[], filePath }`,
`getState`/`subscribe` compatibili con `useSyncExternalStore`.

| Metodo        | Effetto                                       |
| ------------- | --------------------------------------------- |
| `add`         | aggiunge in cima e seleziona                  |
| `replace`     | sostituisce i nodi con lo stesso id           |
| `remove`      | elimina e toglie dalla selezione              |
| `select`      | imposta la selezione                          |
| `load`        | nuovo progetto da file, selezione vuota       |
| `setFilePath` | dopo un salvataggio                           |

Niente undo/redo.

## Formato `.csuite` (`src/file.ts`)

| Byte | Contenuto                                  |
| ---- | ------------------------------------------ |
| 0–3  | magic `CSUI` (`43 53 55 49`)               |
| 4–5  | `FORMAT_VERSION`, uint16 big-endian (oggi 1) |
| 6–   | `Project` in MessagePack                   |

`decodeProject` lancia `InvalidProjectFileError` se manca il magic, se la
versione supera `FORMAT_VERSION` o se `nodes` non è un array. Nessuna validazione
dei singoli nodi.
