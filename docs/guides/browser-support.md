# Browser support and operator validation

The package has not published a browser support matrix yet. The build targets ES2022 and the repository's browserslist uses `baseline widely available`, but a stable support claim waits for recorded results from real browsers, codecs, media assets, scrolling, and frame presentation.

## Runtime capabilities

| Capability                       | When it is needed                                   | Package behavior or boundary                        |
| -------------------------------- | --------------------------------------------------- | --------------------------------------------------- |
| `requestAnimationFrame`          | Every mounted controller                            | Required for coalesced scroll updates               |
| `matchMedia`                     | Reduced motion and responsive breakpoints           | Required by mounted environment observation         |
| `ResizeObserver`                 | Automatic custom-source and target resize response  | Optional; application code may call `refresh()`     |
| `requestVideoFrameCallback`      | Native frame-presentation observation               | Optional; media events provide an approximation     |
| `IntersectionObserver`           | `target-near-viewport` loading                      | Required only for that trigger                      |
| `fetch`, `Blob`, and object URLs | `preload: 'full'`                                   | Required only for package-managed full-file preload |
| Canvas 2D                        | A canvas binding from `@frame-by-frame/core/canvas` | Required only by the opt-in canvas renderer         |

Node.js 22.18+ and 24.11+ are repository tooling environments, not browser runtime claims.

## Evidence boundaries

Node-based tests cover deterministic mapping, configuration, scheduling, ownership, loading state, rendering decisions, public types, package entries, and error paths with structural browser fakes. They intentionally do not claim real codec, decoder, networking, layout, intersection, or composed-frame behavior.

The Playwright suite uses the real built package, a local dependency-free server with byte-range support, and repository-owned WebM/MP4 fixtures. It runs the portable scenarios in Chromium, Firefox, and WebKit, with explicit platform annotations where the bundled browser cannot provide equivalent media behavior. Operators can run it locally or manually dispatch the Ubuntu workflow. It remains outside `pnpm check`, automatic CI and required checks.

