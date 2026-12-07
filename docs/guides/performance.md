# Performance

`frame-by-frame` bounds scheduling work, but media decoding, transfer size, DOM layout, and canvas drawing remain application and browser costs. Measure the complete experience with production-like assets.

## Start with native video

Use the root video-only entry unless canvas-specific presentation is required. Native video avoids copying every presented frame into a 2D bitmap. The repository also verifies that canvas implementation code stays outside the root and explicit-video module graphs.

Current gzip budgets are enforced by `pnpm check:bundle`:

- root runtime graph: at most 30 KiB;
- incremental canvas graph: at most 8 KiB.

These are regression budgets, not transfer-size promises for a future published version.

## Loading and memory

- `metadata` is the default native hint and is a reasonable starting point.
- `full` fetches complete encoded assets into reference-counted blobs; it does not cache decoded
  frames. Use it only when deterministic byte availability is worth the transfer and memory cost,
  and do not treat it as a general mobile-smoothness setting.
- Viewport, manual, and first-use triggers defer work but may expose a wait at activation.
- Responsive replacement does not guarantee a smaller transfer if the previous asset was already loaded.
- Call `unload()` for deliberately dormant media and `destroy()` when the experience ends.

## Scroll and seek work

The controller uses passive scroll listeners and one pending `requestAnimationFrame` per canonical source. Rapid input keeps only the latest pending media target. A small `seek.timeEpsilon` suppresses meaningless duplicate seeks; increase it only when a coarser visual response is acceptable.

Avoid application listeners that perform layout writes on every `update`. When UI does not need controller state, do not mirror it into a reactive store.

Unobserved scroll and media events do not build aggregate controller snapshots. A subscribed
`frame` or `seekrequest` event still includes a complete snapshot, so subscribe only where needed
and remove diagnostic listeners after measurement. This avoids event-allocation overhead without
changing decoder speed or guaranteeing frame presentation.

## Canvas cost

Canvas bitmap memory and draw cost grow with width, height, and pixel ratio. Prefer a bounded
numeric `pixelRatio` over `'device'` on large surfaces when the visual difference is negligible.
Resize the CSS layout in application code, then call `refresh()` when automatic observation cannot
see the relevant change.

The canvas renderer retains its last successful bitmap during pending seeks and stages the next
decoded frame before replacing it. Media callbacks remain the primary presentation signal; a
bounded `requestAnimationFrame()` retry window only bridges pending-frame races. There is no
permanent canvas render loop, so application code should not add one merely to poll the same decoder
state.

## Measure the application

Profile with representative devices, assets, network conditions, scroll patterns, and surrounding application work. Inspect long tasks, layout, decoder behavior, memory, transferred bytes, and frame presentation. The repository uses deterministic operation-count tests rather than machine-specific timing or FPS thresholds; real-browser evidence remains a separate operator task.

## Investigate scrubbing and clip transitions

This procedure is for the operator and tracks
[issue #37](https://github.com/mariozenmedina/frame-by-frame/issues/37). Agent-run Node checks do
not complete it. Keep the same device, asset, scroll path, and network/cache conditions while
changing one variable per comparison.

1. Record the package commit, binding configuration, browser/device, codec/profile, dimensions,
   duration, frame rate, bitrate, and keyframe cadence. Record the deployed MIME, CORS, range, and
   cache behavior. Keep private or large production media outside the repository.
2. Compare frame snapping disabled and enabled with the asset's actual FPS. Keep `timeEpsilon`
   smaller than one frame interval so adjacent frames are not intentionally suppressed.
3. Compare native video and canvas with `pixelRatio: 1`, then the application's current ratio.
   Measure within one clip first, including reverse scroll and a final stop.
4. Capture `resolution.targetTime`, `appliedTime`, `presentedTime`, `seeking`, and load state using
   existing events/state. Correlate `seekrequest` and `frame` times and mark superseded targets;
   one presented frame per scroll target is not guaranteed. Diagnostic subscriptions themselves
   allocate snapshots, so also compare a run with them removed.
5. Cross each clip boundary once from a settled frame and once during a pending seek. Record
   `loadstart`, selected source, metadata/data readiness, and first presented frame for the new
   clip. Repeat with rapid direction changes at the boundary and distinguish cached and cold runs.
6. Exercise cancellation during a full download with multiple source candidates, two controllers
   sharing an asset, responsive seek-only changes, reduced-motion disable, and document hiding.
   Check that no released owner starts fallback work and that loading UI settles on terminal errors.

| Comparison                 | Record                                                 | Decision it informs                            |
| -------------------------- | ------------------------------------------------------ | ---------------------------------------------- |
| Same clip, snapping off/on | Seek count, target/presentation lag, final convergence | Redundant subframe seeks versus decoder limits |
| Native/video-backed canvas | Frame delivery and main-thread work                    | Cost of canvas copying                         |
| Canvas ratio 1/current     | Bitmap dimensions, memory, draw cost                   | Resolution budget                              |
| Settled/pending boundary   | Source changes and time to first new frame             | Independent source-replacement cost            |
| Cold/cached media          | Bytes, requests, load states                           | Delivery versus decode cost                    |

Treat these comparisons as pending until the operator records results for Chrome desktop and the
Samsung M54 consumer described in the issue. Frequent keyframes can improve random access but
increase transfer size; choose encoding from measured trade-offs. Full preload cannot substitute
for decoded-frame preparation. Adjacent decoders or smoothing remain separate design choices
after these measurements, as described in
[ADR 0013](../decisions/0013-media-lifecycle-and-scroll-cost.md).
