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

## Data

The records are in `data/app.db` and the files are in `data/files/`. To start again with only the demo data, stop the app and delete the `data` folder.

## Develop

- `pnpm dev`: the server and the page, with live reload, at http://localhost:5173
- `pnpm check`: format, lint, types, and tests
