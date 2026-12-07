# +journal — diario del lavoro svolto

Archivio storico, in ordine cronologico. Risponde a **"cosa è stato fatto, quando e
con quale esito"**.

**Non è materiale di consultazione ordinaria**: per sapere com'è fatto il progetto
si legge [`+docs/`](../+docs/README.md). Il journal si apre per un motivo preciso —
capire **perché** una cosa è così, prima di rimetterla in discussione.

Ogni voce entra qui da [`+work/`](../+work/README.md) quando il lavoro è
chiuso (o abbandonato), qualunque sia il suo `Tipo`: feature, revisione o bug, con `git mv` e prefisso timestamp. Le voci **non si
modificano e non si eliminano**: una decisione che cambia si scrive come voce nuova
che supera la precedente, linkandola.

## Il marker di chiusura

Ogni voce apre con il blocco che le ha dato l'ingresso qui:

```markdown
> **CHIUSO il YYYY-MM-DD** — <esito>. Commit: `<primo>..<ultimo>`
> (inclusi: `git log <primo>~1..<ultimo>`).
> Residui aperti: <…>.
```

Gli estremi del marker sono **inclusivi**; la sintassi `A..B` di git non lo è e
scarterebbe `<primo>`, il commit che ha dato il via alla feature. Di qui il comando
riportato accanto: è la forma da usare per rileggere la feature per intero.

Il **range di commit** è il legame feature ↔ codice, e il marker è l'**unico** posto
della voce dove si scrivono hash: nel corpo un fix si descrive, non si linka
(l'eccezione è un commit che **supera** una decisione presa altrove, dove l'hash è
l'unica ancora). Da qui si vede cosa ha prodotto la feature — una domanda a cui né il
journal né `git log --follow` su questo file sanno rispondere da soli.

Il range vale finché si lavora senza riscrivere la history: dopo un rebase sarebbero
hash morti.

Una feature abbandonata usa lo stesso percorso con marker
`> **ABBANDONATO il YYYY-MM-DD** — <perché>`, senza range di commit se non è stata
scritta una riga di codice.

## Indice

| Voce | Lavoro | Esito |
| ---- | ------- | ----- |
| [2026-12-07_094450_bootstrap.md](2026-12-07_094450_bootstrap.md) | bootstrap di csuite | chiuso: monorepo, app Tauri + Mantine, toolbar |
| [2026-12-07_100343_canvas.md](2026-12-07_100343_canvas.md) | canvas e file dei progetti | chiuso: Pixi in package, forme, testo, trasformazioni, `.csuite` |
| [2026-12-07_105910_gruppi.md](2026-12-07_105910_gruppi.md) | gruppi e livelli (+ barra del titolo, dmg macOS) | chiuso: gruppi liberi/flex, pannelli, Menubar, build macOS |
| [2026-12-07_131253_variabili.md](2026-12-07_131253_variabili.md) | variabili e preset (+ pannelli sganciabili, selezione multipla) | chiuso: variabili senza tipo, preset in cascata, collegamento dei campi |
| [2026-12-07_154752_proprieta-css.md](2026-12-07_154752_proprieta-css.md) | proprietà CSS (+ pagine, cronologia e timeline, sessione, cursori, appunti) | chiuso: stile come CSS 1:1 a card, pagine, annulla/ripeti con timeline nel file, variabili col valore base |
