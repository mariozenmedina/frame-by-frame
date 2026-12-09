// Preserve the existing f2f-vue-example composition and its original brand assets.
const frameLayers = Array.from(
  { length: 8 },
  (_, index) => `<span style="--frame:${index + 1}"></span>`,
).join('');
const stage = (
  id,
  classes,
  clip,
  chapters,
) => `<section id="${id}" class="story ${classes}" data-story="${id}">
  <div class="story__sticky"><img class="story__poster" src="media/${clip}.jpg" alt="" loading="${id === 'timeline' ? 'eager' : 'lazy'}"${id === 'timeline' ? ' fetchpriority="high"' : ''}><canvas class="story__canvas" aria-label="Silent film excerpt controlled by page scrolling"></canvas><div class="story__scrim"></div>
    <div class="canvas-hud"><span>${id}</span><span>24 fps · canvas 1×</span><span data-story-status>Scroll to explore</span></div>
    <div class="canvas-progress" aria-hidden="true"><span></span></div>
  </div><div class="story__content">${chapters}</div></section>`;

export const tutorialOpening = `<section id="top" class="hero section-grid">
  <div class="hero__copy"><div class="hero__mark-wrap"><img src="brand/mark.png" alt="" width="332" height="362"></div>
    <p class="eyebrow">Scroll. Sync. Story.</p><h1>frame-<span>by</span>-frame</h1>
    <p class="hero__lead">Map scroll position to video time with a small, framework-agnostic TypeScript engine.</p>
    <div class="hero__badges" aria-label="Library characteristics"><span>TypeScript</span><span>Framework agnostic</span><span>Canvas opt-in</span></div>
    <div class="actions hero__actions"><a class="button primary" href="#timeline">Explore the timeline ↓</a><a class="button" href="docs/recipes/basic-axes.html">Read the documentation ↗</a></div>
  </div>
  <div class="hero__visual" aria-hidden="true"><div class="demo-window"><div class="demo-window__bar"><i></i><i></i><i></i><span>scroll-story.ts</span></div>
    <div class="frame-strip">${frameLayers}<img src="brand/mark.png" alt="" width="332" height="362"></div>
    <div class="timeline-ui"><div class="timeline-ui__track"><i></i><i></i><i></i><i></i><b></b></div><div class="timeline-ui__labels"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div><p>scroll progress</p></div>
  </div></div><a class="hero__scroll" href="#timeline"><span>Scroll to inspect</span><i>↓</i></a>
</section>
${stage(
  'timeline',
  'story--shared',
  'bunny-meadow',
  `<section class="chapter chapter--left"><article class="glass-card glass-card--wide">
  <p class="step-label"><span>01</span> One canvas, many clips</p><h2>Build a timeline.<br>Let scroll resolve the frame.</h2>
  <p>A binding joins one scroll axis, one presentation target, and any number of video clips. This canvas moves through four clips while the content remains ordinary HTML.</p>
  <div class="fact-row"><span><b>4</b> clips</span><span><b>1</b> canvas</span><span><b>24</b> source fps</span></div>
  <pre><code>segments: [
  { scroll: [start, quarter], clip: 'bunny-meadow', media: [0, 95 / 24] },
  { scroll: [quarter, half], clip: 'sintel-journey', media: [0, 95 / 24] },
  // Continue with the remaining two clips.
]</code></pre></article></section>
  <section class="chapter chapter--right"><article class="glass-card"><p class="step-label"><span>02</span> Axes + global easing</p><h2>The axis is a choice, not a constraint.</h2>
  <p>Configure <code>x</code>, <code>y</code>, or both. Native scrolling is never intercepted; updates are coalesced into animation frames. Explore both axes and all easing curves in the playground below.</p>
  <pre><code>axes: {
  x: { bindings: horizontalStories },
  y: { bindings: verticalStories }
},
easing: 'linear'</code></pre><a class="button" href="#playground">Change the settings ↗</a></article></section>`,
)}
<section class="breakpoint-section section-grid"><div class="breakpoint-section__copy"><p class="step-label"><span>Responsive</span> CSS-native decisions</p><h2>Swap the source,<br>keep the timeline.</h2>
  <p>Ordered media-query overrides can replace clips, easing, loading, seek, or canvas options. Keep stable clip IDs across source variants. This tutorial uses the same lightweight clips at every size; the recipe shows how to supply portrait alternatives.</p>
  <a class="mode-pill" href="docs/recipes/responsive-and-reduced-motion.html"><i></i> Responsive recipe <b>↗</b></a></div>
  <div class="breakpoint-diagram"><div class="ratio-card ratio-card--landscape"><span>16:9</span><b>horizontal/*.mp4</b></div><div class="ratio-card ratio-card--portrait"><span>9:16</span><b>vertical/*.mp4</b></div>
    <pre><code>breakpoints: [{
  id: 'portrait-assets',
  query: '(max-aspect-ratio: 1 / 1)',
  override: { axes: { y: { bindings: [/* … */] } } }
}]</code></pre></div></section>
${stage(
  'units',
  'story--independent story--violet',
  'sintel-detail',
  `<section class="chapter chapter--left"><article class="glass-card"><p class="step-label"><span>03</span> Units + local easing</p><h2>Use normalized progress or exact pixels.</h2>
  <p>Every timeline chooses one coordinate system. Progress is portable from <code>0</code> to <code>1</code>; pixels are precise for measured sections. A segment can override the binding-level easing.</p>
  <pre><code>{
  scroll: [sectionStart, sectionEnd],
  scrollUnit: 'px',
  media: [0, 95 / 24],
  easing: 'ease-in-out'
}</code></pre><a class="button" href="docs/api/timeline.html">Read the timeline contract ↗</a></article></section>`,
)}
${stage(
  'bindings',
  'story--independent story--blue',
  'bunny-forest',
  `<section class="chapter chapter--right"><article class="glass-card glass-card--wide"><p class="step-label"><span>04</span> Independent bindings</p><h2>One controller.<br>Multiple scroll–canvas relationships.</h2>
  <p>Each binding owns its target, clips, segments, loading policy, and frame behavior. A controller can coordinate several bindings. This page keeps the stories independent; the recipe demonstrates a shared controller.</p>
  <div class="binding-map" aria-label="Example binding structure"><span>controller</span><i></i><span>story → canvas A</span><i></i><span>detail → canvas B</span></div>
  <pre><code>// Reverse a clip by reversing its media range.
