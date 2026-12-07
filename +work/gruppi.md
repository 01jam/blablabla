---
Tipo: feature
Stato: in corso
Aperta il: 2026-12-07
Primo commit:
Docs impattati: +docs/documento.md, +docs/canvas.md, +docs/app-desktop.md
Regole rilevanti: —
---

# Gruppi e livelli

## Obiettivo

Con Ctrl+G si raggruppa la selezione; un gruppo è libero (figli in posizione
assoluta nel gruppo) o flex (figli disposti con le regole flexbox), lo si sceglie
nel pannello Proprietà insieme a dimensione, regole flex e aspetto; il pannello
Livelli mostra l'albero, seleziona, rinomina, riordina con drag & drop, nasconde e
blocca.

## Stato attuale

F0–F5 scritte, non committate. Da provare nell'app dall'utente.

- `@csuite/document`: `GroupNode` e campi `visible`, `locked`, `grow`,
  `alignSelf` su ogni nodo (`model.ts`); utilità sull'albero e trasformazioni
  (`tree.ts`: `resolve`, `compose`, `relativeTo`, `frameOf`…); motore di layout
  (`layout.ts`) ricalcolato dallo store a ogni modifica; store con `group`,
  `ungroup`, `move`, `update`, `hover` (`store.ts`); formato v2 con migrazione dei
  file v1 (`file.ts`).
- `@csuite/canvas`: scena annidata (`GroupDisplay` con sfondo e contenuto),
  gesti calcolati sulle coordinate del mondo e riportati nel gruppo (`commit`),
  selezione per livelli, riordino trascinando dentro un gruppo flex, resize di un
  gruppo che fissa l'asse toccato, nodi nascosti e bloccati esclusi dal canvas.
- App: `panels/LayersPanel.tsx` (`Tree` di Mantine), `panels/PropertiesPanel.tsx`,
  `project/useProject.ts`; scorciatoie Ctrl+G e Ctrl+Shift+G.

Verificato: test del layout e dello store in `.claudecorner/layout-test.ts`
(gruppo libero, flex con gap/padding/justify/align/grow/stretch/wrap/colonna,
move dentro/fuori fermo nel mondo, ungroup, gruppo in se stesso rifiutato, file
v2 e migrazione v1). Nel browser con eventi sintetici: Ctrl+G, passaggio a flex,
gap e padding e allineamento dal pannello, drag & drop di un livello dentro il
gruppo, click che seleziona il gruppo, doppio click che scende al figlio,
trascinamento di un figlio che lo riordina. `check-types` e `build:web` ok.
**Non verificati**: wrap e grow dal pannello, nascondi/blocca e rinomina dal
pannello, Ctrl+click, rotazione di un gruppo con figli, testi dentro i gruppi.

## Decisioni

- **Un solo tipo di gruppo** (scelta dell'utente): niente distinzione gruppo /
  auto-layout come in Figma. `layout.mode` è `free` o `flex`; i parametri flex
  restano salvati anche in modalità libera.
- **Dimensione per asse**: `hug` (adatta al contenuto) o `fixed`. Ridimensionare
  un gruppo dal canvas rende fisso l'asse toccato.
- **Flex completo**: direzione, gap, padding, justify, align, wrap con gap fra le
  righe, e sui figli `grow` e `alignSelf`.
- **Il gruppo ha un aspetto**: fill, stroke, raggio. Un gruppo con fill bianco è
  il "frame" per testi e linee neri: niente tipo di nodo in più.
- **Livelli**: albero e selezione, rinomina, drag & drop, nascondi e blocca.
  Con il `Tree` di Mantine (suggerito dall'utente): righe con `renderNode`,
  espansione con `useTree`, drag & drop già pronto (`onDragDrop`, `allowDrop`).
  La lista è rovesciata rispetto all'ordine di disegno; "dentro" un gruppo mette
  il livello in cima. Si trascina un livello alla volta.
- **Un gruppo non è mai vuoto** (scelta dell'utente): quando perde l'ultimo
  figlio (eliminato, spostato fuori, nascosto no) sparisce, anche a catena se era
  l'unico figlio del suo genitore. Lo fa lo store a ogni modifica
  (`pruneEmptyGroups`), prima del layout.
- **Coordinate dei figli relative al gruppo**. Il canvas calcola i nodi nel mondo
  (`resolve`) e riporta ogni modifica nel sistema del gruppo; così le funzioni di
  geometria e trasformazione restano quelle dei nodi piatti.
- **Layout ricalcolato a ogni modifica dello store** e salvato nei nodi: il
  canvas legge posizioni già calcolate. Dentro un gruppo flex `grow` e `stretch`
  cambiano dimensione solo a rettangoli, ellissi e gruppi non ruotati; testo e
  linee tengono la loro. `align-content` è sempre `start`.
- **Selezione per livelli come Figma**: il click prende il gruppo di primo
  livello; dentro un gruppo già "aperto" (qualcosa vi è selezionato) prende i
  figli; doppio click scende di un livello; Ctrl+click prende il nodo più
  profondo. Il rettangolo di selezione prende solo nodi di primo livello.
- **Dentro un gruppo flex trascinare riordina** invece di spostare, confrontando
  il puntatore con il centro dei fratelli lungo la direzione (con wrap
  l'ordinamento ignora le righe).
- **Ctrl+Shift+G separa**: non richiesto esplicitamente, aggiunto perché senza
  undo non ci sarebbe altro modo di disfare un gruppo.
- **Colori del pannello**: si salvano solo `#rrggbb` o vuoto; Pixi rifiuta i
  valori a metà che il campo emette mentre si scrive.

- **Barra del titolo propria** (richiesta durante la feature): finestra senza
  decorazioni di sistema (`decorations: false`), `AppShell.Header` con `Menubar`
  di Mantine (menu File: Apri, Salva, Salva con nome), nome del file al centro
  come zona di trascinamento (`data-tauri-drag-region`, doppio click massimizza),
  comandi riduci/ingrandisci/chiudi come sole icone senza bordo (scelta
  dell'utente) con i permessi `core:window:*` corrispondenti. Fuori da Tauri i
  comandi della finestra non compaiono.
- **Skill `mantine-ui` del progetto**: le scorciatoie con modificatore valgono
  anche nei campi; selezione nei livelli e strumento attivo col colore pieno
  invece della tinta `light`; niente `c="dimmed"`.
- **Build macOS**: un dmg non si costruisce da Linux (Tauri non supporta la
  cross-compilazione verso macOS). Workflow `.github/workflows/build-macos.yml`
  (manuale, `macos-latest`, dmg universale) e firma ad-hoc (`signingIdentity:
  "-"`): niente firma Apple né notarizzazione.

## Fasi aperte

- [x] F0 — modello ad albero (gruppi, visibile, bloccato, props flex dei figli), formato v2 con migrazione da v1.
- [x] F1 — motore di layout (gruppo libero con hug, flex con wrap/grow/align) nel package document.
- [x] F2 — operazioni dello store: raggruppa, separa, sposta/riordina mantenendo la posizione nel mondo.
- [x] F3 — canvas: scena annidata, coordinate del mondo, selezione per livelli (click, doppio click, Ctrl+click), riordino trascinando dentro un gruppo flex.
- [x] F4 — pannello Livelli.
- [x] F5 — pannello Proprietà del gruppo e dei figli di un gruppo flex.
- [x] F6 — barra del titolo con Menubar e comandi della finestra.
- [ ] F7 — dmg macOS da provare: serve un remote GitHub o un Mac.
