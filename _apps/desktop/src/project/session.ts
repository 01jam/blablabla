import { decodeFile, encodeProject, type ProjectState, type ProjectStore } from "@csuite/document";
import { notifications } from "@mantine/notifications";
import { appDataDir } from "@tauri-apps/api/path";
import { BaseDirectory, exists, mkdir, readFile, readTextFile, rename, writeFile, writeTextFile } from "@tauri-apps/plugin-fs";

/**
 * La sessione di lavoro: una copia del progetto aperto nella cartella dati
 * dell'app, riscritta a ogni modifica, che all'avvio si riapre. Sopravvive a una
 * chiusura improvvisa anche senza aver salvato, cronologia compresa. Accanto, il file del progetto a cui
 * la sessione corrisponde, perché Salva continui a scrivere lì.
 */
const baseDir = BaseDirectory.AppData;
const PROJECT = "session.csuite";
const META = "session.json";
/** Quanto si aspetta dopo l'ultima modifica prima di scrivere. */
const DELAY = 500;

interface SessionMeta {
  filePath: string | null;
}

/** Riapre l'ultima sessione, se c'è. */
export async function restoreSession(store: ProjectStore): Promise<void> {
  try {
    if (!(await exists(PROJECT, { baseDir }))) return;
    const { project, history } = decodeFile(await readFile(PROJECT, { baseDir }));
    const meta: SessionMeta = (await exists(META, { baseDir })) ? JSON.parse(await readTextFile(META, { baseDir })) : { filePath: null };
    store.load(project, meta.filePath ?? null, history);
  } catch (error) {
    notifyError("Impossibile ripristinare la sessione", error);
  }
}

/**
 * Riscrive la sessione a ogni cambio del progetto o del suo file, poco dopo
 * l'ultima modifica. Restituisce la funzione che smette.
 */
export function keepSession(store: ProjectStore): () => void {
  let last: ProjectState = store.getState();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing = Promise.resolve();
  let failed = false;

  const write = () => {
    const { project, filePath } = store.getState();
    const history = store.getHistory();
    // Una scrittura alla volta, nell'ordine delle modifiche.
    writing = writing.then(async () => {
      try {
        // La cartella dati non esiste finché l'app non ci scrive la prima volta.
        await mkdir(await appDataDir(), { recursive: true });
        await writeAtomic(META, () => writeTextFile(`${META}.tmp`, JSON.stringify({ filePath } satisfies SessionMeta), { baseDir }));
        await writeAtomic(PROJECT, () => writeFile(`${PROJECT}.tmp`, encodeProject(project, history), { baseDir }));
        failed = false;
      } catch (error) {
        // Una notifica sola finché non torna a funzionare, non una per modifica.
        if (!failed) notifyError("Impossibile salvare la sessione", error);
        failed = true;
      }
    });
  };

  const unsubscribe = store.subscribe(() => {
    const state = store.getState();
    if (state.project === last.project && state.filePath === last.filePath) return;
    last = state;
    clearTimeout(timer);
    timer = setTimeout(write, DELAY);
  });
  return () => {
    unsubscribe();
    clearTimeout(timer);
  };
}

/** Scrive nel file temporaneo e poi lo rinomina: se si spegne a metà, resta intera la copia di prima. */
async function writeAtomic(name: string, writeTemp: () => Promise<void>): Promise<void> {
  await writeTemp();
  await rename(`${name}.tmp`, name, {
    oldPathBaseDir: baseDir,
    newPathBaseDir: baseDir,
  });
}

function notifyError(title: string, error: unknown): void {
  notifications.show({
    color: "red",
    title,
    message: error instanceof Error ? error.message : String(error),
  });
}
