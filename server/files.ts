import { mkdirSync } from "node:fs";
import { open, rm, type FileHandle } from "node:fs/promises";
import { join } from "node:path";

export type Content = Iterable<Buffer> | AsyncIterable<Buffer>;

/** Keeps the content of each document. The ID comes from the server, never from the browser. */
export interface FileStore {
  save(id: string, content: Content): Promise<void>;
  open(id: string): Promise<FileHandle>;
  remove(id: string): Promise<void>;
}

export function openFileStore(folder: string): FileStore {
  mkdirSync(folder, { recursive: true });

  return {
    async save(id, content) {
      const file = await open(join(folder, id), "w");
      try {
        await file.writeFile(content);
        // Without this, the content can still be in memory only when the upload is confirmed.
        await file.sync();
      } finally {
        await file.close();
      }
    },
    open: (id) => open(join(folder, id)),
    remove: (id) => rm(join(folder, id), { force: true }),
  };
}
