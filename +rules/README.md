# +rules — come si fa X in questo progetto

Direttive operative, al **modo imperativo**. Una regola risponde a "sto per fare X,
come si fa qui": convenzioni da rispettare, passi da seguire, errori da non rifare.

Non è documentazione di stato: **com'è fatto** il progetto sta in
[`+docs/`](../+docs/README.md). Se un file di regole inizia a descrivere invece di
prescrivere, quel contenuto appartiene a `+docs/`.

## Come si scrive una regola

- **Una regola per operazione ricorrente**, non per sottosistema: il criterio è
  "quante volte qualcuno starà per fare questa cosa", non "quanto è grande il
  componente".
- **Imperativo, non discorsivo.** "Usa X", "non usare Y", "prima di Z verifica W".
- **Il perché solo quando cambia il comportamento** in un caso limite. Se serve una
  giustificazione lunga, vive nel journal e la regola la linka.
- **Esempi dal repo reale**, con i path veri. Una regola senza esempio si applica male.

## Indicizzazione obbligatoria

**Creare un file qui significa aggiungere la sua riga alla tabella "Sto per… → dove
guardo" di [`../CLAUDE.md`](../CLAUDE.md).** Quella tabella è l'unico indice, e
`CLAUDE.md` è l'unico documento sempre in contesto: una regola non indicizzata è una
regola che non verrà letta.
