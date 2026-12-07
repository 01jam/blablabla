# CLAUDE.md — csuite

App desktop Tauri che sostituisce Figma nelle funzioni di uso quotidiano, in un
monorepo Turborepo. Questo file è l'**entry point**: contiene solo
ciò che vale per ogni task e dice dove sta il resto. Tutta la documentazione vive
nelle cartelle `+`, ognuna con un ruolo che non si sovrappone agli altri:

| Cartella                     | Risponde a                                    | Tempo verbale |
| ---------------------------- | --------------------------------------------- | ------------- |
| [`+rules/`](+rules/)         | "come si fa X in questo progetto"             | imperativo    |
| [`+docs/`](+docs/README.md)  | "com'è fatto il progetto **adesso**"          | presente      |
| [`+work/`](+work/)   | "cosa stiamo facendo **ora**"              | futuro        |
| [`+journal/`](+journal/)     | "cosa è stato fatto, quando, con quale esito" | passato       |

**Ordine di lettura.** Per capire lo stato del progetto: `+docs/`. Per lavorare su
qualcosa in corso: `+work/`. Il `+journal/` si apre solo per rispondere a
_perché_ una cosa è così — non è materiale di consultazione ordinaria.

**Precedenza in caso di conflitto.** Il codice batte `+docs/` (i doc sono una mappa,
non il territorio: se divergono, il doc è da correggere). `+docs/` batte `+journal/`
(il journal è congelato al momento della scrittura). Per lo stato attuale `+docs/`
batte `+work/`; per l'intenzione vale il contrario.

Questa documentazione è **autosufficiente**: non rimanda ad altri repository. Se una
pratica arriva da fuori, si estrae e si scrive qui.

## Sto per… → dove guardo

| Operazione                                    | Regole                              | Stato dell'arte                     |
| --------------------------------------------- | ----------------------------------- | ----------------------------------- |
| creare o modificare l'app desktop Tauri (`_apps/desktop`) | —                                   | [`+docs/app-desktop.md`](+docs/app-desktop.md) |
| toccare il canvas Pixi (`_packages/canvas`) | — | [`+docs/canvas.md`](+docs/canvas.md) |
| toccare il modello, lo store o il formato file (`_packages/document`) | — | [`+docs/documento.md`](+docs/documento.md) |
| aggiungere una env                            | skill `hund-stack:env-and-database` | —                                   |
| scrivere o modificare UI con Mantine         | skill `mantine-ui` (+ checker `scripts/check.mjs`) e le altre skill `mantine-*` in `.claude/skills/` | [`+docs/app-desktop.md`](+docs/app-desktop.md) |
| scrivere o modificare codice TypeScript       | skill `hund-stack:code-style`       | —                                   |
| capire struttura, workspace e comandi         | —                                   | [`+docs/architettura.md`](+docs/architettura.md) |
| iniziare, riprendere o chiudere un lavoro   | ↓ sezione ciclo di vita             | [`+work/README.md`](+work/README.md) |

Una cella resta `—` finché il file non esiste: **mai link a pagine non ancora
scritte.** Questo documento è la mappa da cui si parte, e un link morto qui costa
una lettura sprecata a ogni task.

**Creare un file in `+rules/` significa aggiungere la sua riga a questa tabella.**
È l'unico indice, e questo è l'unico documento sempre in contesto: una regola non
indicizzata è una regola che non verrà letta.

## Tassonomia delle cartelle di root

Il prefisso dichiara **la natura** della cartella. Nessuna eccezione:

| Prefisso  | Categoria                               | Contenuto                                                          | Esempi                                         |
| --------- | --------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------- |
| `+`       | **Documenti per l'AI**                  | Regole, stato del progetto, lavoro in corso, storico. Non codice.  | `+rules/`, `+docs/`, `+work/`, `+journal/` |
| `.`       | **Supporto**                            | Config di tool, artefatti locali, dati non versionati.              | `.claude/`, `.claudecorner/`, `.backups/`, `.logs/` |
| `_`       | **Workspace**                           | I workspace dichiarati in `package.json`. | `_apps/`, `_packages/`                     |
| `@`       | **Risorse cross-workspace**             | Sorgenti di verità condivise, non pubblicate come package.          | `@global/`                                     |
| _nessuno_ | **Convenzione standard, per gli umani** | Ciò che un dev si aspetta in qualunque repo.                        | `docs/`, `scripts/`, `package.json`            |

Aggiungere una categoria significa aggiungere un prefisso, non riusarne uno.

**`.claudecorner/` è la cartella dell'agente**: strumenti di analisi, debug e
verifica che l'agente si scrive (script, sweep nel browser, confronti). È sempre
in `.gitignore` (`/.claudecorner`): niente di quello che contiene si committa. Se
uno strumento manca, lo si crea lì, dopo aver guardato se c'è già; se si rivela
utile a tutti, si propone all'utente di portarlo nel progetto.

**`docs/` non è `+docs/`.** Sono due destinatari diversi, non due livelli di
dettaglio: `docs/` è per gli **umani** (onboarding, guide, prosa), `+docs/` è per
l'**AI**. Vale per tutto il prefisso `+`: marca ciò che è scritto **per essere
consumato da un agente**. Come si scrive per l'uno e per l'altro, e cosa fare quando
un contenuto servirebbe a entrambi, è in [`+docs/README.md`](+docs/README.md).

## Ciclo di vita: `+work/` → `+docs/` + `+journal/`

Un lavoro (feature, revisione, bug) **si apre** come file in `+work/<slug>.md` — è l'unico documento che
si modifica durante il lavoro — e **si chiude** consolidando `+docs/`, archiviando il
file in `+journal/` e indicizzandolo. Un lavoro non è chiuso se `+docs/` non è
stato consolidato.

La procedura completa è nelle skill del plugin `hund-flow`, non qui: partono da sole
(`work-open`, `work-close`). Header obbligatorio e template in
[`+work/README.md`](+work/README.md).

### Cosa NON va dove

- `+docs/` non contiene date, cronologia, "prima era così": solo il presente.
  Se stai scrivendo "abbiamo cambiato X in Y", quella frase va nel journal.
- `+journal/` non si modifica e non si elimina. Una decisione che cambia si
  scrive come **voce nuova che supera la precedente**, con il link a quella vecchia.
- `+work/` non contiene nulla di già chiuso: se è chiuso, è nel journal.
- I `.md` di lavoro **non stanno in root**: aprire un piano significa creare un file
  in `+work/`.

## Convenzioni trasversali

- **Comandi**: si lanciano dalla root via script npm che delegano a Turborepo; i
  workspace stanno in `_apps/`, `_packages/`, `_tools/`.
- **Env**: secondo la skill `hund-stack:env-and-database` (dotenv-run, variabili di
  root namespaced).
- **Git**: si lavora su un branch per lavoro aperto, non su `main`. Si committa
  solo su richiesta esplicita.

**Niente lavoro non richiesto.** Una proposta ("si potrebbe anche…") non è
un'istruzione: si implementa solo ciò che è stato chiesto in modo operativo.
