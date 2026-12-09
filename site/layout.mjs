export const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

export function layout({ title, body, root = './', sidebar = '', toc = '', home = false }) {
  return `<!doctype html>
<html lang="en" data-root="${root}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="A small TypeScript library for scroll-driven video. Learn timelines, try native video and canvas, and build with predictable loading and cleanup.">
<meta name="theme-color" content="#08090d"><link rel="icon" type="image/svg+xml" href="${root}brand/favicon.svg"><title>${escapeHtml(title)} · frame-by-frame</title>
<link rel="stylesheet" href="/style.css"><script type="module" src="/app.js"></script></head>
<body><a class="skip" href="#main">Skip to content</a>
<nav class="site-nav" aria-label="Main navigation"><a class="site-nav__brand" href="${root}#top"><img src="${root}brand/mark.png" alt="" width="332" height="362"><span>frame-<b>by</b>-frame</span></a>
<div class="site-nav__links"><a href="${root}#timeline">Timeline</a><a href="${root}#playground">Playground</a><a href="${root}docs/README.html">Documentation</a></div>
<div class="site-nav__actions"><button class="search-open" type="button">Search <kbd>/</kbd></button><a class="site-nav__github" href="https://github.com/mariozenmedina/frame-by-frame">GitHub ↗</a></div></nav>
<dialog id="search-dialog" aria-labelledby="search-title"><div class="dialog-head"><h2 id="search-title">Find your next frame.</h2><button id="search-close" aria-label="Close search">×</button></div><label for="search-input">Search the documentation</label><input id="search-input" type="search" placeholder="Try loading, canvas, Vue…" autocomplete="off"><ul id="search-results"></ul><p id="search-status" role="status"></p></dialog>
${home ? body : `<div class="docs-layout"><aside class="sidebar"><details open><summary>Documentation</summary>${sidebar}</details></aside><main class="prose" id="main">${body}</main><aside class="toc"><span class="eyebrow">On this page</span>${toc}</aside></div>`}
<footer class="site-footer"><a class="site-nav__brand" href="${root}#top"><img src="${root}brand/mark.png" alt="" width="332" height="362"><span>frame-<b>by</b>-frame</span></a><p>Scroll. Sync. Story.</p><div><a href="${root}docs/guides/demo-media.html">Media & credits</a><a href="${root}docs/guides/offline.html">Offline guide</a><a href="${root}CONTRIBUTING.html">Contribute</a></div><small>MIT library · Media CC BY 3.0 · Development preview, not a new npm release.</small></footer>
</body></html>`;
}
