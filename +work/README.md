# +work — il lavoro aperto

Un file per ogni lavoro in corso, feature, revisione o bug: `+work/<slug>.md`, slug
kebab-case. È
l'**unico** documento che si modifica mentre si lavora. Se una feature diventa
grande, `<slug>.md` diventa la cartella `<slug>/` con un `README.md` come indice.

Qui non c'è nulla di chiuso: appena una feature è completa, `+docs/` viene
consolidato e il file passa in `+journal/` (skill `work-close`).

## Header obbligatorio

Ogni file apre con questo blocco. Il campo `Docs impattati` è quello che rende
meccanica la chiusura: si compila **durante** il lavoro, non alla fine.

```markdown
---
Tipo: feature | review | bug
Stato: in corso | in pausa | in verifica
Aperta il: YYYY-MM-DD
Primo commit: <hash>          # si compila al primo commit di codice
Docs impattati: +docs/<pagina>.md, +docs/<pagina>.md
Regole rilevanti: +rules/<file>.md
---

# <Titolo della feature>

## Obiettivo

Cosa deve essere vero quando è finita. Una frase, verificabile.

## Stato attuale

Cosa è fatto, cosa manca. Si aggiorna man mano — è il punto da cui si riprende
dopo un'interruzione.

## Decisioni

Le scelte prese strada facendo con il loro perché, incluse le alternative
scartate. È il materiale che finirà nel journal e che risparmia di rifare
lo stesso ragionamento fra sei mesi.

## Fasi aperte

- [ ] …
```

Le fasi si numerano (`F0`, `F1`, …) e si citano per numero nello stato e nelle
decisioni: rende verificabile a colpo d'occhio cosa è stato chiuso.

## Tre tipi di lavoro, un ciclo solo

Tutto il lavoro aperto sta qui, con lo stesso ciclo: si apre, ha fasi, si chiude
consolidando `+docs/` e finisce nel journal. Il campo `Tipo` dice di che lavoro si
tratta, e lo slug lo ripete in testa al nome del file:

| Tipo | Cosa | Slug |
| --- | --- | --- |
| `feature` | si costruisce o si cambia qualcosa | `<nome>` |
| `review` | una passata di revisione del codice (skill `codebase-review`) | `review-<n>` |
| `bug` | si corregge un difetto: la causa trovata, la correzione, la voce di revisione aggiunta se una lista l'avrebbe trovato | `bug-<nome>` |

Un bug entra qui quando qualcuno lo prende in mano, non prima: l'elenco dei bug
aperti sta nel tracker del progetto, non in un file che nessuno aggiorna.

## Cosa NON va qui

- Niente di già chiuso: se è chiuso, è nel journal.
- Niente stato dell'arte: quello che diventa vero per sempre va in `+docs/` alla
  chiusura, non descritto qui come se fosse documentazione.
- Niente `.md` di lavoro in root del repo: aprire un piano significa creare un file
  qui dentro.
