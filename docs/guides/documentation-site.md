# Documentation site

The repository includes a static documentation site and an interactive playground. `pnpm dev`
builds this checkout's library, generates HTML from the repository Markdown, and starts Vite.
It no longer depends on the separate local Vue example or its previously packed library version.

## Commands

```sh
pnpm install
pnpm dev
```

Open the printed local URL yourself (port 5174 by default, separate from the older Vue example).
The server also prints LAN addresses for operator phone
validation. It binds to `0.0.0.0`; use it only on an appropriate local network. Restart after editing
site templates or documentation. For core edits, `pnpm build:watch` in a second terminal rebuilds
the library; reload the demo after the build finishes.

```sh
pnpm check
pnpm check:site
pnpm preview:site
```

`check:site` checks byte-range handling in Node, builds all pages, checks local HTML links and
asset references, and verifies media and offline budgets. `preview:site` serves that production
build. Neither command opens or tests a browser. `pnpm dev:fixture` still serves the original
minimal Playwright fixture; it is separate from the tutorial.

## What is included

- The original tutorial's layered brand mark, dark/violet palette, floating navigation,
  timeline illustration, full-screen canvas stories, glass cards, and quick-start composition.
  The original stylesheet is retained in `site/brand.css`; documentation and playground styles
  extend it in `site/style.css`. Brand assets are local and included in offline saving.
- Three document-scroll stories reuse the same four licensed clips. They initialize near the
  viewport and suspend scroll updates when distant. They use native `preload: 'auto'` so the
  decoder can start before an entire file is downloaded, without eagerly fetching all four clips.
  The approaching story initializes immediately; its observer margin is one viewport height,
  including on narrow phones. The first poster loads eagerly while media prepares.
  Pixel timelines are measured per section;
  only a nearby story whose effective range changes is recreated after a layout resize.
- Five interactive configurations: one clip, a two-clip sequence, reverse time, horizontal scroll,
  and easing. Renderer, preload, density, and frame snapping can be changed independently.
- Native video with progressive loading by default in the playground, canvas at 1×, real 24 FPS snapping, lazy initialization
  near the examples, and no resize-driven recreation in the playground.
- Keyboard-accessible scroll region and range input, reduced-motion first-frame behavior,
  loading/error status, lifecycle controls, copyable configuration, and diagnostic time readouts.
- All repository API, recipe, guide, decision and release Markdown rendered as static HTML,
  with navigation, heading links, client-side search, and copy buttons.
- Short [attributed demo videos](demo-media.md) and optional [offline saving](offline.md).

The site labels its current build as development documentation. A published site does not publish
an npm release or establish browser compatibility. Source links identify the build's Git commit.
Instrumented demo readouts add work; turn off instrumentation in production if it is unnecessary.

## GitHub Pages

The build output is `dist-site/`, excluded from Git and npm. Assets and generated page links are
relative, so the site works at `https://mariozenmedina.github.io/frame-by-frame/` as well as localhost.
The entire site, including videos, must remain below 32 MiB. This is intentionally far below the
[GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).
Public repositories can use GitHub Pages on GitHub Free, subject to those service limits.

The Pages workflow builds the site from `main`, validates its artifact, and deploys using GitHub
Actions. A maintainer can also run it manually after the workflow reaches the default branch.
Pages must be configured with **GitHub Actions** as its source for that workflow. A separately
published preview can use the `gh-pages` branch while the source PR awaits operator validation.
Switching to the Actions workflow is a repository setting, not part of the npm release process.

## Operator validation before stable publication

Check desktop and the target phone: each scenario, both renderers, both scroll directions,
rapid boundary crossings, controls, resizing, reduced motion, keyboard navigation, and long
documentation tables. Verify the full-preload server-stop case and the saved-site offline
reload procedure. Confirm clips, attribution, search and deep links at the GitHub Pages subpath.
Record those results separately from passing Node/build checks.
