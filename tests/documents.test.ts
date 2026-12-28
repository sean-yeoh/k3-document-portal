import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { addDocument } from "../server/documents.ts";
import { startTestApp } from "./test-app.ts";

const SAMPLE = "Sample management accounts.csv";

const file = (organisationId: string, documentId: unknown) =>
  `/api/orgs/${organisationId}/documents/${String(documentId)}/file`;

/** The demo data with one more document, in Organisation A. */
async function startWithDocumentInA(name = "Invoice.pdf") {
  const testApp = await startTestApp();
  const content = Buffer.from("made-up invoice");
  const inA = { id: randomUUID(), organisationId: "org-a", name, type: "application/pdf" };
  await addDocument(testApp.db, testApp.files, { ...inA, uploadedBy: "user-c" }, content);

  const inB = testApp.db.prepare("SELECT id FROM documents WHERE organisation_id = 'org-b'").get();
  const namesIn = async (organisationId: string, userId: string) => {
    const response = await testApp.get(`/api/orgs/${organisationId}/documents`, userId);
    return response.json().map((document: { name: string }) => document.name);
  };
  return { ...testApp, content, idInA: inA.id, idInB: inB?.id, namesIn };
}

test("each organisation lists only its own documents", async () => {
  const { namesIn } = await startWithDocumentInA();

  expect(await namesIn("org-a", "user-c")).toEqual(["Invoice.pdf"]);
  expect(await namesIn("org-b", "user-c")).toEqual([SAMPLE]);
});

test("a viewer can list and open a document", async () => {
  const { get, namesIn, idInA, content } = await startWithDocumentInA();

  expect(await namesIn("org-a", "user-a")).toEqual(["Invoice.pdf"]);
  const response = await get(file("org-a", idInA), "user-a");
  expect(response.statusCode).toBe(200);
  expect(response.rawPayload).toEqual(content);
});

test("a document of Organisation A is refused while the user works in Organisation B", async () => {
  const { get, idInA } = await startWithDocumentInA();

  expect((await get(file("org-a", idInA), "user-c")).statusCode).toBe(200);
  const refused = await get(file("org-b", idInA), "user-c");
  const missing = await get(file("org-b", randomUUID()), "user-c");

  expect(refused.statusCode).toBe(404);
  // The same answer as for a missing document, so it does not reveal that the document exists.
  expect(refused.body).toBe(missing.body);
});

test("a user cannot list or open documents of an organisation that they do not belong to", async () => {
  const { get, idInB } = await startWithDocumentInA();

  const list = await get("/api/orgs/org-b/documents", "user-a");
  const unknown = await get("/api/orgs/org-x/documents", "user-a");

  expect(list.statusCode).toBe(404);
  expect(list.body).toBe(unknown.body);
  expect((await get(file("org-b", idInB), "user-a")).statusCode).toBe(404);
});

test("a signed-out request gets a 401", async () => {
  const { get, idInB } = await startWithDocumentInA();

  expect((await get("/api/orgs/org-b/documents")).statusCode).toBe(401);
  expect((await get(file("org-b", idInB))).statusCode).toBe(401);
});

test("a download keeps the original file name, with any character", async () => {
  const name = `Résumé "Q1" (£5'000);\r\nx.pdf`;
  const { get, namesIn, idInA } = await startWithDocumentInA(name);

  const header = String((await get(file("org-a", idInA), "user-c")).headers["content-disposition"]);

  expect(await namesIn("org-a", "user-c")).toEqual([name]);
  expect(header).toMatch(/^attachment; filename\*=UTF-8''[\w.!~%-]+$/);
  expect(decodeURIComponent(header.split("''")[1]!)).toBe(name);
});
