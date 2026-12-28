import { fileURLToPath } from "node:url";
import fastifyStatic from "@fastify/static";
import { buildApp } from "./app.ts";

const app = buildApp({ logger: true });

app.register(fastifyStatic, { root: fileURLToPath(new URL("../web/dist", import.meta.url)) });

// Sign-in is a stub, so the app must not be reachable from other computers.
await app.listen({ host: "127.0.0.1", port: Number(process.env.PORT ?? 4000) });
