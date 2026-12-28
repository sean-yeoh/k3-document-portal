import type { DatabaseSync } from "node:sqlite";
import { addDocument } from "./documents.ts";
import type { FileStore } from "./files.ts";

const ID = "5a3b1c52-0d5e-4c0b-9f43-2f1f3c8f0b01";

const CONTENT = `Month,Income,Costs
January,12000,8500
February,13250,9100
March,12800,8700
`;

export async function addSampleDocument(db: DatabaseSync, files: FileStore): Promise<void> {
  if (db.prepare("SELECT 1 FROM documents WHERE id = ?").get(ID)) return;
  await addDocument(
    db,
    files,
    {
      id: ID,
      organisationId: "org-b",
      name: "Sample management accounts.csv",
      type: "text/csv",
      uploadedBy: "user-b",
    },
    Buffer.from(CONTENT),
  );
}
