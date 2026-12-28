import { join } from "node:path";
import { fileURLToPath } from "node:url";
import fastifyStatic from "@fastify/static";
import { buildApp } from "./app.ts";
import { openDatabase } from "./database.ts";
import { openFileStore } from "./files.ts";
import { addSampleDocument } from "./sample-document.ts";

const pathOf = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// The file store creates the data folder, so it comes before the database.
const dataFolder = process.env.DATA_DIR ?? pathOf("../data");
const files = openFileStore(join(dataFolder, "files"));
const db = openDatabase(join(dataFolder, "app.db"));
await addSampleDocument(db, files);

const app = buildApp(db, files, { logger: true });

app.register(fastifyStatic, { root: pathOf("../web/dist") });

// Sign-in is a stub, so the app must not be reachable from other computers.
await app.listen({ host: "127.0.0.1", port: Number(process.env.PORT ?? 4000) });
