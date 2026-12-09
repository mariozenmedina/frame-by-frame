# Downloaded bytes, frames, and offline use

A frame appearing on screen does not mean the complete video is stored. Three different resources are involved:

| Resource                         | Owner                                      | Lifetime                                                                    |
| -------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------- |
| Native video buffer / HTTP cache | Browser                                    | Browser-controlled; it may need new network requests                        |
| Full-preload encoded `Blob`      | Library, shared by active consumers        | Until the last consumer unloads, replaces media, or destroys its controller |
| Explicit offline file copy       | Application service worker / Cache Storage | Across reloads, until cleared or evicted by the browser                     |

## Keep a loaded demo working when the server stops

The documentation stories and playground start with native `auto` loading to reduce the initial
wait. This lets the decoder request bytes before the full file is downloaded. It does not promise
that later seeks work after the server stops. Select **Full file** in the playground for complete
in-memory ownership, or explicitly save the built site for offline use.

Use `preload: 'full'` on the small clips that need complete in-memory ownership:

```ts
clips: [{
  id: 'story',
  preload: 'full',
  sources: [{ src: '/media/story.mp4', type: 'video/mp4' }],
}],
```

Wait for `controller.whenReady()` after mounting an immediate binding. For manual loading,
call `load()` and then `whenReady()`. The selected files must finish downloading before the
connection disappears. Clips that have not been activated by on-demand loading are not available.
Native `auto` and `metadata` values cannot guarantee this behavior.

The browser still decodes frames on demand from the complete file. There is no persistent decoded
frame cache. Destroying or replacing a demo releases its references. Reloading the page needs a
network response or an application-owned offline copy.

## Save the documentation site

The homepage provides an explicit **Save site for offline use** button. In a production build
over HTTPS or localhost, it installs a service worker scoped to this site's path and saves the
built pages, search index, scripts, styles, posters and four short MP4 clips. The generated
manifest lists a fixed set of files and enforces a 32 MiB build budget. There are no arbitrary
URL downloads or permanent cache changes in the core library.

The worker stores complete HTTP 200 responses. For a native video's `Range` request, it slices
the cached file and returns HTTP 206 with `Content-Range`, `Content-Length`, and `Accept-Ranges`.
Invalid or unsatisfiable single ranges receive HTTP 416. Partial HTTP 206 downloads are never
stored as complete videos. This matters because a naive cache can return the wrong bytes when seeking.

Saving is opt-in. Failed saves report an incomplete result and can be retried. A successful
replacement removes older versions of this site's cache only. **Remove saved site** deletes
these caches and unregisters this site's worker; it does not clear other applications' storage.
Active full-preload media remains in memory until unloaded.

Browser storage can be denied or evicted, especially under storage pressure or private browsing.
This feature is best-effort offline availability, not archival storage. A new published version
may require saving again. A localhost development server is not an offline production build:
use `pnpm build:site` and `pnpm preview:site` for that operator check.

## Operator checks

1. On the playground, select full preload and wait for “Ready”. Stop the server without reloading;
   scroll within the current clip and across both clips in the sequence.
2. Repeat with metadata preload; additional requests may fail once the server stops.
3. Serve a production build. Save the site and wait for the completion message. Go offline,
   reload, navigate documentation, search, and switch all examples.
4. Check native video seeking and canvas output in desktop Chrome and the target phone.
5. Reconnect, remove saved files, reload, and confirm normal network delivery. Repeat a save
   with interrupted networking and confirm it does not report success.

No browser or mobile result is implied by the Node byte-range tests. See the
[loading reference](../api/video.md#sources-and-loading) and [performance guide](performance.md).
