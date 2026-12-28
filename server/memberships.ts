import type { DatabaseSync } from "node:sqlite";

export type Role = "uploader" | "viewer";

export interface Membership {
  id: string;
  name: string;
  role: Role;
}

export function organisationsOf(db: DatabaseSync, userId: string): Membership[] {
  return db
    .prepare(
      `SELECT o.id, o.name, m.role
       FROM memberships m JOIN organisations o ON o.id = m.organisation_id
       WHERE m.user_id = ?
       ORDER BY o.name`,
    )
    .all(userId) as unknown as Membership[];
}

export function roleIn(db: DatabaseSync, organisationId: string, userId: string): Role | undefined {
  const row = db
    .prepare("SELECT role FROM memberships WHERE organisation_id = ? AND user_id = ?")
    .get(organisationId, userId);
  return row?.role as Role | undefined;
}
