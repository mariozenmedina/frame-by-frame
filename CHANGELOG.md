# Changelog

All notable changes to `@frame-by-frame/core` will be documented in this file.

The project follows [Semantic Versioning](https://semver.org/). Release entries are curated by a maintainer from merged pull requests; commit history is not used as a substitute for user-facing release notes.

## [Unreleased]

## [1.0.1] - 2026-12-19

### Fixed

- Fixed a transparent first frame in the opt-in canvas renderer on WebKit for Linux.
  The internal video stays connected to the canvas document, invisible and inert, until
  teardown. The renderer leaves application-supplied decoder placement and styling unchanged.
- The public API and video-only entry remain unchanged. No migration is required from 1.0.0.

### Validation

- The [full Ubuntu run](https://github.com/mariozenmedina/frame-by-frame/actions/runs/50435505940)
  passed 90/90 checks across Chromium, Firefox and WebKit with Playwright 1.62.1 and 1.66.0.
  All six runs verified the first frame, the resized canvas and decoder removal.

### Thanks

- [googio](https://github.com/mariozenmedina/frame-by-frame/issues/27#issuecomment-7817008429)
  reproduced the canvas failure on Ubuntu under WSL2.
- [easedai](https://github.com/mariozenmedina/frame-by-frame/issues/27#issuecomment-7851951626)
  tested Debian and repeated the 1.0.0 suite across both virtualized environments.
- [brunombe](https://github.com/mariozenmedina/frame-by-frame/issues/27#issuecomment-7856074646)
  traced the WebKit launch failure on native Fedora to missing system libraries.

## [1.0.0] - 2026-12-17

The first stable release retains the public API introduced in `1.0.0-rc.1` and includes the
corrections below. See the [release notes](docs/releases/v1.0.0.md) for installation and the
maintainer's decision to publish with the remaining manual validation explicitly pending.

### Fixed

- Preserve the last successful canvas frame while a seek, media replacement, or responsive bitmap
  resize is pending.
- Avoid destructive visible-canvas clears, stage backing-resolution changes, and use only bounded,
  lifecycle-owned animation-frame retries for pending presentation.
- Settle cancelled full-preload readiness without starting fallback downloads or retaining
  unowned object URLs, including shared-download and synchronous callback races.
- Settle pending canvas readiness when the decoder fails or the binding is disabled.
- Preserve media sources, downloads and pending readiness across seek-only/video-property
  configuration changes and visibility restoration.

### Performance

- Avoid building controller state snapshots for scroll and media events with no subscribers.
  Deterministic operation-count tests cover the reduction; no device FPS gain is claimed.

### Documentation

- Clarify that full preload owns encoded bytes rather than decoded frames and may be unsuitable for
  memory-constrained mobile startup.
- Add the integrated tutorial, API documentation, searchable recipes, licensed video demos and
  optional offline site saving, preserving the original visual identity.
- Use progressive loading and viewport preparation in the documentation stories. Core loading
  defaults remain unchanged; the site and offline worker are not included in the npm package.

### Maintenance

- Patch development-tool vulnerabilities and add recurring full-dependency audits.
- Update the build, lint, test and package-validation tools without adding runtime dependencies.

### Validation boundary

- The maintainer authorized stable publication in [#48](https://github.com/mariozenmedina/frame-by-frame/issues/48).
  Mobile startup and clip transitions, the manual application/asset supplement and supplementary
  Linux evidence remain pending. Historical browser results retain their recorded version and
  platform boundaries; this release does not add new browser-validation claims.

## [1.0.0-rc.1] - 2026-07-20

The first public release candidate freezes the intended version 1 core API for integration and packaging feedback. See the [candidate release notes](docs/releases/v1.0.0-rc.1.md) for installation, package entries, compatibility evidence, and known limitations.

### Added

- Deterministic pixel and normalized-progress timelines with forward, reverse, multi-clip, and global or per-segment easing.
- Framework-independent controllers for vertical, horizontal, and simultaneous scroll sources.
- Native video rendering with bounded latest-value-wins seeking and aggregate readiness.
- Native, full-file, manual, first-use, and viewport-triggered media loading policies.
- Ordered responsive overrides, reduced-motion behavior, and complete lifecycle cleanup.
- Opt-in video-backed 2D canvas rendering through a separate package entry.
- SSR-safe ESM entries, public TypeScript contracts, and a dependency-free runtime.

### Documentation

- API references, integration recipes, operational guides, troubleshooting, public architecture decisions, and a traceable version 1 acceptance matrix.

### Quality

- Required Node.js 22 and 24 gates for formatting, documentation, linting, types, deterministic behavior, coverage, builds, package entries, bundle budgets, dependency review, and CodeQL.
- An operator-only Chromium, Firefox, and WebKit validation suite with repository-owned media fixtures and platform-qualified result reporting.

### Known limitations

- Native media seeking and frame presentation remain subject to browser decoder, codec, asset-hosting, and device behavior; the package does not promise frame-exact presentation for every media pipeline.
- Browser evidence is qualified by the exact tested platforms in the [validation record](docs/browser-validation-results.md), and the release candidate does not claim universal Safari or WebKit compatibility.
- The package is ESM-only and requires an ESM-capable runtime or bundler.

[Unreleased]: https://github.com/mariozenmedina/frame-by-frame/compare/v1.0.1...HEAD
[1.0.1]: https://github.com/mariozenmedina/frame-by-frame/releases/tag/v1.0.1
[1.0.0]: https://github.com/mariozenmedina/frame-by-frame/releases/tag/v1.0.0
[1.0.0-rc.1]: https://github.com/mariozenmedina/frame-by-frame/releases/tag/v1.0.0-rc.1
