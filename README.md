<h1 align="center">töre</h1>

<p align="center"><strong>An auditable medium.</strong></p>

<p align="center">
  töre is building a memory for AI that is protected against disinformation. Every piece of information<br>
  comes with its source, its quote, who approved it and its objection status.<br>
  <em>Planned: a closed, invite-only trial starts on 8 December 2026, with Turkish speakers first; results are published on 15 December.</em>
</p>

<p align="center">
  Today, töre is an open-source local notebook with an MCP server (preview). It keeps the decisions,<br>
  opinions and open questions from your AI conversations together with their sources. When a connected<br>
  AI proposes a decision, it must show a quote and a source; otherwise the proposal is rejected.
</p>

<p align="center">
  <a href="https://ondersamet97.github.io/en/">Website</a> ·
  <a href="https://ondersamet97.github.io/">Türkçe</a> ·
  <a href="CHANGELOG.md">Change log</a> ·
  <a href="https://www.linkedin.com/company/tore-app/">LinkedIn</a>
</p>

<p align="center">
  <img alt="Version 0.20.0" src="https://img.shields.io/badge/version-0.20.0-2b4eff">
  <img alt="Status: preview" src="https://img.shields.io/badge/status-preview-0f1115">
  <img alt="Licence: AGPL-3.0" src="https://img.shields.io/badge/licence-AGPL--3.0-0f1115">
  <img alt="Platform: macOS" src="https://img.shields.io/badge/platform-macOS-0f1115">
  <img alt="Runs locally" src="https://img.shields.io/badge/runs-locally-0f1115">
</p>

<p align="center">
  <img src="docs/images/phone-feed.png" alt="The töre closed-trial feed on a phone, Turkish interface, synthetic example: the pinned question of the day with two replies; a yes/no statement card; and the results page, which shows only the group's percentages" width="860">
</p>

> **Preview, not a finished product.** The interface is in English and Turkish, though some server-generated text is still Turkish only. It has been tested on macOS only. There is no installer: you build it from source, or run the macOS package described under Quick start, which is not notarized by Apple. Every screenshot here uses a synthetic example, not anyone's real notes.

## Where töre is going

- **A shared memory for AI that is protected against disinformation.** Every piece of information will come with its source, the quote from that source, who approved it and its objection status. töre does not promise that information is always right; it promises that you can check it.
- **A chain of trust.** At first the founder approves every record, and each record says so. Then each approved person will be able to bring in one more person and is responsible for them. Anyone who tries to mislead loses access, and their past contributions are checked again.
- **Free to read and to write.** Reading and adding information will always be free. Shared information will be published under CC BY-NC 4.0.
- **How töre pays for itself.** Institutions and individuals will pay for two things: a licence to use töre's public information in commercial work, and a review that can earn their own content the *tamga*, töre's seal of approval. Content that fails the review gets no tamga. Visibility is never sold.
- **Quarterly reports.** At the end of each quarter, töre will publish the number of members and how often they use it, with anonymized open data.
- **The plan.** First quarter: regular users besides the founder, writing in Turkish. Second: an important source for people who read Turkish content. Third: international contributors and users. Fourth: a global product.

<p align="center">
  <img src="docs/images/phone-join.png" alt="Synthetic example on a phone: the invite sign-up screen, which says what the trial is, and a post whose earlier version and the reason for the change stay visible" width="580">
</p>

## What works today (0.20.0)

