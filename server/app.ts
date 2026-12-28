import type { DatabaseSync } from "node:sqlite";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import { addDemoSignIn, currentUser } from "./demo-sign-in.ts";
import { organisationsOf } from "./memberships.ts";

export function buildApp(db: DatabaseSync, options: FastifyServerOptions = {}): FastifyInstance {
  const app = Fastify(options);

  app.get("/api/health", () => ({ status: "ok" }));

  addDemoSignIn(app, db);

  app.get("/api/me", (request, reply) => {
    const user = currentUser(db, request);
    if (!user) return reply.code(401).send({ error: "Sign in first." });
    return { ...user, organisations: organisationsOf(db, user.id) };
  });

  return app;
}
