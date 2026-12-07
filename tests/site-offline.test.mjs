/* global Response, Request, URL */
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { respondWithRange } from '../site/public/offline-range.js';

const source = () =>
  new Response('0123456789', { headers: { 'Content-Type': 'video/mp4', 'Content-Length': '10' } });
test('offline media preserves complete responses without a range', async () => {
  const response = source();
  assert.equal(await respondWithRange(response, null), response);
});
for (const [range, expected, header] of [
  ['bytes=2-5', '2345', 'bytes 2-5/10'],
  ['bytes=7-', '789', 'bytes 7-9/10'],
  ['bytes=-3', '789', 'bytes 7-9/10'],
  ['bytes=-20', '0123456789', 'bytes 0-9/10'],
  ['bytes=0-100', '0123456789', 'bytes 0-9/10'],
  ['bytes=0-0', '0', 'bytes 0-0/10'],
]) {
  test(`offline seek serves ${range}`, async () => {
    const response = await respondWithRange(source(), range);
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('content-range'), header);
    assert.equal(response.headers.get('content-length'), String(expected.length));
    assert.equal(response.headers.get('content-type'), 'video/mp4');
    assert.equal(response.headers.get('accept-ranges'), 'bytes');
    assert.equal(await response.text(), expected);
  });
}
for (const range of [
  'bytes=10-',
  'bytes=4-2',
  'bytes=-0',
  'bytes=-',
  'bytes=0-1,3-4',
  'items=0-1',
  'bytes=a-b',
  'bytes=99999999999999999999-',
]) {
  test(`offline seek rejects ${range}`, async () => {
    const response = await respondWithRange(source(), range);
    assert.equal(response.status, 416);
    assert.equal(response.headers.get('content-range'), 'bytes */10');
  });
}
test('empty files reject ranges', async () => {
  assert.equal((await respondWithRange(new Response(''), 'bytes=0-')).status, 416);
});

// Execute the worker's event handlers with structural Cache/Fetch fakes in Node.
// This covers ownership and failure paths, not browser registration or rendering.
const worker = ({ failAsset = false } = {}) => {
  const scope = 'https://example.test/frame-by-frame/';
  const prefix = `frame-by-frame-site:${scope}:`;
  const marker = `${scope}__offline_complete__`;
  const stores = new Map([
    [
      `${prefix}old`,
      new Map([
        [marker, new Response('complete')],
        [`${scope}index.html`, new Response('old site')],
      ]),
    ],
    ['unrelated-app', new Map([['https://example.test/other', new Response('untouched')]])],
  ]);
  const messages = [];
  const foreignMessages = [];
  const handlers = new Map();
  let unregistered = false;
  let fetches = 0;
  let offline = false;
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async (key) => stores.delete(key),
    open: async (key) => {
      if (!stores.has(key)) stores.set(key, new Map());
      const cache = stores.get(key);
      return {
        put: async (url, response) => {
          cache.set(String(url), response.clone());
        },
        match: async (url, { ignoreSearch = false } = {}) => {
          const requested = new URL(String(url));
          if (ignoreSearch) requested.search = '';
          return cache.get(requested.href)?.clone();
        },
      };
    },
  };
  const self = {
    registration: {
      scope,
      unregister: async () => {
        unregistered = true;
      },
    },
    clients: {
      claim: async () => {},
      matchAll: async () => [
        { url: scope, postMessage: (message) => messages.push(message) },
        {
          url: 'https://example.test/unrelated/',
          postMessage: (message) => foreignMessages.push(message),
        },
      ],
    },
    skipWaiting: async () => {},
    addEventListener: (name, handler) => handlers.set(name, handler),
  };
  const fetch = async (input) => {
    fetches++;
    if (offline) throw new Error('network unavailable');
    const url = String(input.url ?? input);
    if (url.endsWith('offline-manifest.json'))
      return Response.json({
        version: '__SITE_VERSION__',
        bytes: 20,
        files: ['index.html', 'clip.mp4'],
      });
    if (url.endsWith('clip.mp4')) {
      if (failAsset) return new Response('missing', { status: 404 });
      return source();
    }
    return new Response('new site');
  };
  const script = readFileSync(new URL('../site/public/sw.js', import.meta.url), 'utf8').replace(
    /^import .*;\r?\n/mu,
    '',
  );
  runInNewContext(script, { self, caches, fetch, URL, Response, respondWithRange });
  return {
    stores,
    messages,
    foreignMessages,
    prefix,
    get unregistered() {
      return unregistered;
    },
    get fetches() {
      return fetches;
    },
    goOffline: () => {
      offline = true;
    },
    message: async (type) => {
      let work;
      handlers.get('message')({
        data: { type },
        waitUntil: (promise) => {
          work = promise;
        },
      });
      await work;
    },
    request: async (path, headers = {}) => {
      let response;
      handlers.get('fetch')({
        request: new Request(new URL(path, scope), { headers }),
        respondWith: (promise) => {
          response = promise;
        },
      });
      return response;
    },
  };
};

test('successful offline save replaces only this site cache and serves ranges without network', async () => {
  const instance = worker();
  await instance.message('SAVE_OFFLINE');
  assert.equal(instance.stores.has(`${instance.prefix}old`), false);
  assert.equal(instance.stores.has('unrelated-app'), true);
  assert.equal(instance.messages.at(-1).done, true);
  assert.match(instance.messages.at(-1).message, /^Saved\./u);
  assert.equal(instance.foreignMessages.length, 0);
  const count = instance.fetches;
  instance.goOffline();
  assert.equal(await (await instance.request('./')).text(), 'new site');
  const media = await instance.request('clip.mp4', { range: 'bytes=2-5' });
  assert.equal(media.status, 206);
  assert.equal(await media.text(), '2345');
  assert.equal(instance.fetches, count);
});
test('incomplete saves preserve and serve the previous complete version', async () => {
  const instance = worker({ failAsset: true });
  await instance.message('SAVE_OFFLINE');
  assert.equal(instance.stores.has(`${instance.prefix}old`), true);
  assert.match(instance.messages.at(-1).message, /^Saving incomplete:/u);
  instance.goOffline();
  assert.equal(await (await instance.request('./')).text(), 'old site');
});
test('explicit removal clears this site only and unregisters its worker', async () => {
  const instance = worker();
  await instance.message('SAVE_OFFLINE');
  await instance.message('CLEAR_OFFLINE');
  assert.deepEqual([...instance.stores.keys()], ['unrelated-app']);
  assert.equal(instance.unregistered, true);
});
test('an offline file never saved returns a useful 503 response', async () => {
  const instance = worker();
  instance.goOffline();
  assert.equal((await instance.request('missing.mp4')).status, 503);
});
