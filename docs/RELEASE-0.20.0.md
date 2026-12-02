# töre 0.20.0 — The shared network on one phone screen, Literata on every page

Released 2026-12-02. See the 0.20.0 entry in [CHANGELOG.md](../CHANGELOG.md).

## What changed

- **`tore-server ag` starts the shared network on its own.** It runs with no private archive, no local token and no private routes. Off loopback it still requires an explicit HTTPS origin and TLS files.
- **A one-screen feed for a phone.** The shared network's home page `/` is a single screen in the look of the töre site. The full app stays at `/ag`.
- **Username and password.** The account key is derived on the phone from the username and password, so the same account opens on any device and the browser can save it. The server still sees only signatures. The key no longer depends on the server's address, so an account survives a move.
- **A display name at sign-up.** It can be a real name or a nickname; the username is used only to sign in and nobody sees it.
- **Question of the day and yes/no decks.** The founder can pin a post as the question of the day and write decks of up to 30 statements; members swipe yes or no. Choices are signed and can be changed, and the earlier choice is kept.
- **Only percentages.** Members see the group's percentages, from five answers on. The number of answers is not sent, and no other member is named.
- **The founder can reset a forgotten password.** The founder makes a one-time link that carries the private half of a new recovery key. The member picks a new username and password and keeps the same account, posts and choices. Nobody sees any password. A link works once, and a new link replaces the old one.
- **Fixes.** An invite survives a reload before sign-up. Expired invites no longer count towards the limit of 100. Signed events sent over HTTPS with HTTP/2 are no longer refused for a server-name mismatch.
- **Literata on every page.** The notebook's pages use Literata (SIL Open Font License 1.1), served by töre itself; no font is fetched from elsewhere.
- **A skip link on every page.** It appears when you press Tab and takes you past the menu to the page's content.
- **The MCP bundle is named `tore-mcp.mcpb`.**

## What it does not do

- The shared network is a prototype for an invite-only trial. This release does not open a public service.
- Choices are hidden from other members, not from the person who runs the server: the server's records show who chose what, and the sign-up page says so.
- Percentages from a few people are not a survey.
- The founder can reset a member's access but cannot read a password.
- The local notebook, its import, its reports and the MCP tools work as before; on their pages only the font and the skip link change.
- Nobody outside the project has used this version yet.

## Stored data

- The notebook file (`records-v1.json`) and the record model are unchanged.
- The shared network stores new kinds of signed events: decks, choices, the pinned question and recovery keys. A 0.19.0 server was not tested on a network folder written by 0.20.0.

## Licence

Unchanged: AGPL-3.0-only, with a separate commercial licence available from the owner. The Literata font is under the SIL Open Font License 1.1 (`licenses/fonts/`).

## Checks run on the release tree

| Command | Result |
|---|---|
| `cargo test --locked --manifest-path core/Cargo.toml` | 16 passed, 0 failed |
| `cargo test --locked --manifest-path server/Cargo.toml` | 193 passed, 0 failed, 1 ignored optional network probe |
| `node --test local-reader/tests/*.test.cjs` | 282 passed, 0 failed |
| `bash scripts/package-macos.sh` on macOS | built on one Mac; the binary holds both architectures, reports 0.20.0 and answers over stdio; the binary contains no home-folder path |

These results establish only the behaviours the tests exercise, on synthetic data. No model was invoked and no paid request was made. Not checked: the feed on a range of phones, the shared network under many members, a downloaded copy of the package on a second computer, and any platform other than macOS.
