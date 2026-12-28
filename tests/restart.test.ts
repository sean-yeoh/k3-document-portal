import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { expect, onTestFinished, test } from "vitest";

/** Starts the real app in its own process, on a free port. */
async function startServer(dataFolder: string) {
  const server = spawn(process.execPath, ["server/main.ts"], {
    env: { ...process.env, DATA_DIR: dataFolder, PORT: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const stopped = once(server, "exit");
  /** SIGKILL gives the process no time to save anything, as in a crash. */
  const kill = async () => {
    server.kill("SIGKILL");
    await stopped;
  };
  onTestFinished(kill);

  for await (const line of createInterface({ input: server.stdout })) {
    const url = /Server listening at (http:[^"]+)/.exec(line)?.[1];
    if (url) return { url, kill };
  }
  throw new Error("The server stopped before it was ready.");
}

test("an uploaded document is still there, in the same organisation, after a restart", async () => {
  const dataFolder = mkdtempSync(join(tmpdir(), "client-documents-"));
  onTestFinished(() => rmSync(dataFolder, { recursive: true }));
  const headers = { cookie: "demo_user=user-c", "content-type": "application/octet-stream" };
  const content = Buffer.concat([Buffer.from("%PDF-"), randomBytes(1024 * 1024)]);

  const first = await startServer(dataFolder);
  const upload = await fetch(`${first.url}/api/orgs/org-a/documents?name=Invoice.pdf`, {
    method: "POST",
    headers,
    body: content,
  });
  expect(upload.status).toBe(201);
  const { id } = (await upload.json()) as { id: string };
  await first.kill();

  const second = await startServer(dataFolder);
  const get = (path: string) => fetch(`${second.url}/api/orgs/${path}`, { headers });
  const inA = (await (await get("org-a/documents")).json()) as { id: string; name: string }[];
  const file = await get(`org-a/documents/${id}/file`);
  const throughB = await get(`org-b/documents/${id}/file`);

  expect(inA).toMatchObject([{ id, name: "Invoice.pdf" }]);
  expect(content.equals(Buffer.from(await file.arrayBuffer()))).toBe(true);
  expect(throughB.status).toBe(404);
}, 20_000);
