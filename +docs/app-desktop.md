# App desktop (`_apps/desktop`)

Ultimo consolidamento: 2026-12-07

Tauri 2 con frontend Vite + React 19 + TypeScript; UI con Mantine 9 e icone
`@tabler/icons-react`. L'app è colla: il canvas sta in `@csuite/canvas`
([canvas.md](canvas.md)), il modello in `@csuite/document`
([documento.md](documento.md)). La UI segue la skill `mantine-ui` del progetto
(`.claude/skills/`), con due eccezioni volute: i comandi della finestra sono icone
senza bordo, e Ctrl+C/V/Z restano del testo dentro i campi.

## Identità

| Campo        | Valore                         | Dove                        |
| ------------ | ------------------------------ | --------------------------- |
| productName  | `csuite`                       | `src-tauri/tauri.conf.json` |
| identifier   | `studio.hund.csuite`           | `src-tauri/tauri.conf.json` |
| finestra     | `main`, 1280×800, `decorations: false` | `src-tauri/tauri.conf.json` |
| firma macOS  | ad-hoc (`signingIdentity: "-"`) | `src-tauri/tauri.conf.json` |
| crate Rust   | `desktop` / lib `desktop_lib`  | `src-tauri/Cargo.toml`      |

## Script

| Script        | Effetto                                                            |
| ------------- | ------------------------------------------------------------------ |
| `dev`         | `tauri dev`; lancia `dev:web` come `beforeDevCommand`              |
| `build`       | `tauri build`; lancia `build:web` come `beforeBuildCommand`        |
| `dev:web`     | solo Vite (porta 1420): il frontend nel browser, senza plugin Tauri né comandi della finestra |
| `build:web`   | `tsc && vite build` in `dist/`                                     |
| `check-types` | `tsc --noEmit`                                                     |

Su Linux `build` produce deb, rpm, AppImage e pacchetto pacman in
`src-tauri/target/release/bundle/`. Il dmg macOS si fa solo su macOS — vedi
[architettura.md](architettura.md#build-macos).

## Lato Rust

`src-tauri/src/lib.rs` registra i plugin `opener`, `dialog`, `fs`; nessun comando
proprio. Capability `default`: `core:default`, `opener:default`,
`dialog:allow-open`, `dialog:allow-save`, `fs:allow-read-file`,
`fs:allow-write-file` (i path scelti nei dialog entrano nello scope di `fs`),
`fs:allow-appdata-read-recursive`, `fs:allow-appdata-write-recursive` (la
sessione), `core:window:allow-minimize`, `allow-toggle-maximize`,
`allow-is-maximized`, `allow-close`, `allow-start-dragging`.

## Frontend

| File                         | Ruolo                                                          |
| ---------------------------- | -------------------------------------------------------------- |
| `src/main.tsx`               | `MantineProvider` (tema con `fontFamily` = `FONT_FAMILY` di `@csuite/canvas`, color scheme auto), `Notifications`; spegne il menu del clic destro del webview ovunque |
| `src/App.tsx`                | crea il `ProjectStore` (`isColor` = `isCssColor`, `measureText` = `textSize`), ripristina e mantiene la sessione, possiede lo strumento attivo, i pannelli (`usePanels`), la timeline aperta e gli appunti; scorciatoie, layout |
| `src/titlebar/TitleBar.tsx`  | barra del titolo: `Menubar`, nome del file, comandi della finestra |
| `src/panels/PagesPanel.tsx`  | sezione Pagine                                                  |
| `src/panels/LayersPanel.tsx` | pannello Livelli (`Tree` di Mantine) della pagina aperta        |
| `src/panels/Inspector/`      | `Inspector` (tab della colonna destra), `PanelWindow` (pannello sganciato), `panels.ts` (`PANELS`, `usePanels`) |
| `src/panels/PropertiesPanel/` | pannello Proprietà: `PropertiesPanel`, `PageProperties`, `editors.tsx` (un editor per tipo di proprietà CSS), `FieldGrid`, `alignIcons` |
| `src/panels/VariablesPanel/` | pannello Variabili                                             |
| `src/panels/Bindable/`       | `BindTrigger` (collega a una variabile), `BindingPill` (la variabile collegata) |
| `src/canvas/Canvas.tsx`      | crea l'`Editor` sull'elemento host, gli passa lo strumento      |
| `src/canvas/PressedKeys.tsx` | combinazione di tasti premuta con `Kbd`, in basso a sinistra; ignora i campi di testo |
| `src/toolbar/`               | `Toolbar` (card flottante) e `TOOLS`                            |
| `src/timeline/`              | `Timeline`: linguetta e barra della cronologia                  |
| `src/project/files.ts`       | `openProject`, `saveProject` con i plugin `dialog` e `fs` (la cronologia va nel file); errori come notifiche |
| `src/project/session.ts`     | `restoreSession`, `keepSession`                                 |
| `src/project/useProject.ts`  | `useProjectState(store)` con `useSyncExternalStore`             |

Layout di `AppShell`:

| Zona    | Contenuto                                   |
| ------- | ------------------------------------------- |
| header  | 44px, `TitleBar`                            |
| navbar  | 240px: `PagesPanel` in cima, `Divider`, `LayersPanel` nel resto (sezione `grow` che scorre) |
| main    | `Box` relativo con canvas, toolbar, timeline e tasti premuti (il `Box` evita il padding delle colonne di `Main` e ritaglia ciò che esce, così la timeline chiusa non fa scorrere la pagina) |
| aside   | 300px, `Inspector`; sparisce (`collapsed`) se tutti i pannelli sono sganciati |

### Sessione

`session.ts`: il progetto aperto, con la cronologia, si copia in
`$APPDATA/session.csuite` (Linux `~/.local/share/studio.hund.csuite/`), più
`session.json` col path del file del progetto; si riscrive 500 ms dopo l'ultima
modifica del progetto o del path, scrivendo un file `.tmp` e rinominandolo. Una
scrittura alla volta; un errore dà una notifica sola finché non torna a
funzionare. All'avvio `restoreSession` riapre la sessione (Salva scrive poi sul
file del progetto) e solo dopo `keepSession` comincia a riscriverla.

