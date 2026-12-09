# ADR 0014: Integrated documentation and application-owned offline media

- Status: Accepted for implementation; operator browser validation pending
- Date: 2026-12-07
- Tracking: [issue #44](https://github.com/mariozenmedina/frame-by-frame/issues/44)

## Context

The maintainer requested a complete tutorial and documentation site, downloadable licensed media,
optional offline availability, and GitHub Pages hosting. A sibling-only Vue example could not be
built from a clean repository checkout and used an old packed dependency. Native `preload: 'auto'`
also did not guarantee that already visited media remained available after its server stopped.

## Decision

Keep the core API and resource-ownership defaults unchanged. The library's existing full preload
owns complete encoded files until the last consumer releases them. Persistent storage belongs to
the application, with explicit save/remove controls and a scoped service worker that supports
single byte ranges from complete cached files. It never caches arbitrary user URLs or all decoded
frames. Browser quota and eviction remain explicit limitations.

Add a framework-independent static site under `site/`, built with development-only Vite and Marked.
Render the existing Markdown as the documentation source of truth; add a playground that imports
the current library build. Use short CC BY film excerpts, documented transformations and hashes,
and a 32 MiB total site budget. The npm artifact remains `dist/` only.

This supersedes ADR 0010's decision to defer a documentation site. It does not supersede the
operator-only browser-validation policy, v1 API freeze, or release process. Publishing the site
does not merge the core performance PR or release a new package version.

## Consequences

A clean checkout can run the tutorial with `pnpm dev`. The static site works below a project path
on GitHub Pages. Node tests validate byte-range semantics, and build checks verify links, asset
digests and budgets. Codec rendering, service-worker lifecycle, offline storage and mobile UX
still require the operator's real-browser validation. New application-owned storage is limited
to this site's namespace and can be removed without clearing other origin storage.
