import { decodeFile, encodeProject, FILE_EXTENSION, type ProjectStore } from "@csuite/document";
import { notifications } from "@mantine/notifications";
import { open, save } from "@tauri-apps/plugin-dialog";
import { readFile, writeFile } from "@tauri-apps/plugin-fs";

const filters = [{ name: "Progetto csuite", extensions: [FILE_EXTENSION] }];

export async function openProject(store: ProjectStore): Promise<void> {
  const path = await open({ filters, multiple: false, directory: false });
  if (!path) return;
  try {
    const { project, history } = decodeFile(await readFile(path));
    store.load(project, path, history);
  } catch (error) {
    notifyError("Impossibile aprire il progetto", error);
  }
}

/** Salva sul file del progetto, con la cronologia; senza file, o con `saveAs`, lo chiede. */
export async function saveProject(store: ProjectStore, saveAs = false): Promise<void> {
  const { project, filePath } = store.getState();
  const path = !filePath || saveAs ? await save({ filters, defaultPath: `Senza titolo.${FILE_EXTENSION}` }) : filePath;
  if (!path) return;
  try {
    await writeFile(path, encodeProject(project, store.getHistory()));
    store.setFilePath(path);
  } catch (error) {
    notifyError("Impossibile salvare il progetto", error);
  }
}

function notifyError(title: string, error: unknown): void {
  notifications.show({ color: "red", title, message: error instanceof Error ? error.message : String(error) });
}
