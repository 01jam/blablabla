---
Tipo: feature
Stato: in corso
Aperta il: 2026-12-07
Primo commit:
Docs impattati: +docs/documento.md, +docs/canvas.md, +docs/app-desktop.md
Regole rilevanti: —
---

# Proprietà CSS

## Obiettivo

Ogni elemento ha posizione, dimensioni e rotazione fisse più uno stile fatto di
proprietà CSS, in relazione 1:1 col CSS, che si aggiungono dal pannello Proprietà
con "Aggiungi proprietà" (select con ricerca) e diventano card con i loro
parametri; il canvas disegna e dispone gli elementi secondo quelle proprietà.

## Stato attuale

F0–F4 fatte, non committate; F5 in corso: provato nel browser (aggiunta con
ricerca e Invio, background, border-radius, box-shadow, font-size con rimisura,
text-transform, gruppo con display flex, gap, padding) e test del modello in
`.claudecorner/` (css-test, bindings-test, variables-test, layout-test). Manca la
prova dell'utente nell'app, anche di F6 (pannello a card bloccate, non
provato nel browser: estensione non collegata).

## Decisioni

- **Stile CSS sul nodo**: `style` con le proprietà aggiunte, coi nomi CSS e i
  valori come testo CSS (`"16px"`, `"#ff0000"`, `"1px solid #000"`). Relazione 1:1
  col CSS: ciò che si vede nel pannello è CSS valido. I campi fissi di oggi
  (`fill`, `stroke`, `strokeWidth`, `cornerRadius`, `layout`, `grow`, `alignSelf`,
  `fontSize`) diventano proprietà CSS e spariscono dal modello. Scartati i nomi CSS
  sopra i campi attuali: si potrebbero offrire solo le proprietà già nel modello.
- **Sempre presenti**: posizione, dimensioni e rotazione (`x`, `y`, `width`,
  `height`, `rotation`), come card bloccate in testa allo stile, senza cestino:
  `x / y`, `width / height` (una card per le due misure), `rotate`. Il canvas ne
  ha bisogno per disegnare; tutto il resto si aggiunge. Scartata la card fissa
  sopra lo stile (scelta dell'utente: in alto solo controlli che accendono card).
- **Tipo del gruppo** in testa al pannello: Normale (nessuna proprietà) o Layout
  (aggiunge `display: flex`). Tornare a Normale toglie la card `display` con
  tutto ciò che contiene. È l'unico interruttore in alto (scelta dell'utente).
- **Card `display`**: contiene `display` e, solo con `flex`, `flex-direction`,
  `flex-wrap`, `gap`, `justify-content`, `align-items`, e `row-gap` solo con
  `wrap`. Restano proprietà CSS separate nel modello (`card: "display"` nel
  registro) e non si offrono in "Aggiungi proprietà"; mancando mostrano il valore
  del CSS (`cssDefault`). Lo stesso vale per `width`/`height` dei gruppi nella card
  delle misure (`card: "size"`): `auto` toglie la proprietà, e accanto si legge la
  misura presa dal gruppo.
