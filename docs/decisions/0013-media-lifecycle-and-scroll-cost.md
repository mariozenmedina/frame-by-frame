# ADR 0013: Preserve media work and avoid unobserved scroll snapshots

- Status: Proposed
- Date: 2026-12-07
- Related: [Issue #37](https://github.com/mariozenmedina/frame-by-frame/issues/37)

## Context

The operator reports stalls both within a clip and across clip boundaries. The current
single-decoder design cannot establish whether encoding, native seeking, canvas copying,
source replacement, or application work dominates those stalls without device measurements.
The v1 API remains frozen, and agents do not run browser tests.

The code audit identified independently reproducible defects and unnecessary work:

- An aborted full preload can fall through to the next source after its owner has released it.
- A released owner can remain blocked on a download that another owner still needs.
- A response finishing after its final release can create an unowned object URL.
- Canvas readiness can remain pending after a decoder error while awaiting the first draw.
- Changing only seek tolerance or video flags reloads the source and discards cached assets.
- Resuming a hidden document can restart an already loading source.
- Media events and scroll updates construct complete controller snapshots without subscribers.

## Decision

Keep the existing timeline mapping, one decoder per binding, one seek in flight, and latest
pending destination. Correct lifecycle ownership and remove unnecessary work before changing
the rendering strategy.

Each full-preload preparation has its own cancellation state and readiness settlement,
independent of the shared request. Releasing an owner stops fallback attempts and invalidates
its readiness generation immediately. Remaining owners keep their shared request. The asset
cache checks cancellation after asynchronous response/body boundaries before creating a URL.

Canvas propagates terminal decoder errors to pending first-draw callers and cancels retries.
Reduced-motion disable releases those callers so readiness can follow the disabled generation.
Neither transition clears an already retained bitmap.

Responsive updates compare clips and loading policy separately from seek tolerance and video
flags. With unchanged media resources, update settings in place and retain the source, asset
references, observer, pending seek, and readiness callers. An in-flight source also survives
document suspension and restoration. Actual clip or loading-policy changes still replace media.

Construct scroll and media event snapshots only when the corresponding event has listeners.
Preserve synchronous delivery and detached, immutable snapshots for subscribers. Do not cache
one snapshot across different media events: those events can describe different states within
one scroll pass, and listeners may make reentrant controller calls.

## Consequences

- Public types, event payloads, entry points, defaults, and bundle budgets stay unchanged.
- In the deterministic ten-binding scenario, an unobserved scroll pass reads renderer state
  zero times instead of 120. One `update` subscriber requires ten reads for one aggregate snapshot.
  These are operation counts, not FPS or device-latency measurements.
- Subscribers to per-binding `frame` or `seekrequest` still pay for complete event snapshots.
- Full preload still owns encoded bytes, waits for complete downloads, and can be expensive on mobile.
- A different clip still replaces the source on the same decoder. This change does not claim
  seamless transitions or eliminate arbitrary-seek latency.
- Browser, production-asset, and physical-device results remain pending with the operator.

## Deferred alternatives and evidence needed

Follow the [performance investigation procedure](../guides/performance.md#investigate-scrubbing-and-clip-transitions)
before choosing a new rendering strategy. Record the actual consumer configuration and asset
metadata; compare frame snapping, native video, and canvas at a bounded pixel ratio; then isolate
source replacement from an already pending seek.

If a settled-boundary comparison isolates an additional source-switch stall, propose a bounded
adjacent-decoder design for canvas: retain the visible decoder until the adjacent decoder has a
drawable frame, limit owned decoders and bytes, and explicitly cancel preparation on reversal,
replacement, suspension, unload, disable, and destroy. Define source errors and readiness before
implementation. Native supplied-video identity must remain stable.

Decoder-aware smoothing would trade visual continuity for input latency and needs explicit
convergence and jump limits. Image sequences or WebCodecs would introduce new asset, decoding,
and memory ownership contracts. Each alternative requires its own decision and operator evidence;
none is enabled by this hardening change.
