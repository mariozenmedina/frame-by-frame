/* global document, window, navigator, URL, fetch, performance, setTimeout, clearTimeout */
import { createFrameByFrame } from '@frame-by-frame/core/canvas';
import { mountStories } from './stories.js';

const root = new URL(document.documentElement.dataset.root, window.location.href);
mountStories(root);
const $ = (selector) => document.querySelector(selector);
const copy = async (button, value) => {
  const original = button.textContent;
  try {
    await navigator.clipboard.writeText(value);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Select and copy the code';
  }
  setTimeout(() => {
    button.textContent = original;
  }, 2000);
};
document.querySelectorAll('[data-copy]').forEach((button) => {
  button.addEventListener('click', () => void copy(button, button.dataset.copy));
});
document.querySelectorAll('pre').forEach((pre) => {
  const code = pre.querySelector('code');
  if (!code) return;
  const button = document.createElement('button');
  button.className = 'copy-code';
  button.textContent = 'Copy';
  button.addEventListener('click', () => void copy(button, code.textContent));
  pre.prepend(button);
});
if (window.matchMedia('(max-width: 760px)').matches) {
  $('.sidebar details')?.removeAttribute('open');
}

const dialog = $('#search-dialog');
let searchIndex;
let searchGeneration = 0;
const search = async () => {
  const generation = ++searchGeneration;
  $('#search-status').textContent = 'Searching…';
  try {
    if (!searchIndex) {
      const response = await fetch(new URL('search-index.json', root));
      if (!response.ok) throw new Error('Search index unavailable');
      searchIndex = await response.json();
    }
    if (generation !== searchGeneration) return;
    const terms = $('#search-input').value.toLowerCase().trim().split(/\s+/u).filter(Boolean);
    const matches = searchIndex
      .filter((item) =>
        terms.every((term) => `${item.title} ${item.text}`.toLowerCase().includes(term)),
      )
      .sort(
        (a, b) =>
          Number(terms.every((term) => b.title.toLowerCase().includes(term))) -
          Number(terms.every((term) => a.title.toLowerCase().includes(term))),
      )
      .slice(0, 12);
    $('#search-results').replaceChildren(
      ...matches.map((item) => {
        const li = document.createElement('li');
        const link = document.createElement('a');
        link.href = new URL(item.url, root).href;
        link.textContent = item.title;
        const description = document.createElement('small');
        description.textContent = item.text.slice(0, 140);
        link.append(description);
        li.append(link);
        return li;
      }),
    );
    $('#search-status').textContent = matches.length
      ? `${matches.length} results shown`
      : 'No matches. Try a shorter query.';
  } catch {
    $('#search-status').textContent =
      'Search could not load. Use the documentation navigation or reconnect.';
  }
};
const openSearch = () => {
  if (!dialog.open) dialog.showModal();
  $('#search-input').focus();
  void search();
};
$('.search-open').addEventListener('click', openSearch);
$('#search-close').addEventListener('click', () => dialog.close());
$('#search-input').addEventListener('input', () => void search());
document.addEventListener('keydown', (event) => {
  if (
    event.key === '/' &&
    !['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName) &&
    !event.target.isContentEditable
  ) {
    event.preventDefault();
    openSearch();
  }
});

if ($('#demo-controls')) {
  const media = [
    { id: 'bunny-meadow', title: 'Big Buck Bunny / A quiet morning' },
    { id: 'sintel-journey', title: 'Sintel / The journey' },
    { id: 'bunny-forest', title: 'Big Buck Bunny / Into the forest' },
    { id: 'sintel-detail', title: 'Sintel / A closer look' },
  ];
  let controller;
  let generation = 0;
  let loadCycle = 0;
  let axis = 'y';
  let disabled = false;
  let lastReadout = 0;
  let readoutTimer;
  const scroller = $('#scroller');
  const form = $('#demo-controls');
  const value = (name) => form.elements.namedItem(name).value;
  const error = (cause) => {
    $('#demo-status').textContent = 'Media unavailable · use Load / retry';
    $('#demo-explanation').textContent =
      `${cause.code ?? 'LOAD_ERROR'}: ${cause.message ?? 'Check your connection and try again.'}`;
  };
  const update = () => {
    readoutTimer = undefined;
    if (!controller) return;
    lastReadout = performance.now();
    const state = controller.getState();
    const binding = state.bindings.story;
    const progress = state.axes[axis]?.progress ?? 0;
    $('#playhead').value = String(Math.round(progress * 1000));
    $('#progress').textContent = `${Math.round(progress * 100)}%`;
    const format = (time) => (time == null ? '—' : `${time.toFixed(2)}s`);
    $('#target-time').textContent = format(binding?.resolution?.targetTime);
    $('#applied-time').textContent = format(binding?.appliedTime);
    $('#presented-time').textContent = format(binding?.presentedTime);
    $('#demo-title').textContent =
      media.find((clip) => clip.id === binding?.activeClipId)?.title ?? 'Video timeline';
  };
  const scheduleReadout = () => {
    if (readoutTimer !== undefined) return;
    readoutTimer = setTimeout(update, Math.max(0, 100 - (performance.now() - lastReadout)));
  };
  const mount = async () => {
    const currentGeneration = ++generation;
    const currentLoadCycle = ++loadCycle;
    clearTimeout(readoutTimer);
    readoutTimer = undefined;
    controller?.destroy();
    controller = undefined;
    disabled = false;
    $('#demo-disable').textContent = 'Pause scroll updates';
    const scenario = value('scenario');
    const canvas = value('renderer') === 'canvas';
    axis = scenario === 'horizontal' ? 'x' : 'y';
    scroller.classList.toggle('horizontal', axis === 'x');
    scroller.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    $('#scroll-hint').textContent =
      axis === 'x' ? '↔ Scroll sideways or drag the playhead' : '↓ Scroll inside this frame';
    const selected =
      scenario === 'sequence'
        ? media.slice(0, 2)
        : [media[scenario === 'reverse' ? 2 : scenario === 'easing' ? 3 : 0]];
    const clips = selected.map(({ id }) => ({
      id,
      preload: value('preload'),
      poster: new URL(`media/${id}.jpg`, root).href,
      sources: [{ src: new URL(`media/${id}.mp4`, root).href, type: 'video/mp4' }],
    }));
    const target = document.createElement(canvas ? 'canvas' : 'video');
    target.id = 'story-output';
    target.setAttribute(
      'aria-label',
      `${selected[0].title}. Silent film excerpt controlled by scrolling.`,
    );
    if (!canvas) {
      target.muted = true;
      target.playsInline = true;
    }
    $('#demo-target').replaceChildren(target);
    const binding = {
      id: 'story',
      target: '#story-output',
      ...(canvas
        ? {
            renderer: 'canvas',
            canvas: { fit: 'contain', pixelRatio: value('density') === 'device' ? 'device' : 1 },
          }
        : {}),
      clips,
      segments: selected.map((clip, index) => ({
        scroll: [index / selected.length, (index + 1) / selected.length],
        scrollUnit: 'progress',
        clip: clip.id,
        media: scenario === 'reverse' ? [95 / 24, 0] : [0, 95 / 24],
      })),
      frame: { snap: value('snap') === 'on', fps: 24 },
      easing: value('easing'),
    };
    const config = {
      source: '#scroller',
      axes: { [axis]: { bindings: [binding] } },
      reducedMotion: 'first-frame',
    };
    const importPath = canvas ? '@frame-by-frame/core/canvas' : '@frame-by-frame/core';
    $('#demo-code').textContent =
      `import { createFrameByFrame } from '${importPath}';\n\n// Give #scroller a constrained size and overflowing content.\n// Use a <${canvas ? 'canvas' : 'video muted playsinline'} id="story-output"> target.\nconst controller = createFrameByFrame(${JSON.stringify(config, null, 2)});\n\nawait controller.mount();\nawait controller.whenReady();\n\n// When the component or page is removed:\n// controller.destroy();`;
    $('#demo-status').textContent = 'Loading video…';
    $('#demo-bytes').textContent =
      value('preload') === 'full' ? 'Downloading complete files…' : 'Browser-managed buffering';
    $('#demo-explanation').textContent =
      value('preload') === 'full'
        ? 'Full preload retains complete encoded files for this demo. Wait for “Ready” before disconnecting. Replacing or unloading the demo releases its memory; offline saving retains a disk copy.'
        : 'Native preload is a hint. Seeking can request new bytes from the server, even after a frame has appeared. Use full preload for an in-memory complete file.';
    const current = createFrameByFrame(config);
    controller = current;
    current.on('update', scheduleReadout);
    current.on('frame', scheduleReadout);
    current.on('error', (cause) => {
      if (generation === currentGeneration) error(cause);
    });
    current.on('loadprogress', ({ loadedBytes, ratio }) => {
      $('#demo-bytes').textContent =
        `Current download: ${(loadedBytes / 1024).toFixed(0)} KiB${ratio === null ? '' : ` · ${Math.round(ratio * 100)}%`}`;
    });
    try {
      await current.mount();
      await current.whenReady();
      if (generation !== currentGeneration || loadCycle !== currentLoadCycle) return;
      $('#demo-status').textContent = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'Ready · reduced motion: first frame'
        : 'Ready · scroll to explore';
      if (value('preload') === 'full')
        $('#demo-bytes').textContent = 'Complete files retained in memory';
      update();
    } catch (cause) {
      if (generation === currentGeneration && loadCycle === currentLoadCycle) error(cause);
    }
  };
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('change', (event) => {
    if (event.target.name === 'scenario' && value('scenario') === 'easing')
      form.elements.namedItem('easing').value = 'ease-in-out';
    void mount();
  });
  const seek = (progress) => {
    scroller.scrollTo({
      [axis === 'x' ? 'left' : 'top']:
        progress *
        (axis === 'x'
          ? scroller.scrollWidth - scroller.clientWidth
          : scroller.scrollHeight - scroller.clientHeight),
      behavior: 'instant',
    });
  };
  $('#playhead').addEventListener('input', () => seek(Number($('#playhead').value) / 1000));
  $('#demo-reset').addEventListener('click', () => seek(0));
  $('#demo-disable').addEventListener('click', () => {
    if (!controller) return;
    disabled = !disabled;
    if (disabled) controller.disable();
    else controller.enable();
    $('#demo-disable').textContent = disabled ? 'Resume scroll updates' : 'Pause scroll updates';
    $('#demo-status').textContent = disabled ? 'Scroll updates paused' : 'Scroll updates enabled';
  });
  $('#demo-unload').addEventListener('click', () => {
    ++loadCycle;
    controller?.unload();
    $('#demo-status').textContent = 'Unloaded · use Load / retry';
    $('#demo-bytes').textContent = 'Library media memory released';
  });
  $('#demo-load').addEventListener('click', async () => {
    const current = controller;
    const currentGeneration = generation;
    const currentLoadCycle = ++loadCycle;
    if (!current) return;
    $('#demo-status').textContent = 'Loading…';
    try {
      await current.load();
      await current.whenReady();
      if (generation !== currentGeneration || loadCycle !== currentLoadCycle) return;
      $('#demo-status').textContent = 'Ready · scroll to explore';
      if (value('preload') === 'full')
        $('#demo-bytes').textContent = 'Complete files retained in memory';
    } catch (cause) {
      if (generation === currentGeneration && loadCycle === currentLoadCycle) error(cause);
    }
  });
  // Only initialize the interactive decoder as it approaches the viewport.
  if ('IntersectionObserver' in window) {
    const observer = new window.IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          void mount();
        }
      },
      { rootMargin: '300px' },
    );
    observer.observe($('#playground'));
  } else {
    void mount();
  }
  window.addEventListener('pagehide', () => {
    ++generation;
    clearTimeout(readoutTimer);
    controller?.destroy();
    controller = undefined;
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) void mount();
  });
}

