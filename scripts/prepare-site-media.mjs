import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import process from 'node:process';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'site/public/media');
const image =
  'jrottenberg/ffmpeg@sha256:8ec1ee1f6a0fcd37c97725827b6b7832795c9596e3439b8da56d7700d61ae778';
// Source downloads and licenses are documented in docs/guides/demo-media.md.
const clips = [
  {
    id: 'bunny-meadow',
    title: 'A quiet morning',
    source: '.cache/site-media/bunny/big_buck_bunny_480p_h264.mov',
    start: 32,
    film: 'Big Buck Bunny',
  },
  {
    id: 'bunny-forest',
    title: 'Into the forest',
    source: '.cache/site-media/bunny/big_buck_bunny_480p_h264.mov',
    start: 62,
    film: 'Big Buck Bunny',
  },
  {
    id: 'sintel-journey',
    title: 'The journey',
    source: '.cache/site-media/sintel.mp4',
    start: 20,
    film: 'Sintel',
  },
  {
    id: 'sintel-detail',
    title: 'A closer look',
    source: '.cache/site-media/sintel.mp4',
    start: 13,
    film: 'Sintel',
  },
];
mkdirSync(output, { recursive: true });
const run = (args) => {
  const result = spawnSync(
    'docker',
    [
      'run',
      '--rm',
      '--network',
      'none',
      '-v',
      `${root}:/work`,
      '-w',
      '/work',
      image,
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      ...args,
    ],
    { stdio: 'inherit' },
  );
  if (result.status !== 0) throw new Error('FFmpeg failed.');
};
const manifest = [];
for (const clip of clips) {
  run([
    '-ss',
    String(clip.start),
    '-i',
    clip.source,
    '-t',
    '4',
    '-an',
    '-vf',
    'fps=24,scale=854:-2',
    '-c:v',
    'libx264',
    '-profile:v',
    'baseline',
    '-pix_fmt',
    'yuv420p',
    '-preset',
    'slow',
    '-crf',
    '25',
    '-g',
    '6',
    '-keyint_min',
    '6',
    '-sc_threshold',
    '0',
    '-movflags',
    '+faststart',
    '-map_metadata',
    '-1',
    `site/public/media/${clip.id}.mp4`,
  ]);
  run([
    '-i',
    `site/public/media/${clip.id}.mp4`,
    '-frames:v',
    '1',
    '-q:v',
    '3',
    `site/public/media/${clip.id}.jpg`,
  ]);
  const file = resolve(output, `${clip.id}.mp4`);
  manifest.push({
    ...clip,
    duration: 4,
    fps: 24,
    bytes: statSync(file).size,
    sha256: createHash('sha256').update(readFileSync(file)).digest('hex'),
  });
}
writeFileSync(resolve(output, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
process.stdout.write(`Prepared ${manifest.length} attributed, silent 24 FPS clips.\n`);
