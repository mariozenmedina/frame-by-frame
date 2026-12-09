/* global document, window, URL */
import { createFrameByFrame } from '@frame-by-frame/core/canvas';

// The original tutorial's three full-screen stories use the current library and licensed clips.
export function mountStories(root) {
  const sections = [...document.querySelectorAll('[data-story]')];
  if (!sections.length) return;
  const definitions = {
    timeline: { clips: ['bunny-meadow', 'sintel-journey', 'sintel-detail', 'bunny-forest'] },
    units: { clips: ['sintel-detail'], easing: 'ease-in-out' },
    bindings: { clips: ['bunny-forest'], reverse: true },
  };
  const records = sections.map((element) => ({
    element,
    controller: undefined,
    range: undefined,
    near: false,
    generation: 0,
    timer: undefined,
  }));
  let observer;
  let resizeTimer;
  let suspended = false;
  const measure = (element) => {
    const start = Math.round(element.getBoundingClientRect().top + window.scrollY);
    const distance = Math.max(
      1,
      element.offsetHeight - element.querySelector('.story__sticky').clientHeight,
    );
    return { start, end: start + distance };
  };
  const start = async (record) => {
    const range = measure(record.element);
    if (
      record.controller &&
      record.range?.start === range.start &&
      record.range.end === range.end
    ) {
      if (record.near) record.controller.enable();
      return;
    }
    const generation = ++record.generation;
    window.clearTimeout(record.timer);
    record.timer = undefined;
    record.controller?.destroy();
    record.controller = undefined;
    record.range = range;
    const definition = definitions[record.element.dataset.story];
    const status = record.element.querySelector('[data-story-status]');
    status.textContent = 'Preparing video…';
    try {
      const controller = createFrameByFrame({
        axes: {
          y: {
            bindings: [
              {
                id: record.element.id,
                renderer: 'canvas',
                target: record.element.querySelector('canvas'),
                canvas: { fit: 'cover', pixelRatio: 1 },
                clips: definition.clips.map((id) => ({
                  id,
                  // Give the decoder the URL immediately instead of waiting for a full Blob.
                  preload: 'auto',
                  sources: [{ src: new URL(`media/${id}.mp4`, root).href, type: 'video/mp4' }],
                })),
                segments: definition.clips.map((id, index) => ({
                  clip: id,
                  scroll: [
                    range.start + ((range.end - range.start) * index) / definition.clips.length,
                    range.start +
                      ((range.end - range.start) * (index + 1)) / definition.clips.length,
                  ],
                  media: definition.reverse ? [95 / 24, 0] : [0, 95 / 24],
                })),
                easing: definition.easing ?? 'linear',
                frame: { snap: true, fps: 24 },
              },
            ],
          },
        },
        reducedMotion: 'first-frame',
      });
      record.controller = controller;
      const update = () => {
        record.timer = undefined;
        if (generation !== record.generation || suspended) return;
        const state = controller.getState();
        const binding = state.bindings[record.element.id];
        const progress = Math.min(
          1,
          Math.max(0, ((state.axes.y?.offset ?? 0) - range.start) / (range.end - range.start)),
        );
        record.element.querySelector('.canvas-progress span').style.width = `${progress * 100}%`;
        if (!binding?.error)
          status.textContent = `${binding?.activeClipId ?? 'Loading'} · ${(binding?.presentedTime ?? 0).toFixed(2)}s`;
      };
      const schedule = () => {
        if (generation !== record.generation || suspended) return;
        if (record.timer === undefined) record.timer = window.setTimeout(update, 100);
      };
      controller.on('update', schedule);
      controller.on('frame', schedule);
      controller.on('error', (error) => {
        if (generation === record.generation && !suspended)
          status.textContent = `Video unavailable · ${error.code}`;
      });
      await controller.mount();
      if (generation !== record.generation || suspended) return;
      if (!record.near) controller.disable();
      await controller.whenReady();
      if (generation === record.generation && !suspended) update();
    } catch (error) {
      if (generation === record.generation && !suspended)
        status.textContent = `Video unavailable · ${error.code ?? 'LOAD_ERROR'}`;
    }
  };
  const observe = () => {
    if (!('IntersectionObserver' in window)) {
      for (const record of records) {
        record.near = true;
        void start(record);
      }
      return;
    }
    observer = new window.IntersectionObserver(
      (entries) => {
        if (suspended) return;
        for (const entry of entries) {
          const record = records.find(({ element }) => element === entry.target);
          record.near = entry.isIntersecting;
          if (record.near) void start(record);
          else record.controller?.disable();
        }
      },
      // IntersectionObserver percentage margins are relative to viewport width, even vertically.
      { rootMargin: `${window.innerHeight}px 0px` },
    );
    for (const record of records) {
      const bounds = record.element.getBoundingClientRect();
      record.near = bounds.bottom >= -window.innerHeight && bounds.top <= window.innerHeight * 2;
      // Start the approaching story while the hero is visible, before observer delivery.
      if (record.near) void start(record);
      observer.observe(record.element);
    }
  };
  window.addEventListener(
    'resize',
    () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (suspended) return;
        // Mobile toolbar changes often leave svh-based section geometry unchanged.
        // Reconfigure only the visible story whose measured pixel range actually changed.
        for (const record of records) if (record.near) void start(record);
      }, 200);
    },
    { passive: true },
  );
  window.addEventListener('pagehide', () => {
    suspended = true;
    observer?.disconnect();
    window.clearTimeout(resizeTimer);
    for (const record of records) {
      ++record.generation;
      window.clearTimeout(record.timer);
      record.timer = undefined;
      record.controller?.destroy();
      record.controller = undefined;
    }
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      suspended = false;
      observe();
    }
  });
  observe();
}
