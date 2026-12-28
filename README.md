# Client documents

A small document portal: a user can switch organisation, see its documents, and upload where their role allows it.

## Run

You need Node 26 and pnpm.

```sh
pnpm install
pnpm start
```

Open http://localhost:4000.

## Try both roles

Choose a user in the banner at the top of the page. It stands in for real sign-in.

| User   | Organisation A | Organisation B |
| ------ | -------------- | -------------- |
| User A | Viewer         | no access      |
| User B | no access      | Uploader       |
| User C | Uploader       | Viewer         |

The page shows the upload form only to an Uploader. To see that the server also refuses, send an upload to Organisation B as User C, who is a Viewer there. The answer is `403 Forbidden`:

```sh
curl -i -X POST -H "cookie: demo_user=user-c" -H "content-type: application/octet-stream" --data-binary @README.md "http://localhost:4000/api/orgs/org-b/documents?name=test.pdf"
```

## Run the tests

- `pnpm test`: all tests
- `pnpm test upload documents`: the role and organisation rules
- `pnpm test restart`: uploads a document, kills the server, starts a new one, and compares every byte

## Data

The records are in `data/app.db` and the files are in `data/files/`. To start again with only the demo data, stop the app and delete the `data` folder.

## Develop

- `pnpm dev`: the server and the page, with live reload, at http://localhost:5173
- `pnpm check`: format, lint, types, and tests

## Decisions

[docs/decisions.md](docs/decisions.md) gives the main trade-off, what was left out and why, and the mistakes that were caught.
