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
