# Decisions

What was chosen, what was left out, and which mistakes were caught. The rules for AI agents are in [AGENTS.md](../AGENTS.md).

## Main trade-off

The records are in SQLite and the files are on the local disk. A reviewer can run the app with two commands, with no account, container, or cloud service. The cost is that the app can run on one server only.

Production needs Postgres and private object storage, such as S3. Only `server/files.ts` reads and writes the document files, so another store changes little outside that file. The database change is larger: Postgres clients are asynchronous, so each query changes too.

## Choices

| Choice                                           | Reason                                                                                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| The organisation is in the URL                   | Each request names its organisation, so two browser tabs cannot mix them up.                                                    |
| One check runs before every document route       | A new route cannot forget it. Each query also includes the organisation, as a second barrier.                                   |
| 404 for a document of another organisation       | The answer does not show that the document exists. A Viewer who uploads gets a 403, because they already know the organisation. |
| The file is saved first and the record last      | A listed document always has its file. The user sees "success" only after both are saved.                                       |
| The file streams to disk                         | A large upload does not block other users or fill the memory.                                                                   |
| The request body is the file itself              | One file for each request needs no form, so it needs no form package.                                                           |
| The server checks the content, not only the name | A renamed file is refused. This is not a virus scan.                                                                            |
| Three demo users with different roles            | With one user, a server that ignores who is asking could pass every test.                                                       |
| gitleaks is installed directly in CI             | It needs no licence key or token, and the job checks the download against a fixed checksum.                                     |

## Left out

| Left out                | Why, and what production needs                                                                                                                 |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Real sign-in            | Anyone can choose a demo user, so the app listens on this computer only. Production needs single sign-on in place of `server/demo-sign-in.ts`. |
| Row-level security      | SQLite does not have it. In Postgres, it protects the data even when a query forgets the organisation.                                         |
| Virus scan              | It needs another service. Production holds each file back until the scan passes.                                                               |
| Audit log               | It is not needed to show the access rules. Production needs a record of each upload, download, and refusal.                                    |
| Clean-up of lost files  | A crash between the two saves can leave a file with no record. Nobody can see it, but it uses space.                                           |
| Automated browser tests | The access rules are on the server, so the tests are there. The page was checked by hand in Chrome.                                            |

## How the AI agent was controlled

1. The rules in `AGENTS.md` were written before the access and upload code.
2. Each change was one small pull request. A person merged each one, and the agent never did.
3. CI runs the same checks on every change, and also scans the full history for secrets.
4. Each access rule was proved: its check was removed in a copy of the code, and a test had to fail.

## Mistakes that were caught

| Mistake                                                                                      | Caught by                                         | Change                                                                                         |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| A large ZIP got "larger than 10 MB", but no ZIP is allowed.                                  | A person who used the app                         | The type is checked before the size.                                                           |
| A wrong file type got "Choose a PDF...", which did not say what was wrong.                   | A person who used the app                         | Each message gives the reason first. The tests now check the reason, and not only the refusal. |
| The first plan had one demo user. A server that ignores who is asking could pass every test. | A person's question about sign-in                 | Three demo users with different roles, and tests for each one.                                 |
| A good upload could show as failed when only the list refresh failed.                        | The agent's own review                            | The refresh no longer changes the result of the upload.                                        |
| A speed test showed that synchronous writes block nobody, which is wrong.                    | The agent: the result was equal to an idle server | The test was repeated with a known 50 ms block, to prove that it can see one.                  |
