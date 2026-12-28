import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import fastifyStatic from "@fastify/static";
import { buildApp } from "./app.ts";
import { openDatabase } from "./database.ts";

const pathOf = (path: string) => fileURLToPath(new URL(path, import.meta.url));

mkdirSync(pathOf("../data"), { recursive: true });
const app = buildApp(openDatabase(pathOf("../data/app.db")), { logger: true });

app.register(fastifyStatic, { root: pathOf("../web/dist") });

// Sign-in is a stub, so the app must not be reachable from other computers.
await app.listen({ host: "127.0.0.1", port: Number(process.env.PORT ?? 4000) });
