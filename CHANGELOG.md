# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2027-01-01

### Added

- Initial `ios-sim-verify` CLI and installable agent skill (`SKILL.md`) for iOS Simulator verification.
- Commands: `doctor`, `list`, `boot`, `screenshot`, `logs`, `run`, `init`, and `cleanup`.
- Dependency-injected command runner around `xcrun simctl`, `xcodebuild`, and optional `maestro`.
- Project-local skill scaffolding via `init` using the Launch / Doctor / Drive / Evidence / Cleanup feature-map standard.

[Unreleased]: https://github.com/SyedMuhammedBilal/ios-sim-verify/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/SyedMuhammedBilal/ios-sim-verify/releases/tag/v0.1.0
