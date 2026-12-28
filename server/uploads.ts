import type { DatabaseSync } from "node:sqlite";
import { ContentCheck, fileTypeOf } from "./file-types.ts";
import type { Content, FileStore } from "./files.ts";

export const MAX_BYTES = 10 * 1024 * 1024;

export class RejectedUpload extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

const tooLarge = () => new RejectedUpload(413, "The file is larger than 10 MB.");

export interface NewDocument {
  id: string;
  organisationId: string;
  /** The user's own file name. It is only shown and never used as a path. */
  name: string;
  uploadedBy: string;
}

/**
 * The file is saved first and the record last, so a listed document always has its file. When a
 * step fails, neither of them stays.
 */
export async function addDocument(
  db: DatabaseSync,
  files: FileStore,
  document: NewDocument,
  content: Content,
  announcedSize = 0,
): Promise<void> {
  const fileType = fileTypeOf(document.name);
  if (!fileType) {
    throw new RejectedUpload(
      415,
      "This file type is not allowed. Use PDF, DOCX, XLSX, CSV, JPEG or PNG.",
    );
  }
  // The type comes first. A user who makes a ZIP smaller would only fail again.
  if (announcedSize > MAX_BYTES) throw tooLarge();

  const check = new ContentCheck(fileType);
  let size = 0;
  async function* checked() {
    for await (const chunk of content) {
      size += chunk.length;
      if (size > MAX_BYTES) throw tooLarge();
      check.add(chunk);
      yield chunk;
    }
  }

  try {
    await files.save(document.id, checked());
    if (size === 0) throw new RejectedUpload(400, "The file is empty.");
    const problem = check.problem();
    if (problem) throw new RejectedUpload(415, problem);
    db.prepare(
      `INSERT INTO documents (id, organisation_id, name, type, size, uploaded_by, uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      document.id,
      document.organisationId,
      document.name,
      fileType.type,
      size,
      document.uploadedBy,
      new Date().toISOString(),
    );
  } catch (error) {
    await files.remove(document.id);
    throw error;
  }
}
