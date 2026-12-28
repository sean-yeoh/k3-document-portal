import { DatabaseSync } from "node:sqlite";

// The primary key of memberships gives a user one role in each organisation.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS organisations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS memberships (
    user_id TEXT NOT NULL REFERENCES users (id),
    organisation_id TEXT NOT NULL REFERENCES organisations (id),
    role TEXT NOT NULL CHECK (role IN ('uploader', 'viewer')),
    PRIMARY KEY (user_id, organisation_id)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    organisation_id TEXT NOT NULL REFERENCES organisations (id),
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    size INTEGER NOT NULL,
    uploaded_by TEXT NOT NULL REFERENCES users (id),
    uploaded_at TEXT NOT NULL
  ) STRICT;

  CREATE INDEX IF NOT EXISTS documents_of_organisation
    ON documents (organisation_id, uploaded_at);
`;

const DEMO_DATA = `
  INSERT OR IGNORE INTO users VALUES
    ('user-a', 'User A'),
    ('user-b', 'User B'),
    ('user-c', 'User C');

  INSERT OR IGNORE INTO organisations VALUES
    ('org-a', 'Organisation A'),
    ('org-b', 'Organisation B');

  INSERT OR IGNORE INTO memberships VALUES
    ('user-a', 'org-a', 'viewer'),
    ('user-b', 'org-b', 'uploader'),
    ('user-c', 'org-a', 'uploader'),
    ('user-c', 'org-b', 'viewer');
`;

export function openDatabase(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec(SCHEMA);
  db.exec(DEMO_DATA);
  return db;
}