### Barra del titolo

`Menubar` con il menu File: Apri…, Salva, Salva con nome… (scorciatoie mostrate
con `Kbd`). Al centro il nome del file ("Senza titolo" se mai salvato): zona di
trascinamento della finestra (`data-tauri-drag-region`, doppio click
massimizza). A destra riduci, ingrandisci/ripristina (icona secondo
`isMaximized`, aggiornata a ogni resize) e chiudi: `ActionIcon` trasparenti con
sfondo al passaggio. Fuori da Tauri i comandi della finestra non compaiono.

### Pagine

Intestazione "Pagine" con + (crea la pagina, la apre e ne avvia la rinomina);
righe alte 28px come i livelli, in una `ScrollArea` alta al massimo 160px: icona,
nome, cestino al passaggio (non sull'ultima pagina; elimina anche gli elementi).
Clic apre la pagina, doppio clic rinomina (Invio conferma, Esc annulla). La pagina
aperta ha il colore pieno primario.

### Pannello Livelli

`Tree` con `useTree`, lista rovesciata rispetto all'ordine di disegno. Riga
custom (`renderNode`): freccia per aprire i gruppi, icona del tipo (gruppo
libero o flex), nome, lucchetto e occhio (visibili al passaggio o se attivi).
Click seleziona, Shift+click aggiunge/toglie, passaggio evidenzia sul canvas
(`store.hover`), doppio click sul nome rinomina. I gruppi che contengono la
selezione si aprono da soli. Drag & drop del `Tree` (`onDragDrop`): prima/dopo
un livello, o dentro un gruppo (in cima); un livello alla volta. La riga
selezionata ha il colore pieno primario.

### Colonna destra e pannelli sganciati

`PANELS` (Proprietà, Variabili) in `Tabs variant="outline"` (etichette `xs`),
nell'ordine di `PANELS` qualunque sia la storia di sganci. I tab stanno fermi in
cima (le variabili di `Tabs` lo rendono una colonna flex) e ogni pannello scorre
nella sua `ScrollArea`. L'icona nel tab (uno `span` con `role="button"`, il tab è
già un bottone) sgancia il pannello in un `FloatingWindow`: testa di 36px con nome
e icona per riagganciare, piede di 18px con la maniglia di ridimensionamento,
finestre sfalsate per indice; posizione e misura non si ricordano. Un clic dentro
una finestra la porta davanti (`usePanels().raise`, ordine in `floating`);
`zIndex` sopra la shell e sotto menu e tooltip. Riagganciare apre il tab del
pannello.

### Pannello Proprietà