if ($('#offline-save')) {
  const status = $('#offline-status');
  const saveButton = $('#offline-save');
  const clearButton = $('#offline-clear');
  const register = async () => {
    if (!('serviceWorker' in navigator))
      throw new Error('This browser does not support offline saving.');
    const check = await fetch(new URL('offline-manifest.json', root), { cache: 'no-store' });
    if (!check.ok || !check.headers.get('content-type')?.includes('json'))
      throw new Error(
        'Offline saving needs the built site. Run pnpm build:site and pnpm preview:site, or use the GitHub Pages site.',
      );
    const registration = await navigator.serviceWorker.register(new URL('sw.js', root), {
      scope: root.pathname,
      type: 'module',
    });
    const installing = registration.installing ?? registration.waiting;
    if (installing && installing.state !== 'activated') {
      await new Promise((resolve, reject) => {
        installing.addEventListener('statechange', () => {
          if (installing.state === 'activated') resolve();
          if (installing.state === 'redundant')
            reject(new Error('Offline worker could not activate. Reload and retry.'));
        });
      });
    }
    await navigator.serviceWorker.ready;
    return registration;
  };
  saveButton.addEventListener('click', async () => {
    saveButton.disabled = true;
    clearButton.disabled = true;
    status.textContent = 'Preparing offline storage…';
    try {
      const registration = await register();
      registration.active.postMessage({ type: 'SAVE_OFFLINE' });
    } catch (cause) {
      status.textContent = cause.message;
      saveButton.disabled = false;
      clearButton.disabled = false;
    }
  });
  clearButton.addEventListener('click', async () => {
    try {
      if (!('serviceWorker' in navigator)) throw new Error('Offline storage is unavailable here.');
      const registration = await navigator.serviceWorker.getRegistration(root);
      if (registration?.active) {
        registration.active.postMessage({ type: 'CLEAR_OFFLINE' });
      } else status.textContent = 'No saved site found.';
    } catch (cause) {
      status.textContent = cause.message;
    }
  });
  navigator.serviceWorker?.addEventListener('message', ({ data }) => {
    if (data.type !== 'OFFLINE_STATUS') return;
    status.textContent = data.message;
    if (data.done) {
      saveButton.disabled = false;
      clearButton.disabled = false;
    }
  });
}
