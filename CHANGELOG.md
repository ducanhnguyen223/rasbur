# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this
project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - Unreleased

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

## `@rasbur/mcp` [0.1.1] - 2026-11-29

### Added

- Registry metadata (`server.json` and `mcpName`) so the server is listed on the official
  MCP Registry as `io.github.omanshchoudhary/rasbur`.
