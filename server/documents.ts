import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { Readable } from "node:stream";
import type { FastifyInstance } from "fastify";
import { currentUser } from "./demo-sign-in.ts";
import type { FileStore } from "./files.ts";
import { roleIn, type Role } from "./memberships.ts";
import { addDocument, MAX_BYTES, tooLarge } from "./uploads.ts";

interface Access {
  userId: string;
  role: Role;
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
      routes.decorateRequest("access");

      // Every route in this block runs this check first, so a new route cannot forget it.
      routes.addHook<{ Params: { organisationId: string } }>(
        "onRequest",
        async (request, reply) => {
          const user = currentUser(db, request);
          if (!user) return reply.code(401).send({ error: "Sign in first." });

          const role = roleIn(db, request.params.organisationId, user.id);
          if (!role) return reply.code(404).send({ error: "Organisation not found." });

          request.setDecorator<Access>("access", { userId: user.id, role });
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

      // The body is the file itself. It stays a stream, so a large file never fills the memory.
      routes.removeAllContentTypeParsers();
      routes.addContentTypeParser("application/octet-stream", (_request, body, done) =>
        done(null, body),
      );

      routes.post<{
        Params: { organisationId: string };
        Querystring: { name: string };
        Body: Readable | undefined;
      }>(
        "/",
        {
          schema: {
            querystring: {
              type: "object",
              required: ["name"],
              properties: { name: { type: "string", minLength: 1, maxLength: 255 } },
            },
          },
        },
        async (request, reply) => {
          const { userId, role } = request.getDecorator<Access>("access");
          if (role !== "uploader") {
            return reply.code(403).send({ error: "Your role cannot upload to this organisation." });
          }
          if (Number(request.headers["content-length"]) > MAX_BYTES) throw tooLarge();

          const document = {
            id: randomUUID(),
            organisationId: request.params.organisationId,
            name: request.query.name,
            uploadedBy: userId,
          };
          // A destroyed request closes the connection before the user gets the reason.
          const content = request.body?.iterator({ destroyOnReturn: false }) ?? [];
          await addDocument(db, files, document, content);
          return reply.code(201).send({ id: document.id });
        },
      );
    },
    { prefix: "/api/orgs/:organisationId/documents" },
  );
}