**Senza selezione** (`PageProperties`): nome della pagina; card Sfondo
(`CssColorInput`; senza colore mostra quello del tema e un'icona riporta al tema)
e card Griglia a puntini (`Switch`, poi il colore dei puntini). Con più nodi
selezionati: "Più livelli selezionati.".

**Con un solo nodo**: nome; per un gruppo il **Tipo** in alto (`SegmentedControl`
Normale/Layout: Layout aggiunge `display: flex`, Normale toglie la card
`display`); Preset (`MultiSelect`, ordine = cascata); la sezione **Stile**:

- in cima, `sticky`, "Aggiungi proprietà": `Select` con ricerca raggruppata per
  famiglia, con le sole proprietà che valgono sul nodo e non ancora aggiunte;
  Invio aggiunge la prima che corrisponde (si aggiunge in `onOptionSubmit`), col
  valore `initial`;
- card bloccate, senza cestino: `x / y` (disattivata dentro un gruppo flex),
  `width / height` (nei gruppi testo `auto` o px, `auto` toglie la proprietà e a
  destra si legge la misura presa, frecce ±1/±10, ognuna collegabile; altrove
  numeri sul nodo, disattivati sui testi e l'altezza delle linee), `rotate`
  (gradi);
- la card `display` se il gruppo ne ha una: `display` e, solo con `flex`,
  `flex-direction`, `flex-wrap`, `gap`, `justify-content`, `align-items`, e
  `row-gap` solo con `wrap`; ognuno collegabile, col valore del CSS se manca; il
  cestino toglie tutta la card;
- una card per ogni altra proprietà, nell'ordine di `CSS_PROPERTIES`: nome,
  collegamento, cestino, e l'editor del suo tipo (`editors.tsx`: lunghezza come
  testo convalidato con frecce, numero, colore `CssColorInput` che accetta
  qualunque colore CSS, scelta come `SegmentedControl` fino a 3 opzioni o
  `Select`, lati, bordo, ombra).

Le scelte di `justify-content`, `align-items`, `align-self` mostrano a destra
l'icona Tabler dell'allineamento sull'asse su cui agiscono (`alignIcons`:
`justify-content` segue `flex-direction`, gli altri l'asse perpendicolare,
`align-self` quello del genitore). I campi a coppie stanno in `FieldGrid`
(`SimpleGrid` con `minColWidth`): affiancati finché ognuno ha almeno 120px (150px
per le misure dei gruppi), altrimenti uno sotto l'altro.

Collegamento (`Bindable`): `BindTrigger` apre un `Popover` con un campo del nome
(filtrato con `variableNameInput`) e sotto le variabili che lo contengono, in un
`Combobox` dentro il popover; clic su una variabile la collega, Invio collega il
testo scritto (o la variabile evidenziata con le frecce). Collegata, al posto
dell'editor una `Pill` del nome: nera se `ok`, arancione se `unassigned` o
`invalid`, rossa se `missing`; il `title` dice valore o motivo; la × scollega.

### Pannello Variabili

In alto la scelta dei valori che si vedono e si scrivono (`Select`: "Valori base"
in cima, poi i preset; si parte dai valori base) e il menu ⋯: nuovo, rinomina (in
linea, nome filtrato con `presetNameInput`), elimina preset (non sui valori
base). Poi i bottoni "Nuovo preset" (lo crea e lo sceglie) e "Nuova variabile"
(la crea e ne apre la rinomina), e una riga che dice dove valgono i valori scelti.
Righe raggruppate dai nomi con slash, gruppi richiudibili; nome (ultimo segmento,
doppio clic rinomina col nome intero filtrato con `variableNameInput`, errori
sotto il campo, Esc annulla), valore (campione colore se `isCssColor`; vuoto in un
preset mostra il valore base come suggerimento), elimina al passaggio.

### Timeline

Linguetta (56×24px, ombra della toolbar) in basso al centro del canvas: apre e
chiude una barra alta 56px sul fondo del canvas, e la toolbar sale di altrettanto
(variabili `--timeline-*` sul `Box` del canvas; transizioni spente con
`prefers-reduced-motion`). Nella barra l'ora del passo (cifre a larghezza fissa) e
una linea per passo della cronologia, distanziate dello spacing `xs` del tema e
più strette se non ci stanno: quella del passo di ora più alta e primaria, quelle
annullate più chiare, quella sotto il puntatore piena del colore `bright` e con
la sua ora a sinistra. Clic o trascinamento portano a un passo (`store.goTo`);
da tastiera è uno `slider` (frecce, Home, Fine).

### Scorciatoie

| Tasti                   | Effetto                         | Nei campi di testo |
| ----------------------- | ------------------------------- | ------------------ |
| Canc, Backspace         | elimina la selezione            | no                 |
| Esc                     | torna alla selezione; se già lì, deseleziona | no    |
| Ctrl+C / Ctrl+V         | copia / incolla gli elementi (appunti interni all'app; senza selezione Ctrl+C lascia gli appunti com'erano) | no |
| Ctrl+Z / Ctrl+Shift+Z   | annulla / ripeti                | no                 |
| Ctrl+S / Ctrl+Shift+S   | salva / salva con nome (`.csuite`) | sì              |
| Ctrl+O                  | apri                            | sì                 |
| Ctrl+G / Ctrl+Shift+G   | raggruppa / separa              | sì                 |

### Toolbar

`Paper` con bordo e ombra, in basso al centro sopra il canvas, sopra la linguetta
della timeline. Un `ActionIcon` per strumento (senza bordo: `FloatingIndicator`
sottrae il bordo del target dalla posizione) con `Tooltip`, `aria-label` e
`aria-pressed`; un `FloatingIndicator` col colore pieno primario segue lo
strumento attivo. Strumenti: `select`, `hand`, `rectangle`, `ellipse`, `line`,
`text`. Nessuna scorciatoia da tastiera per gli strumenti.
