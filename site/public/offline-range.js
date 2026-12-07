/* global Headers, Response */
/** Return a single byte range from a cached complete response. No browser globals are needed. */
export async function respondWithRange(response, header) {
  if (!header) return response;
  const bytes = await response.arrayBuffer();
  const size = bytes.byteLength;
  const match = /^bytes=(\d*)-(\d*)$/u.exec(header);
  const invalid = () =>
    new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  if (!match || (!match[1] && !match[2]) || size === 0) return invalid();
  const suffix = !match[1];
  const first = Number(match[1]);
  const last = Number(match[2]);
  if ((!suffix && !Number.isSafeInteger(first)) || (match[2] && !Number.isSafeInteger(last)))
    return invalid();
  const start = suffix ? Math.max(0, size - last) : first;
  const end = suffix || !match[2] ? size - 1 : Math.min(last, size - 1);
  if (start >= size || end < start || (suffix && last <= 0)) return invalid();
  const headers = new Headers(response.headers);
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  headers.set('Accept-Ranges', 'bytes');
  headers.delete('Content-Encoding');
  return new Response(bytes.slice(start, end + 1), { status: 206, headers });
}
