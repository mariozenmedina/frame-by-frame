import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, relative, dirname } from 'node:path';
import process from 'node:process';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'dist-site');
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(resolve(dir, entry.name)) : [resolve(dir, entry.name)],
  );
const files = walk(output);
const failures = [];
let links = 0;
for (const file of files.filter((path) => path.endsWith('.html'))) {
  const html = readFileSync(file, 'utf8');
  for (const match of html.matchAll(/(?:href|src)="([^"<>]+)"/gu)) {
    const target = match[1];
    if (/^(?:[a-z]+:|\/\/)/iu.test(target)) continue;
    if (target.startsWith('/')) {
      failures.push(`Root-absolute URL in ${relative(output, file)}: ${target}`);
      continue;
    }
    const [path, anchor] = target.split('#');
    let destination = resolve(dirname(file), decodeURIComponent(path.split('?')[0] || ''));
    if (!path) destination = file;
    if (existsSync(destination) && statSync(destination).isDirectory())
      destination = resolve(destination, 'index.html');
    links++;
    if (!existsSync(destination)) {
      failures.push(`Missing ${target} in ${relative(output, file)}`);
      continue;
    }
    if (
      anchor &&
      destination.endsWith('.html') &&
      !readFileSync(destination, 'utf8').includes(`id="${decodeURIComponent(anchor)}"`)
    )
      failures.push(`Missing anchor ${target} in ${relative(output, file)}`);
  }
}
const manifest = JSON.parse(readFileSync(resolve(output, 'offline-manifest.json'), 'utf8'));
const media = JSON.parse(readFileSync(resolve(output, 'media/manifest.json'), 'utf8'));
for (const clip of media) {
  const bytes = readFileSync(resolve(output, 'media', `${clip.id}.mp4`));
  if (
    bytes.length !== clip.bytes ||
    createHash('sha256').update(bytes).digest('hex') !== clip.sha256
  )
    failures.push(`Media digest mismatch: ${clip.id}`);
  if (clip.duration !== 4 || clip.fps !== 24 || clip.bytes > 2 * 1024 * 1024)
    failures.push(`Media profile exceeds budget: ${clip.id}`);
}
if (manifest.bytes > 32 * 1024 * 1024 || manifest.files.length > 200)
  failures.push('Offline site budget exceeded');
for (const file of manifest.files)
  if (!existsSync(resolve(output, file))) failures.push(`Missing offline file: ${file}`);
for (const file of files.filter((file) => /\.(?:html|css|js)$/u.test(file))) {
  if (
    !file.endsWith('sw.js') &&
    !manifest.files.includes(relative(output, file).replaceAll('\\', '/'))
  )
    failures.push(`Not included offline: ${file}`);
}
if (!readFileSync(resolve(output, 'sw.js'), 'utf8').includes(manifest.version))
  failures.push('Worker and manifest versions differ');
if (failures.length) throw new Error(failures.join('\n'));
process.stdout.write(
  `Site verified: ${links} local links, ${media.length} media digests, ${manifest.files.length} offline files, ${(manifest.bytes / 1024 / 1024).toFixed(2)} MiB. No browser was run.\n`,
);
