# +docs — stato dell'arte del progetto, per l'AI

**Source of truth su com'è fatto il progetto adesso.** L'AI che deve capire il
progetto parte da qui, non dal journal e non dal codice.

## `+docs/` non è `docs/`

|          | Destinatario  | Come si scrive                                                                                                                                   |
| -------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `+docs/` | **l'AI**      | Denso, strutturato, tabelle e path del repo. Zero prosa di cortesia, zero introduzioni, zero ripetizioni "didattiche". Ottimizzato per essere caricato in contesto e usato subito. |
| `docs/`  | **gli umani** | Onboarding, guide, documentazione di prodotto, testi legali. Ottimizzato per essere letto da una persona.                                          |

Non duplicare: **un fatto sta in un posto solo.** Se un contenuto lungo serve
davvero a entrambi, vive in `docs/` e `+docs/` lo linka in una riga — mai
copia-incolla, che divergerebbe in silenzio.

## Regole di scrittura

- **Solo presente.** Nessuna data, nessuna cronologia, nessun "prima era così".
  Una pagina di `+docs/` si legge come se il progetto fosse sempre stato così.
- **Si riscrive, non si appende.** Consolidare una feature significa riformulare la
  pagina perché torni coerente, non aggiungere un paragrafo in fondo.
- **Una pagina per sottosistema**, non per feature: le feature sono l'unità di
  lavoro, i sottosistemi l'unità di documentazione. Una feature può toccare tre
  pagine, o nessuna.
- **Ogni pagina apre con `Ultimo consolidamento: YYYY-MM-DD`.** È il segnale di
  staleness: se è molto vecchia, verifica sul codice prima di fidarti.
- Non duplicare `+rules/`: qui c'è **com'è**, lì **come si fa**. Se una pagina
  inizia a dare direttive, quel contenuto appartiene a una regola.
- Niente credenziali, token o segreti: si nominano le variabili, non i valori.

## Indice

| Pagina | Sottosistema | Ultimo consolidamento |
| ------ | ------------ | --------------------- |
| [architettura.md](architettura.md) | monorepo, workspace, comandi, persistenza, build macOS, git | 2026-12-07 |
| [app-desktop.md](app-desktop.md) | app Tauri: config, permessi, sessione, barra del titolo, pagine, pannelli (proprietà, variabili, sganciabili), collegamenti, timeline, scorciatoie, toolbar | 2026-12-07 |
| [canvas.md](canvas.md) | package Pixi: coordinate, scena, pagina e griglia, selezione, interazione, cursori | 2026-12-07 |
| [documento.md](documento.md) | modello a pagine e albero, proprietà CSS, variabili e preset, collegamenti, layout, store e cronologia, formato `.csuite` | 2026-12-07 |