[Playwright documents](https://playwright.dev/docs/browsers#webkit) substantial operating-system
differences in media codecs and recommends WebKit on macOS for video playback closest to Safari. On
Windows, the suite therefore skips only five WebKit cases that require native seeking and
presentation, video-to-canvas pixels, or object-URL playback. The other nine WebKit cases still
exercise metadata, loading policy, clip replacement, responsiveness, reduced motion, and lifecycle
behavior.

The recorded baseline combines full Chromium and Firefox passes on Windows with a full 14-scenario
WebKit pass on macOS 14.6.1 Intel. That WebKit run used Playwright's frozen macOS 14 build 2251, so
it validates the pinned environment rather than branded Safari, current WebKit, Apple silicon, or
every macOS version. See the [exact validation record](../browser-validation-results.md).

On the 1.0.0 revision, [two virtualized Linux environments](../browser-validation-results.md#supplementary-linux-runs)
passed Chromium and Firefox but failed the initial WebKit canvas pixel check. Version 1.0.1
keeps its internal decoder connected to the document. The [full hosted Ubuntu runs](../browser-validation-results.md#hosted-ubuntu-24045--canvas-fix-verified)
passed on both Playwright toolchains. See [#27](https://github.com/mariozenmedina/frame-by-frame/issues/27) for the investigation.

No browser result is implied by linting, type checking, building, or collecting these files.

## Operator runbook

### Ubuntu canvas diagnostics

1. Open [Ubuntu canvas diagnostics](https://github.com/mariozenmedina/frame-by-frame/actions/workflows/ubuntu-canvas.yml)
   in GitHub Actions, choose **Run workflow** and leave the branch set to `main`.
2. Keep `verify-fix` and `webkit-canvas` for issue #27. Both jobs build the **selected source**
   and run its renderer test and native probe. One job uses the dependency manifests from
   [d410e2d](https://github.com/mariozenmedina/frame-by-frame/commit/d410e2d14e10722dee5d0b63984972ab78294a5c)
   with Playwright 1.62.1. The other uses the selected commit's locked dependencies.
3. Start the run. Compare each job's tested commit, browser builds and pixel counts in the
   run summary. Download each revision's artifact within seven days for the environment,
   installation log, test output, HTML report, native samples and any failure traces.

Look for `Canvas renderer verified` in both logs. The test checks the visually hidden decoder,
non-transparent pixels on initial draw and after resizing, and removal during destruction.
Detached native controls may still report zero pixels. For a historical comparison, `compare`
runs the original 1.0.0 reproduction alongside the selected commit. Use `v1.0.0-diagnostics`
or `selected-ref` to run one revision, or `full` for all three browser projects.

The probe draws the MP4 and WebM fixtures directly into fresh canvases. Each paused video
is tested outside the DOM and attached to the page. Samples are taken at `loadeddata`,
after seeking to 0.5 seconds and after seeking back to zero, with a second draw 250 ms
after each event. A zero count means a fully transparent bitmap. An error means the
measurement was unavailable. Check `test-results/**/native-canvas.json` for details.
The probe records observations even if the renderer passes. The renderer assertion still
determines whether the first frame meets the test requirement.

Look for `Canvas diagnostics` in `playwright.log` after a pixel failure. If setup or browser
launch fails first, report that step separately. Record the run URL, tested commit, browser
revisions and counts. A hosted Ubuntu runner provides separate evidence from native Fedora,
Docker on WSL2 and the Debian VM.

### Manual local server

Run `pnpm dev` from the library root to build the current library and serve the
integrated tutorial and documentation. No sibling checkout is needed. Open the URL
printed by Vite; use its network address to check a phone on the same LAN. The server
binds to all network interfaces for that operator workflow. For library edits, run
`pnpm build:watch` in a second terminal and reload after a rebuild. Restart `pnpm dev`
after editing site templates or documentation. The launcher never opens a browser.
See the [site guide](documentation-site.md) for static builds and offline validation.

Run `pnpm dev:fixture` to build the library and serve the existing browser fixture at
`http://127.0.0.1:4173`. This command does not open a browser or run Playwright.
The fixture is a test harness, not a production application; its small synthetic
videos do not establish performance with production assets.

Open the URL yourself and activate a scenario in the browser console:

```js
await window.frameByFrameFixture.setup('document');
await window.frameByFrameFixture.ready();
```

Scroll the page to exercise the video. For source changes, run `pnpm build:watch`
in a second terminal and reload the page, then activate the scenario again.
Stop the server with Ctrl+C before running `pnpm test:browser`, which uses the same port.

### Automated suite

From a clean checkout of the commit being validated:

```sh
pnpm install
pnpm exec playwright install chromium firefox webkit
pnpm test:browser
```

The last command builds the package, starts the local fixture server, and runs every configured browser project. It does not contact an application server or external media host. Failure artifacts are written to ignored `test-results/` and `playwright-report/` directories.

To repeat one browser while investigating a failure:

```sh
pnpm build
pnpm exec playwright test --config playwright.config.ts --project=chromium
```

Replace `chromium` with `firefox` or `webkit`. Do not treat a focused pass as completion of a new
three-browser matrix. On Windows, an expected complete local command reports 37 passes and five
annotated WebKit skips; record it as partial evidence. Run the equivalent committed suite with the
WebKit project on macOS to exercise those five cases:

```sh
pnpm build
pnpm exec playwright test --config playwright.config.ts --project=webkit
```

The automated baseline is complete only when the full Chromium and Firefox projects pass and the
full WebKit project passes on macOS against the same package, suite, fixtures, and server source.

Record the commit, operating system, Playwright version, browser projects, command, results, and relevant artifact paths in [browser validation results](../browser-validation-results.md). Report a failure with the first package error, failed assertion, browser project, trace path, and sanitized console output.

If the initial canvas pixel check fails, include the terminal line starting with
`Canvas diagnostics`. It compares non-transparent pixel counts in the corner and full bitmap
before and immediately after `refresh()`. The `nativeCopy` probe uses a fresh detached video
with the same source and draws at native size on `loadeddata`. Its timing and geometry differ
from the controller's, so the comparison is diagnostic only. The original assertion still fails.

## Automated browser scenarios

The operator suite covers:

- default-document vertical scrolling;
- custom-element horizontal scrolling;
- simultaneous independent axes;
- real native media selection, metadata, readiness, seeking, and multi-clip switching;
- manual, first-use, and viewport-triggered loading;
- full-file preload progress, object URL revocation, and in-flight abort cleanup;
- responsive media replacement and reduced-motion behavior;
- canvas decoding, drawing, pixel access, and bitmap resize;
- disable, enable, unload, reload, destroy, and scroll-listener cleanup.

SSR-safe built imports remain covered by `pnpm test:package`, which runs in Node without a DOM.

## Manual supplement

Playwright does not provide one portable way to force a real hidden-document lifecycle across all three browser engines. The operator must therefore switch the fixture tab or window into and out of the background in each target browser and confirm suspension plus a synchronized `visibility` refresh on return.

Before release, also validate the actual application bundler and representative production assets, codecs, CORS policy, range delivery, network conditions, and device constraints. Passing the repository fixtures cannot guarantee another encoding or host configuration.

The automated fixture baseline is recorded, while the manual supplement and representative
application, asset-hosting, and device evidence remain release concerns. Keep browser compatibility
claims qualified and track the release-level state in the
[version 1 acceptance matrix](../v1-acceptance.md).
