import { createWriteStream, mkdirSync } from "node:fs";
import { open, type FileHandle } from "node:fs/promises";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";

/** Keeps the content of each document. The ID comes from the server, never from the browser. */
export interface FileStore {
  save(id: string, content: Iterable<Buffer> | AsyncIterable<Buffer>): Promise<void>;
  open(id: string): Promise<FileHandle>;
}

export function openFileStore(folder: string): FileStore {
  mkdirSync(folder, { recursive: true });

  return {
    // `flush` puts the content on the disk before the promise resolves.
    save: (id, content) => pipeline(content, createWriteStream(join(folder, id), { flush: true })),
    open: (id) => open(join(folder, id)),
  };
}