- **Prima lista** (scelta dell'utente: tutte e quattro le famiglie):
  - Box: `width`/`height` come vincoli (`auto` = abbraccia il contenuto, oggi
    `sizing: hug`), `min-width`, `max-width`, `min-height`, `max-height`,
    `padding`, `margin`, `overflow`.
  - Aspetto: `background`, `border`, `border-radius`, `opacity`, `box-shadow`.
  - Testo: `color`, `font-family`, `font-size`, `font-weight`, `line-height`,
    `letter-spacing`, `text-align`, `text-transform`.
  - Layout: `display` (`block` = posizioni libere, `flex`; `grid` dopo),
    `flex-direction`, `flex-wrap`, `gap`, `row-gap`, `justify-content`,
    `align-items`, `flex-grow`, `align-self`.
- **Confermate dall'utente**:
  1. Le card seguono le proprietà come si scrivono, shorthand comprese: `padding`
     è una card con 4 lati, `border` una con spessore, stile e colore. Le
     longhand (`padding-top`, `border-color`) non si offrono a parte, per non
     avere due card per la stessa cosa. L'editor di una shorthand scrive la forma
     più corta (`formatSides`).
  2. Ogni proprietà vale per i tipi di elemento dove ha senso (`font-size` solo
     sui testi, `display: flex` solo sui gruppi): l'elenco di "Aggiungi
     proprietà" mostra solo quelle.
  3. Le linee usano `stroke` e `stroke-width`, le proprietà CSS di SVG: in CSS
     una linea non ha un box.
  4. I collegamenti alle variabili restano per proprietà: un valore collegato si
     mostra come pill, come oggi.

- **Default del CSS**: `align-items` vale `stretch`, `font-size` 16px, un testo
  senza `color` è nero. I file dei formati precedenti, dove l'allineamento di
  partenza era `start`, ricevono `align-items: flex-start` esplicito.
- **Misure dei gruppi**: senza `width`/`height` (o con `auto`) il gruppo abbraccia
  il contenuto; con un valore in px è fisso. Ridimensionarlo dalle maniglie o dalla
  card W/H scrive `width`/`height`. `min-*`/`max-*` limitano entrambi i casi.
- **I testi si rimisurano nello store** a ogni modifica, con una funzione che passa
  l'app (`measureText`): cambiare `font-size` dal pannello cambia il box. Cache per
  testo + stile.
- **Il bordo sta dentro il box** (`box-sizing: border-box`); `dashed` e `dotted`
  per ora si disegnano pieni. `box-shadow`: una sola ombra, niente `inset`, sfocata
  con `BlurFilter`. `overflow: hidden` ritaglia i figli con la forma del gruppo.
- **"Aggiungi proprietà"** è una `Select` con ricerca raggruppata per famiglia;
  Invio aggiunge la prima che corrisponde; si aggiunge in `onOptionSubmit`, non in
  `onChange`, perché con il testo uguale all'opzione Mantine la deselezionerebbe.
- **Dopo aver disegnato si torna alla selezione** (ripristinato su richiesta
  dell'utente dopo la prova del contrario); Esc con uno strumento attivo torna alla
  selezione.

- **Richieste fatte durante la prova** (stesso branch):
  - Shift ruotando: scatti di 45° (dell'angolo finale per un elemento, della
    rotazione aggiunta per più elementi).
  - Sessione di lavoro: copia del progetto in `$APPDATA/session.csuite` più
    `session.json` (il file del progetto), riscritta 500 ms dopo l'ultima modifica
    con file temporaneo + rename, riaperta all'avvio prima di cominciare a
    riscriverla.
  - Alt trascinando: al primo spostamento oltre la soglia si duplicano gli
    elementi e si muovono le copie. Ctrl+C/Ctrl+V: appunti interni all'app, si
    incolla nello stesso punto del mondo, in cima al gruppo dell'elemento
    selezionato. Non valgono dentro i campi.
  - Cursori del canvas uguali su ogni sistema: quelli del tema Yaru di Ubuntu
    (scelta dell'utente; CC BY-SA 4.0, © Sam Hewitt: attribuzione in
    `_packages/canvas/src/yaru-cursors.LICENSE.md`, da riportare anche nelle
    informazioni sull'app quando ci saranno). `yaru-cursors.ts` è generato da
    `.claudecorner/yaru-cursors.py` dai file Xcursor installati, a 24 px come il
    cursore di sistema (con `image-set` 1x/2x WebKitGTK li mostrava più grandi).
    Duplicazione: la freccia Yaru e, dietro, solo la sua punta, scura come lei e
    spostata di 6 px a destra e 2 px in basso. Rotazione (freccia antioraria): disegnata da noi, Yaru non ce l'ha.
    Scartati i cursori di Figma (suoi) e di cursor.in (macOS ricalcati, senza
    licenza). Lo script di generazione è nella cartella dell'agente: se va
    tenuto nel progetto, va spostato in `scripts/`.
  - Pagina (`project.page`, nel formato 4; se manca prende `DEFAULT_PAGE`):
    sfondo (`null` = tema dell'app) e griglia a puntini accendibile col suo
    colore. Si modifica dal pannello Proprietà senza selezione. La griglia è un
    `radial-gradient` CSS sul contenitore del canvas, passo 20 nel mondo che
    raddoppia sotto 12 px a schermo.
  - Finestre sganciate: il clic porta davanti (ordine in `usePanels`), z-index
    sopra la shell e sotto i popover; maniglia di ridimensionamento in un piede
    di 18 px col bordo della testa. Tab dell'Inspector e titoli delle finestre in
    `xs`. Indicatore della toolbar: bottoni senza bordo, perché
    `FloatingIndicator` sottrae il bordo del target dalla posizione.
  - Cronologia (annulla/ripeti) nello store: ogni modifica del progetto mette in
    `past` lo stato di prima (progetto + selezione), fino a 200 passi; un gesto
    del canvas (`beginGesture`/`endGesture`, dal pointerdown al pointerup) è un
    passo solo, e un gesto che non cambia nulla non lo è; fuori dai gesti le
    modifiche a meno di 500 ms l'una dall'altra si uniscono (scrivere in un
    campo). Aprire un progetto la azzera; non si salva nella sessione. Ctrl+Z /
    Ctrl+Shift+Z fuori dai campi.
  - Cronologia nel file e nella sessione (scelta dell'utente: allegata al file):
    campo facoltativo `history` del corpo (`steps` col progetto, la selezione e
    l'ora di ogni passo, più `index`), letto da `decodeFile`; se manca o è
    illeggibile il file si apre lo stesso, con la cronologia che comincia lì. Ogni
    passo è il progetto intero: il file cresce con la cronologia (fino a 200
    passi).
  - Timeline: linguetta in fondo al canvas che apre una barra alta 56 px (la
    toolbar sale con `--timeline-offset`); una linea per passo, al massimo lo spacing `xs` del tema
    l'una dall'altra e più strette se non ci stanno; clic o trascinamento portano
    al passo (`store.goTo`), frecce/Home/Fine da tastiera (è un `slider`).
  - Icone di allineamento (Tabler) accanto alle opzioni di `justify-content`,
    `align-items`, `align-self`, sull'asse su cui agiscono: `justify-content`
    segue `flex-direction`, gli altri l'asse perpendicolare (`align-self` quello
    del genitore).
  - Valore base delle variabili (scelta dell'utente, supera "senza preset nessun
    valore" della feature variabili): `Variable.value`, vale dove nessun preset
    della cascata definisce la variabile; vuoto = nessun valore. Le variabili si
    usano anche senza preset. Nel pannello il selettore ha "Valori base" in cima
    ai preset, ed è la scelta di partenza; nel preset un campo vuoto mostra il
    valore base come suggerimento. Nei file senza `value` è vuoto. Da riportare
    in `+docs/documento.md` alla chiusura.
  - Un collegamento che non si risolve (variabile senza valore, inesistente o con
    valore non valido) toglie la proprietà, che prende il valore del CSS, come
    `var()` senza valore valido in CSS (supera "tiene l'ultimo valore").
    Scollegando una proprietà senza valore, prende il valore del CSS così la card
    resta.
  - Nomi di variabili e preset nella forma dei nomi CSS: minuscole, cifre e
    trattini (`variableNameInput` mentre si scrive, `normalizeVariableName` /
    `normalizePresetName` al salvataggio); lo slash resta solo nelle variabili,
    per i gruppi. Nomi nuovi `variabile-1`, `preset-1`. I file li convertono in
    lettura, collegamenti compresi.
  - Pagine (richiesta dell'utente): `Project.pages` (almeno una), ognuna coi suoi
    nodi, sfondo e griglia; preset e variabili valgono in tutte. La pagina aperta
    è `ProjectState.pageId` (`currentPage`), non è un passo della cronologia;
    cambiarla svuota la selezione. Lo store lavora sui nodi della pagina aperta;
    `commit` rifà binding, misure e layout di tutte le pagine. Sezione "Pagine"
    sopra i livelli: clic apre, doppio clic rinomina, + aggiunge (e la mette in
    rinomina), cestino al passaggio (non sull'ultima). I file con `nodes`/`page`
    alla radice diventano una pagina sola. Non fatto: vista (zoom/pan) per
    pagina; annullare una modifica di un'altra pagina non la apre.
  - Menu del clic destro del webview spento ovunque (`main.tsx`), finché non ci
    saranno i menu nostri.
  - Scartati: `grid` nel tipo (il canvas non ha il layout a griglia) e
    `relative` (è `position`, e Normale già posiziona i figli rispetto al gruppo).

## Fasi aperte

- [x] F0 — Modello: `style` sul nodo, registro delle proprietà (nome, famiglia,
  tipi di elemento, editor, valore iniziale), parsing dei valori; formato v4 con
  migrazione dei campi fissi dei file v3.
- [x] F1 — Canvas: disegno da `style` (background, border, border-radius,
  opacity, color e font dei testi, stroke delle linee).
- [x] F2 — Layout da `style`: `display`, flex, gap, padding, `width`/`height`
  `auto`, min/max, margin.
- [x] F3 — Pannello: card fissa della geometria, "Aggiungi proprietà" con ricerca
  raggruppata per famiglia, una card per proprietà con il suo editor e la ×,
  collegamento alle variabili.
- [x] F4 — Il resto della lista: `box-shadow`, `overflow`, `text-align`,
  `text-transform`, `letter-spacing`, `line-height`, `font-family`, `font-weight`.
- [ ] F5 — Verifica nell'app e test del modello.
- [x] F6 — Pannello a card bloccate: tipo del gruppo in alto, card `x / y`,
  `width / height`, `rotate` senza cestino, card `display` coi parametri flex
  condizionali.
