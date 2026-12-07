---
Tipo: feature
Stato: in corso
Aperta il: 2026-12-07
Primo commit:
Docs impattati: +docs/documento.md, +docs/app-desktop.md, +docs/canvas.md
Regole rilevanti: —
---

# Pannello variabili

## Obiettivo

Nella colonna destra un tab "Variabili" accanto a "Proprietà" permette di creare,
rinominare, eliminare e valorizzare variabili di testo per ogni preset del documento,
organizzate in gruppi dai nomi con slash, e le variabili e i preset si salvano nel
file. Ogni pannello della colonna destra si sgancia in una finestra mobile.

## Stato attuale

Branch `variabili` aperto da `main`. F0–F3 fatte, non ancora committate: in attesa
della prova dell'utente nell'app Tauri. Provato nel browser (Vite): creazione,
rinomina con errori ed Esc, gruppi, campione colore, nuovo/rinomina/cambio preset,
sgancia/riaggancia dei pannelli.
La colonna destra scorre tutta con i tab fermi in cima (il checker Mantine vieta
`display` sulla radice di `Tabs`, quindi niente pannelli a scorrimento proprio).

## Decisioni

- **Le variabili non hanno tipo: il valore è sempre testo.** Il significato lo dà
  il campo che la userà (un colore, un numero, un contenuto), e la validazione si
  fa lì, al collegamento. Scartata la classificazione alla Figma (colore, numero,
  stringa, booleano): obbliga a decidere l'uso prima di crearla e non permette di
  usare la stessa variabile in campi diversi. Il pannello riconosce comunque un
  valore colore e ne mostra il campione, senza che diventi un tipo.
- **Colore = qualunque colore CSS**: esadecimali, nomi, `rgb()`, `rgba()`, `hsl()`,
  `oklch()`, `color-mix()`… Lo decide `CSS.supports("color", …)` del webview,
  escluse le parole che non dicono un colore (`inherit`, `currentcolor`, …).
  Scartata una regex scritta a mano: resterebbe sempre indietro rispetto al CSS.
  Al collegamento andrà convertito nel formato che il canvas accetta (oggi i nodi
  tengono `#rrggbb`).
- **Preset, non modalità né temi.** Un preset è un insieme di valori per le
  variabili (`presets` nel modello). Potrà contenere anche comportamenti
  tipografici, e a un elemento se ne potranno assegnare più d'uno: per questo un
  preset **non deve definire tutte le variabili**, definisce solo ciò che cambia.
  Una variabile senza valore in un preset non è definita lì (nel pannello: campo
  vuoto, "Non definito"); un preset nuovo parte vuoto. **Non esiste un preset
  predefinito**: un documento può non averne, e un preset agisce solo dove è
  assegnato. Scartati "modalità" (alla Figma: uno solo attivo per
  elemento) e "tema" (fa pensare a un tutto coerente, non a strati combinabili).
- **Nessun valore di partenza**: una variabile che nessun preset della cascata
  definisce non ha valore (pill arancione). Superata la prima idea di un preset
  "Predefinito" sempre valido sotto tutti: rinominato, non si capiva più perché
  fosse speciale; e "tornare ai valori di base" si fa assegnando un preset.
- **Assegnazione agli elementi**: ogni elemento (forma, linea, testo, gruppo) ha
  `presets`, una lista ordinata di id, scelta con un `MultiSelect` nel pannello
  Proprietà. **Cascata come nel CSS**: valgono i preset dei gruppi che contengono
  l'elemento dal più esterno, poi i suoi; a parità di variabile vince
  l'ultimo (`presetCascade`, `resolveVariable`). Separare un gruppo passa i suoi
  preset ai figli, sotto i loro, così la cascata non cambia; eliminare un preset lo
  toglie da tutti gli elementi. Spostare un elemento fuori da un gruppo gli fa
  perdere i preset ereditati, come nel CSS.
- **Collegamento delle variabili ai campi**, alla Figma ma per nome: l'icona
  dentro l'input apre, sotto l'icona, un campo dove si scrive il nome (con i
  suggerimenti delle variabili esistenti, ma vale qualunque testo). Collegato, il
  campo mostra la variabile come pill: **nera** se la variabile dà un valore
  usabile, **arancione** se esiste ma nessun preset della cascata le dà un valore
  (o il valore non va bene per il campo: `invalid`, stesso colore, il tooltip dice
  quale dei due), **rossa** se non esiste. La × della pill scollega.
