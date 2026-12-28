import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Readable } from "node:stream";
import { onTestFinished } from "vitest";
import { buildApp } from "../server/app.ts";
import { openDatabase } from "../server/database.ts";
import { openFileStore } from "../server/files.ts";
import { addSampleDocument } from "../server/sample-document.ts";

/** A server with the demo data only. Its files go when the test ends. */
export async function startTestApp() {
  const folder = mkdtempSync(join(tmpdir(), "client-documents-"));
  onTestFinished(() => rmSync(folder, { recursive: true }));

  const db = openDatabase(":memory:");
  const files = openFileStore(folder);
  await addSampleDocument(db, files);
  const app = buildApp(db, files);

  const signIn = (userId: string) =>
    app.inject({ method: "POST", url: "/api/demo/sign-in", payload: { userId } });

  /** Sends a GET request as the user, or signed out when there is no user. */
  const get = async (url: string, userId?: string) => {
    const cookie = userId && String((await signIn(userId)).headers["set-cookie"]);
    return app.inject({ method: "GET", url, headers: cookie ? { cookie } : {} });
  };

  const upload = async (
    userId: string,
    organisationId: string,
    name: string,
    content: Buffer | Readable,
  ) =>
    app.inject({
      method: "POST",
      url: `/api/orgs/${organisationId}/documents`,
      query: { name },
      headers: {
        "content-type": "application/octet-stream",
        cookie: String((await signIn(userId)).headers["set-cookie"]),
      },
      payload: content,
    });

  /** What the server keeps now, to show that a refused upload leaves nothing. */
  const saved = () => ({
    files: readdirSync(folder).length,
    records: db.prepare("SELECT count(*) AS count FROM documents").get()?.count,
  });

  return { app, db, files, signIn, get, upload, saved };
}
