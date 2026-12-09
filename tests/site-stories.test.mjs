import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { URL } from 'node:url';
import { runInNewContext } from 'node:vm';

// Structural Node fakes exercise ownership and startup policy, not browser media behavior.
const source = readFileSync(new URL('../site/stories.js', import.meta.url), 'utf8')
  .replace(/^import .*;\r?\n/mu, '')
  .replace('export function mountStories', 'function mountStories');
const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
const harness = ({ deferredMount = false, intersection = true, scrollY = 0 } = {}) => {
  const listeners = new Map();
  const timers = new Map();
  const observers = [];
  const controllers = [];
  let nextTimer = 0;
  const window = {
    innerHeight: 800,
    scrollY,
    addEventListener: (name, callback) => listeners.set(name, callback),
    setTimeout: (callback) => {
      timers.set(++nextTimer, callback);
      return nextTimer;
    },
    clearTimeout: (id) => timers.delete(id),
  };
  if (intersection) {
    window.IntersectionObserver = class {
      constructor(callback, options) {
        this.callback = callback;
        this.options = options;
        this.targets = [];
        this.disconnected = false;
        observers.push(this);
      }
      observe(element) {
        this.targets.push(element);
      }
      disconnect() {
        this.disconnected = true;
      }
    };
  }
  const sections = ['timeline', 'units', 'bindings'].map((id, index) => {
    const status = { textContent: '' };
    const progress = { style: {} };
    const canvas = {};
    return {
      id,
      dataset: { story: id },
      top: 900 + index * 4000,
      offsetHeight: 3000,
      getBoundingClientRect() {
        return {
          top: this.top - window.scrollY,
          bottom: this.top + this.offsetHeight - window.scrollY,
        };
      },
      querySelector: (selector) =>
        ({
          '.story__sticky': { clientHeight: 800 },
          '[data-story-status]': status,
          '.canvas-progress span': progress,
          canvas,
        })[selector],
    };
  });
  const context = {
    document: { querySelectorAll: () => sections },
    window,
    URL,
    createFrameByFrame: (config) => {
      const binding = config.axes.y.bindings[0];
      const controller = {
        config,
        events: new Map(),
        destroyed: 0,
        enabled: 0,
        disabled: 0,
        readyCalls: 0,
        on(name, callback) {
          this.events.set(name, callback);
        },
        mount() {
          return deferredMount
            ? new Promise((resolve) => {
                this.finishMount = resolve;
              })
            : Promise.resolve();
        },
        whenReady() {
          ++this.readyCalls;
          return Promise.resolve();
        },
        enable() {
          ++this.enabled;
        },
        disable() {
          ++this.disabled;
        },
        destroy() {
          ++this.destroyed;
        },
        getState: () => ({
          axes: { y: { offset: window.scrollY } },
          bindings: { [binding.id]: { activeClipId: binding.clips[0].id, presentedTime: 0 } },
        }),
      };
      controllers.push(controller);
      return controller;
    },
  };
  runInNewContext(
    `${source}\nmountStories(new URL('https://example.test/frame-by-frame/'));`,
    context,
  );
  return {
    controllers,
    observers,
    sections,
    timers,
    window,
    emit: (name, event = {}) => listeners.get(name)(event),
    intersect: (index, isIntersecting) =>
      observers.at(-1).callback([{ target: sections[index], isIntersecting }]),
    flushTimers: () => {
      const callbacks = [...timers.values()];
      timers.clear();
      for (const callback of callbacks) callback();
    },
  };
};

test('approaching story starts before observer delivery without full-file preload', async () => {
  const page = harness();
  assert.equal(page.controllers.length, 1);
  assert.equal(page.observers[0].options.rootMargin, '800px 0px');
  const binding = page.controllers[0].config.axes.y.bindings[0];
  assert.equal(binding.id, 'timeline');
  assert.ok(binding.clips.every((clip) => clip.preload === 'auto'));
  assert.ok(
    binding.clips.every((clip) =>
      clip.sources[0].src.startsWith('https://example.test/frame-by-frame/media/'),
    ),
  );
  await flush();
  assert.equal(page.controllers[0].readyCalls, 1);
});

test('initial scroll restoration prepares the nearby story instead of the first one', () => {
  const page = harness({ scrollY: 8800 });
  assert.deepEqual(
    page.controllers.map((controller) => controller.config.axes.y.bindings[0].id),
    ['bindings'],
  );
});

test('repeated observation and unchanged resize retain the same decoder', async () => {
  const page = harness();
  await flush();
  page.intersect(0, false);
  assert.equal(page.controllers[0].disabled, 1);
  page.intersect(0, true);
  page.emit('resize');
  page.flushTimers();
  assert.equal(page.controllers.length, 1);
  assert.equal(page.controllers[0].destroyed, 0);
  page.intersect(1, true);
  assert.equal(page.controllers.length, 2);
});

test('changed geometry replaces only a nearby story and measures the new timeline', () => {
  const page = harness();
  page.sections[0].top += 40;
  page.emit('resize');
  page.flushTimers();
  assert.equal(page.controllers.length, 2);
  assert.equal(page.controllers[0].destroyed, 1);
  assert.equal(page.controllers[1].config.axes.y.bindings[0].segments[0].scroll[0], 940);
});

test('pagehide cancels pending work; late mount and media callbacks cannot revive it', async () => {
  const page = harness({ deferredMount: true });
  const old = page.controllers[0];
  old.events.get('frame')();
  assert.equal(page.timers.size, 1);
  page.emit('pagehide');
  assert.equal(old.destroyed, 1);
  assert.equal(page.timers.size, 0);
  assert.equal(page.observers[0].disconnected, true);
  old.events.get('frame')();
  page.intersect(1, true);
  old.finishMount();
  await flush();
  assert.equal(old.readyCalls, 0);
  assert.equal(page.timers.size, 0);
  assert.equal(page.controllers.length, 1);
  page.emit('pageshow', { persisted: true });
  assert.equal(page.observers.length, 2);
  assert.equal(page.controllers.length, 2);
});

test('environments without intersection observation still initialize their stories', async () => {
  const page = harness({ intersection: false });
  await flush();
  assert.equal(page.controllers.length, 3);
  page.emit('pagehide');
  assert.ok(page.controllers.every((controller) => controller.destroyed === 1));
});
