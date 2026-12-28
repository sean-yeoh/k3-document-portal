export interface Organisation {
  id: string;
  name: string;
  role: "uploader" | "viewer";
}

export interface User {
  id: string;
  name: string;
  organisations: Organisation[];
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(path, init).catch(() => {
    throw new Error("The server did not answer.");
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? `The server answered ${response.status}.`);
  }
  return response;
}

export async function fetchDemoUsers(): Promise<User[]> {
  return (await request("/api/demo/users")).json();
}

export async function signInAs(userId: string): Promise<void> {
  await request("/api/demo/sign-in", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ userId }),
  });
}

/** The signed-in user, or null when nobody is signed in. */
export async function fetchMe(): Promise<User | null> {
  const response = await fetch("/api/me");
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`The server answered ${response.status}`);
  return response.json();
}

export interface ClientDocument {
  id: string;
  name: string;
  size: number;
  uploadedAt: string;
  uploadedBy: string;
}

const documentsPath = (organisationId: string) =>
  `/api/orgs/${encodeURIComponent(organisationId)}/documents`;

export async function fetchDocuments(organisationId: string): Promise<ClientDocument[]> {
  return (await request(documentsPath(organisationId))).json();
}

export async function uploadDocument(organisationId: string, file: File): Promise<void> {
  await request(`${documentsPath(organisationId)}?name=${encodeURIComponent(file.name)}`, {
    method: "POST",
    headers: { "content-type": "application/octet-stream" },
    body: file,
  });
}

export const fileUrl = (organisationId: string, documentId: string) =>
  `${documentsPath(organisationId)}/${encodeURIComponent(documentId)}/file`;
