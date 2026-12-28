import type { DatabaseSync } from "node:sqlite";
import type { FastifyInstance } from "fastify";
import { currentUser } from "./demo-sign-in.ts";
import type { FileStore } from "./files.ts";
import { roleIn } from "./memberships.ts";

export interface NewDocument {
  id: string;
  organisationId: string;
  /** The user's own file name. It is only shown and never used as a path. */
  name: string;
  type: string;
  uploadedBy: string;
}

/** The record is saved last, so a listed document always has its file. */
export async function addDocument(
  db: DatabaseSync,
  files: FileStore,
  document: NewDocument,
  content: Buffer,
): Promise<void> {
  await files.save(document.id, [content]);
  db.prepare(
    `INSERT INTO documents (id, organisation_id, name, type, size, uploaded_by, uploaded_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    document.id,
    document.organisationId,
    document.name,
    document.type,
    content.length,
    document.uploadedBy,
    new Date().toISOString(),
  );
}

// Percent-encoding keeps quotes and line breaks in a file name out of the header's syntax.
const asAttachment = (name: string) =>
  `attachment; filename*=UTF-8''${encodeURIComponent(name).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  )}`;

export function addDocumentRoutes(app: FastifyInstance, db: DatabaseSync, files: FileStore): void {
  app.register(
    async (routes) => {
      // Every route in this block runs this check first, so a new route cannot forget it.
      routes.addHook<{ Params: { organisationId: string } }>(
        "preHandler",
        async (request, reply) => {
          const user = currentUser(db, request);
          if (!user) return reply.code(401).send({ error: "Sign in first." });

          const role = roleIn(db, request.params.organisationId, user.id);
          if (!role) return reply.code(404).send({ error: "Organisation not found." });
        },
      );

      routes.get<{ Params: { organisationId: string } }>("/", (request) =>
        db
          .prepare(
            `SELECT d.id, d.name, d.size, d.uploaded_at AS uploadedAt, u.name AS uploadedBy
             FROM documents d JOIN users u ON u.id = d.uploaded_by
             WHERE d.organisation_id = ?
             ORDER BY d.uploaded_at DESC`,
          )
          .all(request.params.organisationId),
      );

      routes.get<{ Params: { organisationId: string; documentId: string } }>(
        "/:documentId/file",
        async (request, reply) => {
          const { organisationId, documentId } = request.params;
          // The user can belong to both organisations, so the document must match this one.
          const document = db
            .prepare(
              "SELECT id, name, type, size FROM documents WHERE id = ? AND organisation_id = ?",
            )
            .get(documentId, organisationId) as
            | { id: string; name: string; type: string; size: number }
            | undefined;
          if (!document) return reply.code(404).send({ error: "Document not found." });

          const file = await files.open(document.id);
          return reply
            .type(document.type)
            .header("content-length", document.size)
            .header("content-disposition", asAttachment(document.name))
            .header("x-content-type-options", "nosniff")
            .header("cache-control", "no-store")
            .send(file.createReadStream());
        },
      );
    },
    { prefix: "/api/orgs/:organisationId/documents" },
  );
}
