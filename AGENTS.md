# Client documents: rules for AI agents

A user can belong to several organisations, with one role in each. The role in the organisation that they work in decides what they can do.

- **Uploader**: sees the organisation's documents and uploads new ones.
- **Viewer**: sees the organisation's documents only.

## Access and data

- The server reads the role from the database on each request. Never trust a role or a user ID from the browser. The one exception is `server/demo-sign-in.ts`, which lets a reviewer choose a demo user.
- The organisation is in the URL, and every document query includes its ID. A document of another organisation gets a 404, even when the user belongs to both.
- Confirm an upload only after the file and its record are saved.
- Do not use synchronous file calls in request handlers. They block every other user.
- Use made-up data only. Never commit a secret or a real client's data.

## Scope

- Build only what the task asks for. Ask before you add a package or a feature.
- Do not change unrelated code.
- Out of scope: real sign-in, branding, deployment, monitoring, and scaling.

## Tests

- Each access rule has a test that sends a request to the server. Remove the check once, and see the test fail, before you trust the test.
- For a bug, write the failing test first.
- Work is finished only when `pnpm check` passes. If a check fails or you skip one, say so.

## Code

- Node runs the server's TypeScript without a build, so imports end in `.ts`.
- `server/app.ts` builds the server and `server/main.ts` starts it, so tests can use the server without a port.
- Write a comment only to explain why.

## Git

- Each change is one small branch and one pull request, with Conventional Commits.
- A person reviews and merges. An agent never merges its own work.
- Do not add an agent as a co-author.
