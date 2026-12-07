# App desktop (`_apps/desktop`)

Ultimo consolidamento: 2026-12-07

Tauri 2 con frontend Vite + React 19 + TypeScript; UI con Mantine 9. L'app è
colla: il canvas sta in `@csuite/canvas` ([canvas.md](canvas.md)), il modello in
`@csuite/document` ([documento.md](documento.md)). La UI segue la skill
`mantine-ui` del progetto (`.claude/skills/`), con un'eccezione voluta: i comandi
della finestra sono icone senza bordo.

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
`core:window:allow-minimize`, `allow-toggle-maximize`, `allow-is-maximized`,
`allow-close`, `allow-start-dragging`.

## Frontend

| File                         | Ruolo                                                          |
| ---------------------------- | -------------------------------------------------------------- |
| `src/main.tsx`               | `MantineProvider` (tema con `fontFamily` = `FONT_FAMILY` di `@csuite/canvas`, color scheme auto), `Notifications` |
| `src/App.tsx`                | crea il `ProjectStore` (con `isColor` = `isCssColor`), possiede lo strumento attivo e i pannelli agganciati (`usePanels`), scorciatoie, layout |
| `src/titlebar/TitleBar.tsx`  | barra del titolo: `Menubar`, nome del file, comandi della finestra |
| `src/panels/LayersPanel.tsx` | pannello Livelli (`Tree` di Mantine)                           |
| `src/panels/Inspector/`      | `Inspector` (tab della colonna destra), `PanelWindow` (pannello sganciato), `panels.ts` (`PANELS`, `usePanels`) |
| `src/panels/PropertiesPanel.tsx` | pannello Proprietà, con `ColorField`                       |
| `src/panels/VariablesPanel/` | pannello Variabili                                             |
| `src/panels/Bindable/`       | `Bindable`: campo collegabile a una variabile                  |
| `src/canvas/Canvas.tsx`      | crea l'`Editor` sull'elemento host, gli passa lo strumento      |
| `src/canvas/PressedKeys.tsx` | combinazione di tasti premuta con `Kbd`, in basso a sinistra; ignora i campi di testo |
| `src/toolbar/`               | `Toolbar` (card flottante) e `TOOLS`                            |
| `src/project/files.ts`       | `openProject`, `saveProject` con i plugin `dialog` e `fs`; errori come notifiche |
| `src/project/useProject.ts`  | `useProjectState(store)` con `useSyncExternalStore`             |

Layout di `AppShell`:

| Zona    | Contenuto                                   |
| ------- | ------------------------------------------- |
| header  | 44px, `TitleBar`                            |
| navbar  | 240px, `LayersPanel`                        |
| main    | `Box` relativo con canvas, toolbar e tasti premuti (il `Box` evita il padding delle colonne di `Main`) |
| aside   | 300px, `Inspector`; sparisce (`collapsed`) se tutti i pannelli sono sganciati |

### Barra del titolo

`Menubar` con il menu File: Apri…, Salva, Salva con nome… (scorciatoie mostrate
con `Kbd`). Al centro il nome del file ("Senza titolo" se mai salvato): zona di
trascinamento della finestra (`data-tauri-drag-region`, doppio click
massimizza). A destra riduci, ingrandisci/ripristina (icona secondo
`isMaximized`, aggiornata a ogni resize) e chiudi: `ActionIcon` trasparenti con
sfondo al passaggio. Fuori da Tauri i comandi della finestra non compaiono.

### Pannello Livelli

`Tree` con `useTree`, lista rovesciata rispetto all'ordine di disegno. Riga
custom (`renderNode`): freccia per aprire i gruppi, icona del tipo (gruppo
libero o flex), nome, lucchetto e occhio (visibili al passaggio o se attivi).
Click seleziona, Shift+click aggiunge/toglie, passaggio evidenzia sul canvas
(`store.hover`), doppio click sul nome rinomina. I gruppi che contengono la
selezione si aprono da soli. Drag & drop del `Tree` (`onDragDrop`): prima/dopo
un livello, o dentro un gruppo (in cima); un livello alla volta. La riga
selezionata ha il colore pieno primario.

### Colonna destra

`PANELS` (Proprietà, Variabili) in `Tabs variant="outline"`, nell'ordine di
`PANELS` qualunque sia la storia di sganci. La colonna scorre tutta in una
`ScrollArea`, la lista dei tab è `sticky`. L'icona nel tab (uno `span` con
`role="button"`, il tab è già un bottone) sgancia il pannello in un
`FloatingWindow`: barra di trascinamento con nome e icona per riagganciare,
ridimensionabile dall'angolo, finestre sfalsate per indice; posizione e misura non
si ricordano. Riagganciare apre il tab del pannello.

### Pannello Proprietà

Con un solo nodo selezionato. Per ogni nodo: Preset (`MultiSelect`, ordine =
cascata; senza preset nel documento, un invito a crearne). Per un testo: Colore.
Per un gruppo: Layout (Libero/Flex), Larghezza e Altezza (Adatta/Fissa); in Flex
direzione, A capo, gap, gap righe (con wrap), padding sui 4 lati (2 colonne),
distribuzione, allineamento; Aspetto con riempimento, bordo, spessore, raggio. Per
un figlio di un gruppo flex: Riempi (`grow`) e Allineamento (`alignSelf`).

`ColorField`: `ColorInput` con il testo in bozza mentre si scrive; al modello
passano solo `#rrggbb` o vuoto (il colore del testo non si svuota).

Tutti i campi numerici e colore sono `Bindable`. Non collegato: l'input con
l'icona `IconVariable` nella `rightSection`; l'icona apre un `Popover` ancorato al
campo con un `Autocomplete` dei nomi delle variabili, che accetta qualunque testo
(Invio collega, Esc chiude). Collegato: `PillsInput` con una `Pill` del nome —
nera se `ok`, arancione se `unassigned` o `invalid`, rossa se `missing`; il
`title` dice valore o motivo; la × scollega, il clic riapre il popover.

### Pannello Variabili

In alto il preset di cui si vedono e scrivono i valori (`Select`) e il menu ⋯:
nuovo, rinomina (in linea), elimina preset. Senza preset i valori sono
disattivati e una riga spiega dove crearli. "Nuova variabile" crea e apre la
rinomina. Righe raggruppate dai nomi con slash, gruppi richiudibili; nome
(ultimo segmento, doppio clic rinomina col nome intero, errori sotto il campo,
Esc annulla), valore (campione colore se `isCssColor`; vuoto = "Non definito"),
elimina al passaggio.

### Scorciatoie

| Tasti                   | Effetto                         | Nei campi di testo |
| ----------------------- | ------------------------------- | ------------------ |
| Canc, Backspace         | elimina la selezione            | no                 |
| Esc                     | torna alla selezione; se già lì, deseleziona | no    |
| Ctrl+S / Ctrl+Shift+S   | salva / salva con nome (`.csuite`) | sì              |
| Ctrl+O                  | apri                            | sì                 |
| Ctrl+G / Ctrl+Shift+G   | raggruppa / separa              | sì                 |

### Toolbar

`Paper` con bordo e ombra, in basso al centro sopra il canvas. Un `ActionIcon`
per strumento con `Tooltip`, `aria-label` e `aria-pressed`; un
`FloatingIndicator` col colore pieno primario segue lo strumento attivo.
Strumenti: `select`, `hand`, `rectangle`, `ellipse`, `line`, `text`. Nessuna
scorciatoia da tastiera per gli strumenti.
