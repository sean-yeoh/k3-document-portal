// A stand-in for real sign-in: anyone can choose any demo user. Real sign-in replaces this file,
// and the rest of the server keeps calling currentUser.
import type { DatabaseSync } from "node:sqlite";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { organisationsOf } from "./memberships.ts";

export interface User {
  id: string;
  name: string;
}

function findUser(db: DatabaseSync, id: string): User | undefined {
  return db.prepare("SELECT id, name FROM users WHERE id = ?").get(id) as User | undefined;
}

export function currentUser(db: DatabaseSync, request: FastifyRequest): User | undefined {
  const id = /(?:^|;\s*)demo_user=([\w-]+)/.exec(request.headers.cookie ?? "")?.[1];
  return id === undefined ? undefined : findUser(db, id);
}

export function addDemoSignIn(app: FastifyInstance, db: DatabaseSync): void {
  app.get("/api/demo/users", () => {
    const users = db.prepare("SELECT id, name FROM users ORDER BY name").all() as unknown as User[];
    return users.map((user) => ({ ...user, organisations: organisationsOf(db, user.id) }));
  });

  app.post<{ Body: { userId: string } }>(
    "/api/demo/sign-in",
    {
      schema: {
        body: {
          type: "object",
          required: ["userId"],
          properties: { userId: { type: "string" } },
        },
      },
    },
    (request, reply) => {
      const user = findUser(db, request.body.userId);
      if (!user) return reply.code(404).send({ error: "There is no such demo user." });
      return reply
        .header("set-cookie", `demo_user=${user.id}; Path=/; HttpOnly; SameSite=Strict`)
        .code(204)
        .send();
    },
  );
}