- **Il collegamento è per nome**, non per id: si può collegare una variabile che
  non esiste ancora. Rinominare una variabile aggiorna i collegamenti; eliminarla
  li lascia, rossi.
- **Il valore collegato si scrive nel campo** (`applyBindings` nello store, prima
  del layout), e ogni cambio di variabili o preset ricalcola. Un collegamento che
  non si risolve lascia il campo com'è; scollegando, il campo tiene l'ultimo valore.
  Scartato un valore "di rendering" separato da quello salvato: canvas e layout
  avrebbero dovuto leggere due valori.
- **Conversione per campo**: numeri come `16` o `16px`; colori qualunque colore
  CSS. I colori nei nodi diventano testo CSS qualunque: il canvas li converte
  disegnando un pixel (`toPixiPaint`), così vale tutto ciò che il CSS accetta. Il
  documento non sa riconoscere un colore: glielo dice l'app (`isColor`).
- **Campi collegabili**: quelli che il pannello Proprietà mostra (riempimento,
  bordo, spessore, raggio, gap, gap righe, padding, riempi; colore del testo). Il padding passa da 4 a
  2 colonne per far stare icona e pill.
- **Gruppi dai nomi con slash** (`colori/primario`): i gruppi non esistono nel
  modello, si ricavano dai nomi. Il nome si normalizza (spazi attorno agli slash e
  segmenti vuoti tolti) ed è unico; un nome non può coincidere con un gruppo di un
  altro (`colori` e `colori/primario` insieme no). Scartate le collezioni separate:
  un livello in più senza un uso che lo chieda.
- **Solo il pannello**: il collegamento delle variabili alle proprietà dei nodi è
  una feature successiva.
- **Tab `outline` di Mantine** nella colonna destra: Proprietà | Variabili. La
  colonna passa da 280 a 300 px per far stare nome, valore ed elimina.
- **Un preset alla volta nel pannello**: si sceglie con una Select e si vedono i
  valori di quello. Scartata la tabella variabili × preset: in 300 px non ci sta con
  più di un preset.
- **Elimina preset senza conferma**, come il resto dell'app finché non c'è annulla.
- **Pannelli sganciabili**: un'icona accanto al nome del tab sgancia il pannello in
  un `FloatingWindow` di Mantine (trascinabile dalla barra del titolo,
  ridimensionabile dall'angolo); l'icona nella barra lo riaggancia e ne apre il tab.
  L'ordine dei tab è sempre quello di `PANELS`, comunque si sgancino e riaggancino.
  Senza pannelli agganciati la colonna destra sparisce (`aside.collapsed`). Posizione
  e dimensione delle finestre non si ricordano fra uno sgancio e l'altro.

## Fasi aperte

- [x] F0 — Tab Proprietà | Variabili nella colonna destra (`Tabs variant="outline"`).
- [x] F1 — Modello: `Project.themes` e `Project.variables`, operazioni nello store,
  regole sui nomi; formato file v3 con migrazione dei file v2.
- [x] F2 — Pannello: tema mostrato, nuovo/rinomina/elimina tema; lista per gruppi
  richiudibili, nuova variabile, rinomina, valore, elimina.
- [x] F3 — Verifica nell'app e test del modello in `.claudecorner/`.
- [x] F4 — Tema → preset; preset parziali (valore vuoto = non definito).
- [x] F5 — Pannelli della colonna destra sganciabili in `FloatingWindow`.
- [x] F6 — Preset assegnabili a ogni elemento, con cascata ed ereditarietà.
- [x] F7 — Collegamento dei campi del pannello Proprietà alle variabili, con pill
  nera/arancione/rossa, e colori CSS sul canvas.
- [x] F8 — Colore del testo nel pannello Proprietà, collegabile. I campi colore
  si possono scrivere a mano (`ColorField`: prima tornavano indietro a ogni tasto).
- [x] F9 — Dopo aver disegnato si resta sullo strumento (anche il testo); Esc torna
  alla selezione, un secondo Esc deseleziona. Tolto `EditorOptions.onToolChange`,
  non serviva più.
- [x] F10 — Maniglie anche per la selezione multipla: il box della selezione si
  ridimensiona (Shift = proporzioni) e ruota, trasformando tutti i nodi non
  bloccati (`selection.ts`). Forme e gruppi non ruotati scalano il box, le linee i
  loro estremi, i testi il font; i nodi ruotati si spostano col box ma tengono le
  misure (scalarli su due assi li deformerebbe). Il box resta allineato agli assi:
  dopo una rotazione si ricalcola attorno ai nodi.
