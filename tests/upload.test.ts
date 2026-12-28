import { Readable } from "node:stream";
import { expect, test } from "vitest";
import { addDocument, MAX_BYTES } from "../server/uploads.ts";
import { startTestApp } from "./test-app.ts";

const ONLY_SAMPLE = { files: 1, records: 1 };
const PDF = Buffer.from("%PDF-1.7 made-up invoice");
const zip = (...parts: string[]) => Buffer.from(`PK\x03\x04${parts.join("\0")}`, "latin1");
const pdfOf = (size: number) => Buffer.concat([PDF], size);
const byteByByte = (content: Buffer) =>
  Readable.from([...content].map((byte) => Buffer.from([byte])));

async function* brokenUpload() {
  yield PDF;
  throw new Error("The connection closed.");
}

test("an uploader can upload, and the document appears in that organisation only", async () => {
  const { get, upload } = await startTestApp();

  const response = await upload("user-c", "org-a", "Invoice.pdf", PDF);

  expect(response.statusCode).toBe(201);
  const { id } = response.json();
  const inA = await get("/api/orgs/org-a/documents", "user-c");
  const inB = await get("/api/orgs/org-b/documents", "user-c");
  expect(inA.json()).toMatchObject([
    { id, name: "Invoice.pdf", size: PDF.length, uploadedBy: "User C" },
  ]);
  expect(inB.json()).toHaveLength(1);
  expect((await get(`/api/orgs/org-a/documents/${id}/file`, "user-c")).rawPayload).toEqual(PDF);
});

test("the server rejects an upload to Organisation B by a viewer, and keeps nothing", async () => {
  const { upload, saved } = await startTestApp();

  expect((await upload("user-c", "org-b", "Invoice.pdf", PDF)).statusCode).toBe(403);
  expect(saved()).toEqual(ONLY_SAMPLE);
  // The same request works for an uploader, so the role is the reason for the 403.
  expect((await upload("user-b", "org-b", "Invoice.pdf", PDF)).statusCode).toBe(201);
});

test("a user cannot upload to an organisation that they do not belong to", async () => {
  const { upload, saved } = await startTestApp();

  expect((await upload("user-b", "org-a", "Invoice.pdf", PDF)).statusCode).toBe(404);
  expect(saved()).toEqual(ONLY_SAMPLE);
});

test("a signed-out upload gets a 401, also when the request is not valid", async () => {
  const { app, saved } = await startTestApp();

  const response = await app.inject({ method: "POST", url: "/api/orgs/org-a/documents" });

  expect(response.statusCode).toBe(401);
  expect(saved()).toEqual(ONLY_SAMPLE);
});

test.each([
  ["a.pdf", PDF],
  ["a.PDF", PDF],
  ["a.docx", zip("[Content_Types].xml", "word/document.xml")],
  ["a.xlsx", zip("[Content_Types].xml", "xl/workbook.xml")],
  ["a.csv", Buffer.from("Item,Price\nPaper,\xa35\n", "latin1")],
  ["a.jpg", Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0])],
  ["a.jpeg", Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0])],
  ["a.png", Buffer.from("\x89PNG\r\n\x1a\n\0", "latin1")],
])("%s is accepted", async (name, content) => {
  const { upload } = await startTestApp();

  expect((await upload("user-c", "org-a", name, content)).statusCode).toBe(201);
});

test.each([
  ["a type that is not allowed", "a.html", Buffer.from("<script></script>"), 415, "not allowed"],
  ["no type", "invoice", PDF, 415, "not allowed"],
  ["a program with the name of a PDF", "a.pdf", Buffer.from("MZ\x90\0"), 415, "does not match"],
  [
    "a spreadsheet with the name of a letter",
    "a.docx",
    zip("xl/workbook.xml"),
    415,
    "does not match",
  ],
  [
    "a letter with macros",
    "a.docx",
    zip("word/document.xml", "word/vbaProject.bin"),
    415,
    "macros",
  ],
  ["a CSV with binary content", "a.csv", Buffer.from("a,b\0"), 415, "does not match"],
  ["an empty file", "a.csv", Buffer.alloc(0), 400, "empty"],
  ["a file above 10 MB", "a.pdf", pdfOf(MAX_BYTES + 1), 413, "larger than 10 MB"],
  ["a wrong type that is also above 10 MB", "a.zip", pdfOf(MAX_BYTES + 1), 415, "not allowed"],
  ["a name above 255 characters", `${"a".repeat(252)}.pdf`, PDF, 400, "255"],
])(
  "%s is refused with the reason, and nothing is kept",
  async (_case, name, content, status, reason) => {
    const { upload, saved } = await startTestApp();

    const response = await upload("user-c", "org-a", name, content);

    expect(response.statusCode).toBe(status);
    expect(response.json().error).toContain(reason);
    expect(saved()).toEqual(ONLY_SAMPLE);
  },
);

test("a file of exactly 10 MB is accepted", async () => {
  const { upload } = await startTestApp();

  expect((await upload("user-c", "org-a", "a.pdf", pdfOf(MAX_BYTES))).statusCode).toBe(201);
});

test("the limit also holds when the request does not give its size", async () => {
  const { upload, saved } = await startTestApp();
  const pieces = Array.from({ length: 11 }, () => pdfOf(1024 * 1024));

  const response = await upload("user-c", "org-a", "a.pdf", Readable.from(pieces));

  expect(response.statusCode).toBe(413);
  expect(saved()).toEqual(ONLY_SAMPLE);
});

test("the content check finds a part that is split between two pieces", async () => {
  const { upload } = await startTestApp();

  const letter = await upload("user-c", "org-a", "a.docx", byteByByte(zip("word/document.xml")));
  const macros = await upload(
    "user-c",
    "org-a",
    "b.docx",
    byteByByte(zip("word/document.xml", "word/vbaProject.bin")),
  );

  expect([letter.statusCode, macros.statusCode]).toEqual([201, 415]);
});

test("an upload that stops halfway leaves nothing", async () => {
  const { db, files, saved } = await startTestApp();
  const document = { id: "x", organisationId: "org-a", name: "a.pdf", uploadedBy: "user-c" };

  await expect(addDocument(db, files, document, brokenUpload())).rejects.toThrow(
    "connection closed",
  );

  expect(saved()).toEqual(ONLY_SAMPLE);
});

test("a file without a record does not stay, and the answer hides the cause", async () => {
  const { db, upload, saved } = await startTestApp();
  db.exec(
    "CREATE TRIGGER full BEFORE INSERT ON documents BEGIN SELECT RAISE(ABORT, 'disk is full'); END",
  );

  const response = await upload("user-c", "org-a", "a.pdf", PDF);

  expect(response.statusCode).toBe(500);
  expect(response.body).not.toContain("disk is full");
  expect(saved()).toEqual(ONLY_SAMPLE);
});
