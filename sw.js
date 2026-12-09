/* global self, caches, fetch, URL, Response */
import { respondWithRange } from './offline-range.js';

const prefix = `frame-by-frame-site:${self.registration.scope}:`;
const version = '69f8e67b35046c78';
const cacheName = `${prefix}${version}`;
const completeMarker = new URL('__offline_complete__', self.registration.scope).href;
let saving;
const report = async (message, done = false) => {
  for (const client of await self.clients.matchAll({ includeUncontrolled: true })) {
    if (client.url.startsWith(self.registration.scope))
      client.postMessage({ type: 'OFFLINE_STATUS', message, done });
  }
};
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

async function save() {
  try {
    const response = await fetch(new URL('offline-manifest.json', self.registration.scope), {
      cache: 'no-store',
    });
    if (!response.ok) throw new Error('Could not fetch the offline manifest.');
    const { files, bytes, version: manifestVersion } = await response.json();
    if (manifestVersion !== version)
      throw new Error('A newer site version is available. Reload and save again.');
    if (!Array.isArray(files) || files.length > 200 || bytes > 32 * 1024 * 1024)
      throw new Error('Offline package exceeds the site storage budget.');
    const cache = await caches.open(cacheName);
    let count = 0;
    for (const file of files) {
      const url = new URL(file, self.registration.scope);
      if (!url.href.startsWith(self.registration.scope))
        throw new Error('Invalid offline asset path.');
      const asset = await fetch(url, { cache: 'reload' });
      if (asset.status !== 200 || asset.type === 'opaque')
        throw new Error(`Could not save ${file}.`);
      await cache.put(url, asset);
      await report(
        `Saving ${++count}/${files.length} files · ${(bytes / 1024 / 1024).toFixed(1)} MiB total`,
      );
    }
    await cache.put(completeMarker, new Response('complete'));
    // Preserve the last saved version until the replacement has finished.
    for (const key of await caches.keys())
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    await report(
      'Saved. Pages and all four videos are available offline in this browser. Browser storage may still be evicted.',
      true,
    );
  } catch (error) {
    await report(`Saving incomplete: ${error.message} Reconnect and retry.`, true);
  }
}
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SAVE_OFFLINE') {
    saving ??= save().finally(() => {
      saving = undefined;
    });
    event.waitUntil(saving);
  }
  if (event.data?.type === 'CLEAR_OFFLINE') {
    event.waitUntil(
      (async () => {
        if (saving) await saving;
        for (const key of await caches.keys()) if (key.startsWith(prefix)) await caches.delete(key);
        await report(
          'Saved files removed. Active full-preload demos retain their memory until unloaded.',
          true,
        );
        await self.registration.unregister();
      })(),
    );
  }
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(
    (async () => {
      const url = new URL(request.url);
      if (url.pathname.endsWith('/')) url.pathname += 'index.html';
      // Only intercept files explicitly saved by the user. Partial native responses are never stored.
      const keys = (await caches.keys()).filter((key) => key.startsWith(prefix));
      keys.sort((a, b) => Number(b === cacheName) - Number(a === cacheName));
      for (const key of keys) {
        const cache = await caches.open(key);
        if (!(await cache.match(completeMarker))) continue;
        const saved = await cache.match(url.href, { ignoreSearch: true });
        if (saved) return respondWithRange(saved, request.headers.get('range'));
      }
      try {
        return await fetch(request);
      } catch {
        return new Response(
          'This file was not saved for offline use. Reconnect and save the complete site.',
          { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
        );
      }
    })(),
  );
});