media: [95 / 24, 0]</code></pre><a class="button" href="docs/recipes/basic-axes.html">Connect multiple bindings ↗</a></article></section>`,
)}
`;

export const quickStart = `<section id="quick-start" class="quick-start section-grid"><div class="quick-start__intro"><img src="brand/mark.png" alt="" width="332" height="362"><p class="eyebrow">Start with the small version</p><h2>From zero to<br>scroll-synced.</h2><p>The controller is framework agnostic. Mount it when the DOM exists, keep the instance, and destroy it with your framework lifecycle.</p></div>
<div class="quick-start__steps"><article><span>01</span><h3>Install</h3><pre><code>pnpm add @frame-by-frame/core@next</code></pre></article><article><span>02</span><h3>Configure</h3><pre><code>import { createFrameByFrame }
  from '@frame-by-frame/core/canvas'

const controller = createFrameByFrame({
  axes: { y: { bindings: [story] } }
})</code></pre></article><article><span>03</span><h3>Own the lifecycle</h3><pre><code>await controller.mount()
await controller.whenReady()

// framework teardown
controller.destroy()</code></pre></article></div>
<div class="quick-start__footer"><p>This tutorial combines <b>four licensed video clips</b>, three canvas stories, native document scrolling, easing, reverse media, and 24 FPS snapping. The playground lets you compare renderers and loading policies.</p><a href="docs/README.html">Read the full documentation ↗</a></div></section>`;