- **The trial feed on your phone.** For the invite-only trial: a pinned question of the day, posts, and yes/no cards. Members see only the group's percentages, never who chose what.
- **Your own notebook.** Import conversations from ChatGPT, Claude or Codex on your own computer. töre proposes decisions, opinions and open questions, each tied to a quote; nothing counts until you confirm it, and every change keeps its earlier wording and the reason.
- **töre MCP (preview).** A connected AI tool reads only the topics you opened, cannot change your notebook, and leaves proposals in an inbox. A proposal without a quote and a source is refused. See [docs/MCP.md](docs/MCP.md).
- **An open record format** (`tore.context/1`), so other tools can read the same records. See [docs/MCP-STRUCTURED-OUTPUT.md](docs/MCP-STRUCTURED-OUTPUT.md).
- **[töre for Claude Code](https://github.com/ondersamet97/tore-claude-plugin).** Continue from a topic and leave proposals from Claude Code.

Every release and what changed in it are in the [change log](CHANGELOG.md).

## Principles

- **Three voices stay distinct.** The original quote, your own words and the AI's interpretation are kept apart and labelled.
- **Nothing becomes your view silently.** Silence is not consent. An AI suggestion starts unadopted and stays labelled as AI material.
- **Local by default.** The server binds to loopback on your own computer. Organising topics calls no language model and no paid service.
- **It does not compete for your attention.** No notifications, no streaks, no endless feed: one question a day, and you see only the group's percentages.

## Quick start

Requirements: Rust with edition 2024 support, Python 3 and Node.js 22.12 or newer (Node 26 or newer for the full test suite). The launchers are for macOS; other platforms have not been verified. Installing dependencies uses the network; it does not upload application data.

```sh
cd local-reader
npm ci --ignore-scripts
cd ..
bash scripts/build.sh
bash Başlat.command
```

`Başlat.command` is the everyday launcher. It keeps your data in `.demo-data` inside the checkout; despite the name, treat that folder as your real notebook and back it up.

The launcher opens a loopback URL that carries a local access token. Keep that URL private. Closing the browser tab does not stop the server; use the application's shutdown control or Ctrl-C in its terminal.

### Without building (macOS)

`scripts/package-macos.sh` produces two files that need no Rust, Node.js or Python on the computer that runs them: `tore-server`, one binary for Apple Silicon and Intel with the interface inside it, and `tore-mcp.mcpb`, an MCP bundle with the same binary. When a release carries them, they are on the [releases page](https://github.com/ondersamet97/tore/releases).

```sh
chmod +x tore-server
mkdir -p "$HOME/tore/archive" "$HOME/tore/data"
./tore-server --archive "$HOME/tore/archive" --data "$HOME/tore/data" --open
```

Both folders must be absolute paths without symbolic links. `--data` is your notebook: back it up. An AI tool that installs MCP bundles asks for the same data folder when you open the `.mcpb` file; any other MCP client can run `tore-server mcp --data <folder>` as described in [docs/MCP.md](docs/MCP.md).

The package is signed ad hoc only. It is not signed with a developer identity and not notarized by Apple, so macOS will refuse to open a downloaded copy until you allow it yourself under System Settings → Privacy & Security. It has been tried on macOS only, and not yet by anyone outside the project. If you would rather not run a binary you did not build, build from source as above.

Run the tests:

```sh
cargo test --locked --manifest-path core/Cargo.toml
cargo test --locked --manifest-path server/Cargo.toml
node --test local-reader/tests/*.test.cjs
```

## Data and privacy

- Private operations are protected by a session token and Host/Origin checks.
- Copying context to the clipboard is a separate, deliberate action. The destination service receives the text only if you paste and send it there; clipboard history and the destination's retention are outside töre's control.
- Optional connections to AI services exist but are experimental and are not needed for anything described above.
- töre has no tool that packages your conversations or notes as a dataset for research or model training.
- This repository contains source code and synthetic fixtures only. It contains no personal notebook, conversation or credential.

## Limitations

töre is a single-user preview. There is no multi-user isolation, cloud sync, hosted service or availability guarantee. Records are statements you reviewed, not verified truths. See [known limitations](docs/PREVIEW-LIMITATIONS.md).

## Documentation

| | |
|---|---|
| [Architecture and data flow](docs/PREVIEW-ARCHITECTURE.md) | How the local server, stores and pages fit together |
| [Record and API contract](docs/RECORDS-CONTRACT.md) | Record states, operations and storage rules |
| [Connected AI tool (MCP)](docs/MCP.md) | Opening one prepared context to Claude Desktop or Claude Code, read-only |
| [Known limitations](docs/PREVIEW-LIMITATIONS.md) | What this preview does not do |
| [Claude Code plugin](https://github.com/ondersamet97/tore-claude-plugin) | Continue from a topic and leave proposals from Claude Code |
| [0.16.0 release note](docs/RELEASE-0.16.0.md) | What changed and how it was checked |
| [Third-party notices](docs/THIRD-PARTY-NOTICES.md) | Licences of bundled and linked components |

## Releases

This repository is updated once per release. Every release and what changed in it are listed in the [change log](CHANGELOG.md).

## Licence

**Open source, with a commercial option.** töre is free software under the [GNU Affero General Public License v3](LICENSE) (AGPL-3.0-only). You may use, study, modify and share it; if you distribute it or run a modified version as a network service, you must offer your source under the same licence.

If those terms do not work for you, for example because you want to build töre into a closed product, a separate [commercial licence](COMMERCIAL-LICENSE.md) is available from the owner.

Third-party code keeps its own licences in `licenses/`, `vendor/` and `local-reader/vendor/`. Your conversations and notes are yours and are not covered by the software licence. Copyright notice and licence history: [NOTICE.md](NOTICE.md).

## Contact

töre is an independent open-source project. For questions, bug reports or a commercial-licence enquiry, write to [töre on LinkedIn](https://www.linkedin.com/company/tore-app/) or use the email address on the [contact page](https://ondersamet97.github.io/kim.html).
