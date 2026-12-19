# Browser validation results

- **Windows and macOS baseline complete. Canvas fix verified on hosted Ubuntu. Manual supplement pending.**

## Windows and macOS baseline

- Dates: 2026-07-18
- Revisions:
  - Windows: `29e50eeaddae78e4ef75cd5708e3fefe0e2f9a95`
  - macOS: `9acad7c8af34a76671ffe0979be727979e7cbc6a`
- Operators:
  - Windows: Mário Veronesi Medina
  - macOS: [Dwayne Samuels](https://github.com/DwayneSamuels)
- Operating systems:
  - Windows Professional 25H2 (build 26200.8655, x64)
  - macOS 14.6.1 (build 23G93, Intel x86_64)
- Playwright: `1.61.1`

This record contains operator-observed evidence against a committed revision. Investigation runs with uncommitted harness changes are not release evidence.

Tooling updates do not extend this historical evidence to a new revision or browser build.
The current Playwright pin is recorded in `package.json`; operator validation with that version
remains separate from the results below.

The Windows revision is the browser-suite branch head; the macOS revision is its merge commit. The
only tree difference between them is this result document, so the package source, browser suite,
fixtures, and server under test are identical.

## Automated matrix

| Project  | Operating system | Scope                                               | Result  | Notes                                   |
| -------- | ---------------- | --------------------------------------------------- | ------- | --------------------------------------- |
| Chromium | Windows          | Full project                                        | Pass    | 14 passed; no failures or flaky results |
| Firefox  | Windows          | Full project                                        | Pass    | 14 passed; no failures or flaky results |
| WebKit   | Windows          | Nine cases outside native media presentation        | Partial | 9 passed; 5 annotated platform skips    |
| WebKit   | macOS            | Full project, including the five presentation cases | Pass    | 14 passed; no failures or flaky results |

The automated baseline is complete: Chromium and Firefox passed their full projects on Windows, and
WebKit passed its full project on macOS against the equivalent merged browser-suite source. The
Windows WebKit result remains partial platform evidence and is not presented as a WebKit pass.

The Windows run completed all 42 collected cases in 19.6 seconds with 37 passes, five skips, zero failures, and zero flaky results. The annotated WebKit skips cover the three native seek/presentation cases, video-to-canvas pixel drawing, and object-URL playback after full preload. Playwright's last-run status was `passed`; generated reports remain ignored and are not versioned.

## WebKit/macOS evidence

[Dwayne Samuels](https://github.com/DwayneSamuels) ran the full WebKit project with:

- Node.js `22.19.0`;
- pnpm `11.5.3`;
- Playwright `1.61.1`;
- WebKit build 2251 (`webkit_mac14_special-2251`).

The commands were:

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install webkit
pnpm build
pnpm exec playwright test --config playwright.config.ts --project=webkit
```

All 14 scenarios passed in 22.3 seconds with zero skips, failures, or flaky results. The run covered
media readiness and loading, source switching, full-preload object URLs, abort and destroy cleanup,
responsive media replacement, reduced motion, canvas resize and lifecycle, and vertical and
horizontal scroll mapping.

Playwright warned that macOS 14 uses a frozen WebKit build that no longer receives updates. The
result validates this pinned Playwright environment; it does not claim branded Safari coverage,
current WebKit coverage, Apple silicon coverage, or compatibility with every macOS version. No
generated browser artifacts were committed.

## Supplementary Linux runs

[easedai's report](https://github.com/mariozenmedina/frame-by-frame/issues/27#issuecomment-7851951626)
covers the signed `v1.0.0` revision `aac713642e9327fb253838aab17e0ae673b8aafc`. Both
environments ran `pnpm test:browser` with pnpm 11.5.3, Playwright 1.62.1, one worker and
zero retries. Counts are per environment, with zero skips and zero flaky results.

| Environment                   | Chromium 151.0.7922.34 (1234) | Firefox 153.0 (1538) | WebKit 26.5 (2336) | Total |
| ----------------------------- | ----------------------------- | -------------------- | ------------------ | ----- |
| Debian 12 E2B VM              | Pass 14/14                    | Pass 14/14           | Fail 13/14         | 41/42 |
| Ubuntu 24.04.4 Docker on WSL2 | Pass 14/14                    | Pass 14/14           | Fail 13/14         | 41/42 |

- Debian x86_64 used kernel `6.1.177+`, Node 22.23.4, offline Bookworm libraries, Mesa software
  drivers and `PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1`.
- Ubuntu x86_64 used host kernel `6.6.87.2-microsoft-standard-WSL2`, Node 24.18.1 and image
  `mcr.microsoft.com/playwright:v1.62.1-noble@sha256:dcc5531e97840b9b5e794f2814476b21571c5124a3fca2267d73041f56e7580e`.

In both runs, WebKit reached readiness in `draws and resizes the opt-in canvas renderer`.
The upper-left 20 × 20 sample returned zero non-transparent pixels for the 10-second poll
before any resize. The remaining 13 WebKit cases passed. The reporter retained traces,
screenshots and error contexts under
`test-results/responsive-canvas-lifecycl-90a1c--the-opt-in-canvas-renderer-webkit/`.
The report alone does not establish whether the entire bitmap was empty or identify a cause.

Earlier runs at `9acad7c8af34a76671ffe0979be727979e7cbc6a` with Playwright 1.61.1 reported
[39/42 in the Debian VM](https://github.com/mariozenmedina/frame-by-frame/issues/27#issuecomment-7817675277)
and [41/42 in Ubuntu Docker](https://github.com/mariozenmedina/frame-by-frame/issues/27#issuecomment-7817008429).
Both the library and browser builds changed between runs.

### Native Fedora 44 — WebKit launch blocked

[brunombe](https://github.com/mariozenmedina/frame-by-frame/issues/27#issuecomment-7856074646)
ran the focused WebKit command `bash scripts/fedora-27.sh` at
`d410e2d14e10722dee5d0b63984972ab78294a5c` on native Fedora 44 x86_64, kernel
`7.3.9-200.fc44.x86_64`, KDE Plasma 6.8.4 on Wayland, Node 22.23.4, pnpm 11.5.3 and
Playwright 1.62.1. The library build, attw and publint passed.

Playwright selected its Ubuntu 24.04 x64 fallback. WebKit could not launch because
`libicudata.so.74`, `libicui18n.so.74`, `libicuuc.so.74` and `libjpeg.so.8` were unavailable.
The canvas assertion and diagnostic probes never ran. Native Linux canvas behavior remains
unverified. Chromium and Firefox were outside the scope of this run.

### Hosted Ubuntu 24.04.5 — WebKit first frame failed

On 2026-12-19, the maintainer dispatched [run 50431571970](https://github.com/mariozenmedina/frame-by-frame/actions/runs/50431571970)
on GitHub Actions (x86_64, kernel `7.0.0-1018-aws`, Node 24.11.0, pnpm 11.5.3).
The job tested `d410e2d14e10722dee5d0b63984972ab78294a5c` with Playwright 1.62.1 and
WebKit build 2336. The single case, `draws and resizes the opt-in canvas renderer`,
failed the initial 10-second pixel check before resize (0/1 passed).

The [issue #27 measurements](https://github.com/mariozenmedina/frame-by-frame/issues/27#issuecomment-7859374201)
showed zero non-transparent pixels across the entire 198 × 118 canvas before and after
`refresh()`, despite two frame events in total. A separate detached video reached
`loadeddata` at ready state 4. Drawing the same MP4 directly at 160 × 90 also produced
zero non-transparent pixels. This isolated sample at load leaves timing, attachment
and codec differences unresolved. Other engines and the selected branch were untested.

### Hosted Ubuntu 24.04.5 — native video attachment

On 2026-12-19 the maintainer dispatched [run 50433334100](https://github.com/mariozenmedina/frame-by-frame/actions/runs/50433334100)
on Ubuntu 24.04.5 LTS x86_64 with Node 24.11.0 and pnpm 11.5.3. Each job recorded 24
native samples and failed the original renderer's 10-second first-frame check before resize.
The entire renderer bitmap remained transparent even after `refresh()`.

| Revision | Playwright | WebKit      | Detached MP4 / WebM | Attached MP4 / WebM |
| -------- | ---------- | ----------- | ------------------- | ------------------- |
| d410e2d  | 1.62.1     | 26.5 (2336) | 0 / 0               | 14,400 / 14,400     |
| 6610cdc  | 1.66.0     | 27.2 (2405) | 0 / 0               | 14,400 / 14,400     |

Counts are non-transparent pixels per native draw at 160 × 90. Each combination produced
the same count at load, at 0.5 seconds, on return to zero and 250 ms after each event.
All 48 samples reported ready state 4. The [issue #27 comparison](https://github.com/mariozenmedina/frame-by-frame/issues/27#issuecomment-7859598652)
used visible attached controls.

### Hosted Ubuntu 24.04.5 — canvas fix verified

On 2026-12-19, Mário Veronesi Medina ran the [focused WebKit verification](https://github.com/mariozenmedina/frame-by-frame/actions/runs/50434821373)
and [full suite](https://github.com/mariozenmedina/frame-by-frame/actions/runs/50435505940)
at `517cd05486d29e527c654c131597751535e90687`, the runtime included in 1.0.1.
The full jobs used Ubuntu 24.04.5 LTS x86_64, kernel `7.0.0-1020-azure`, Node 24.11.0
and pnpm 11.5.3. Each browser ran the 14 scenarios and the native canvas diagnostic.

| Playwright                                                                                           | Chromium             | Firefox      | WebKit      | Total      |
| ---------------------------------------------------------------------------------------------------- | -------------------- | ------------ | ----------- | ---------- |
| [1.62.1](https://github.com/mariozenmedina/frame-by-frame/actions/runs/50435505940/job/155619034222) | 151.0.7922.34 (1234) | 153.0 (1538) | 26.5 (2336) | Pass 45/45 |
| [1.66.0](https://github.com/mariozenmedina/frame-by-frame/actions/runs/50435505940/job/155619033957) | 160.0.8195.19 (1259) | 162.0 (1586) | 27.2 (2405) | Pass 45/45 |

All six combinations passed 15/15 with zero skips and retries. Each counted 400/400
non-transparent pixels in the sampled corner at 198 × 118 and after resize to 238 × 118.
Destroying the controller removed its decoder. Only WebKit still produced transparent
native draws with detached videos. [Issue #27 closed](https://github.com/mariozenmedina/frame-by-frame/issues/27#issuecomment-7859851781)
with the hosted Ubuntu evidence. Native Fedora remains unverified.

## Manual supplement

| Check                                                   | Result  | Notes |
| ------------------------------------------------------- | ------- | ----- |
| Chromium hidden-document suspension and restoration     | Not run |       |
| Firefox hidden-document suspension and restoration      | Not run |       |
| WebKit hidden-document suspension and restoration       | Not run |       |
| Actual application bundler and SSR integration          | Not run |       |
| Representative production media, CORS, and range server | Not run |       |
| Reduced-motion fallback remains understandable          | Not run |       |

## Recording a run

1. Add the tested revision, date, operator, exact operating system, architecture, Node.js, pnpm,
   Playwright, and browser build.
2. Keep native Linux, WSL, and container runs as separate environments.
3. Mark each automated row `Pass`, `Partial`, or `Fail`; include skips, the failed test, and artifact
   paths when applicable.
4. Complete the manual supplement without inferring one browser's result from another.
5. Preserve codec, CORS, network, or asset limitations in Notes rather than broadening the
   compatibility claim.
6. Update the [version 1 acceptance matrix](v1-acceptance.md) only after the corresponding evidence
   is complete.
