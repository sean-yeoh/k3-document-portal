import type { DatabaseSync } from "node:sqlite";
import Fastify, {
  type FastifyError,
  type FastifyInstance,
  type FastifyServerOptions,
} from "fastify";
import { addDemoSignIn, currentUser } from "./demo-sign-in.ts";
import { addDocumentRoutes } from "./documents.ts";
import type { FileStore } from "./files.ts";
import { organisationsOf } from "./memberships.ts";

export function buildApp(
  db: DatabaseSync,
  files: FileStore,
  options: FastifyServerOptions = {},
): FastifyInstance {
  const app = Fastify(options);

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status < 500) return reply.code(status).send({ error: error.message });
    // The message can contain a path or a query, so only the log gets it.
    request.log.error(error);
    return reply.code(status).send({ error: "Something went wrong on the server." });
  });

  app.get("/api/health", () => ({ status: "ok" }));

  addDemoSignIn(app, db);

  app.get("/api/me", (request, reply) => {
    const user = currentUser(db, request);
    if (!user) return reply.code(401).send({ error: "Sign in first." });
    return { ...user, organisations: organisationsOf(db, user.id) };
  });

  addDocumentRoutes(app, db, files);

  return app;
}
