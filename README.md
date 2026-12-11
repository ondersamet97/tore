<p align="center"><img src="docs/images/banner.png" alt="töre: an auditable medium for your AI" width="100%"></p>

<p align="center">
  <a href="https://ondersamet97.github.io/en/"><b>Website</b></a> ·
  <a href="https://ondersamet97.github.io/">Türkçe</a> ·
  <a href="https://doi.org/10.5281/zenodo.24801140">Paper</a> ·
  <a href="CHANGELOG.md">Change log</a> ·
  <a href="https://www.linkedin.com/company/tore-app/">LinkedIn</a>
</p>

<p align="center">
  <img alt="version 0.20.0" src="https://img.shields.io/badge/version-0.20.0-EBAA2D?labelColor=0E1D38">
  <img alt="status: preview" src="https://img.shields.io/badge/status-preview-3ACED7?labelColor=0E1D38">
  <img alt="licence: AGPL-3.0-only" src="https://img.shields.io/badge/licence-AGPL--3.0--only-F5F1E8?labelColor=0E1D38">
  <img alt="runs locally on macOS" src="https://img.shields.io/badge/runs-locally%20·%20macOS-3EC87D?labelColor=0E1D38">
</p>

**töre** (Turkish for "customary law") is an auditable medium for your AI: a memory protected against disinformation. Every piece of information comes with its source, its quote, who approved it and whether anyone disputes it. töre does not promise that information is always right. It promises that you can check it.

<table><tr>
<td><img src="docs/images/kart-kaynak.png" alt="source: every claim links to where it came from" width="100%"></td>
<td><img src="docs/images/kart-onay.png" alt="approval: every record says who approved it" width="100%"></td>
<td><img src="docs/images/kart-itiraz.png" alt="objection: every dispute stays visible" width="100%"></td>
</tr></table>

## Now

A closed, invite-only, free trial has been running since 8 December 2026, with Turkish speakers first. Results are published on 15 December.

## What works today (0.20.0)

- **Your own notebook.** Import conversations from ChatGPT, Claude or Codex on your own computer. töre proposes decisions, opinions and open questions, each tied to a quote. Nothing counts until you confirm it.
- **töre MCP (preview).** A connected AI tool reads only the topics you opened and leaves proposals in an inbox. A proposal without a quote and a source is refused. [docs/MCP.md](docs/MCP.md)
- **An open record format,** `tore.context/1`. [docs/MCP-STRUCTURED-OUTPUT.md](docs/MCP-STRUCTURED-OUTPUT.md)
- **[töre for Claude Code](https://github.com/ondersamet97/tore-claude-plugin).** Continue from a topic and leave proposals.

Release `0.20.0` packages `tore-server 0.20.0`, `tore-core 0.7.0`, and `tore-local-reader 0.16.0`; internal components bump versions only when their own contract changes.

## Principles

- **Three voices stay apart.** The source's words, your words and the AI's suggestion each have their own label.
- **Silence is not consent.** An AI suggestion stays unadopted until you adopt it.
- **Local by default.** The server listens only on your own computer.
- **No race for attention.** No notifications, no streaks, no endless feed.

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
## Data and limits

töre is a single-user preview: no cloud sync, no hosted service. Records are statements you reviewed, not verified truths. This repository holds source code and synthetic examples only. Details: [known limitations](docs/PREVIEW-LIMITATIONS.md), [architecture](docs/PREVIEW-ARCHITECTURE.md), [record contract](docs/RECORDS-CONTRACT.md).

## Licence

Code: [AGPL-3.0-only](LICENSE), with a [commercial licence](COMMERCIAL-LICENSE.md) for closed products. Shared information: CC BY-NC 4.0, with a commercial licence for organisations. Research preprints: CC BY 4.0. Third-party licences: [NOTICE.md](NOTICE.md).

## Contact

[töre on LinkedIn](https://www.linkedin.com/company/tore-app/) or the [contact page](https://ondersamet97.github.io/kim.html).
