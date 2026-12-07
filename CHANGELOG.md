# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this
project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.1] - 2026-12-08

### `@rasbur/decoders`

#### Added

- A `funding` link in the package metadata, shown by `npm fund`.

## `@rasbur/mcp` [0.1.3] - 2026-12-08

### Added

- A `funding` link in the package metadata, shown by `npm fund`.

## [0.2.0] - 2026-12-05

Changes since the 0.1.3 release of `@rasbur/decoders`.

### `@rasbur/decoders`

#### Added

- Octal byte decoding for space- or comma-separated three-digit octal ASCII groups,
  registered as `Octal`. (#28, @ducanhnguyen223)
- An accuracy benchmark that runs a fixed case set through the pipeline and reports
  correct, wrong and missed results by category, available as `npm run benchmark`.

#### Changed

- `DecodePipeline` accepts an optional `DecodeRegistry` and defaults to the shared
  registry, so a caller can run a smaller decoder set without changing global state.
  `DecodeRegistry` is now exported. (#16, @ducanhnguyen223)

#### Fixed

- Decoded text in non-Latin scripts is scored by script share instead of ASCII share, so
  Base64 text in languages such as Japanese and Cyrillic is no longer rejected as
  unreadable. (#30, @ducanhnguyen223)
- 16 hexadecimal characters are identified as CRC-64 instead of the incorrect CRC16
  label, matching the reported 64-bit length. (#24, @bfs2021)
- The Caesar decoder rejects shifts whose words start with consonant clusters English does
  not use, so letter soup such as Atbash text is no longer returned as a decode.
  (#25, @IG-ABHINAV)
- Whitespace-separated hex is only treated as a hash when it forms at least four equal
  groups, so unrelated hex words no longer collapse into a digest length.
  (#29, @ducanhnguyen223)
- Canonical UUIDs are no longer identified as MD5 hashes. (#44, @henrivalle)
- Quoted-printable escapes are decoded as UTF-8 byte sequences, so text such as `caf=C3=A9`
  decodes to `café`. (#45, @henrivalle)
- Hex that decodes to printable text, such as hex of Base64, is decoded instead of being
  identified as a hash. (#47, @jay23606)

## `@rasbur/mcp` [0.1.2] - 2026-12-05

### Changed

- Depends on `@rasbur/decoders` 0.2.0, which brings the fixes above.

## `@rasbur/mcp` [0.1.1] - 2026-11-29

### Added

- Registry metadata (`server.json` and `mcpName`) so the server is listed on the official
  MCP Registry as `io.github.omanshchoudhary/rasbur`.
