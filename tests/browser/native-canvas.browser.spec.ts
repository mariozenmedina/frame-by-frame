import { appendFile, writeFile } from 'node:fs/promises';

import { test } from '@playwright/test';

// Run independently of the renderer assertion, even when the renderer succeeds.
if (process.env['NATIVE_CANVAS_PROBE'] === '1') {
  test('record native canvas samples', async ({ page, browserName }, testInfo) => {
    test.setTimeout(60_000);
    await page.goto('/');
    const rows = [];
    for (const format of ['mp4', 'webm']) {
      for (const attached of [false, true]) {
        const samples = await page.evaluate(
          async ({ format, attached }) => {
            const video = document.createElement('video');
            video.muted = true;
            video.playsInline = true;
            video.preload = 'auto';
            if (attached) document.body.prepend(video);

            const waitFor = (event: 'loadeddata' | 'seeked', start: () => void) =>
              new Promise<void>((resolve, reject) => {
                const timer = window.setTimeout(() => {
                  finish(`${event} timeout`);
                }, 3000);
                const success = () => {
                  finish();
                };
                const failure = () => {
                  finish(`media error ${String(video.error?.code)}`);
                };
                function finish(error?: string) {
                  window.clearTimeout(timer);
                  video.removeEventListener(event, success);
                  video.removeEventListener('error', failure);
                  if (error) reject(new Error(error));
                  else resolve();
                }
                video.addEventListener(event, success);
                video.addEventListener('error', failure);
                try {
                  start();
                } catch (error) {
                  finish(String(error));
                }
              });

            const sample = (stage: string, error?: string) => {
              const info = {
                stage,
                time: video.currentTime,
                readyState: video.readyState,
                width: video.videoWidth,
                height: video.videoHeight,
                seeking: video.seeking,
              };
              if (error !== undefined) return { ...info, pixels: null, error };
              try {
                // Never reuse a previous frame if drawImage silently does nothing.
                const canvas = document.createElement('canvas');
                canvas.width = info.width;
                canvas.height = info.height;
                const context = canvas.getContext('2d');
                if (!context) throw new Error('No 2D context');
                context.drawImage(video, 0, 0);
                const data = context.getImageData(0, 0, info.width, info.height).data;
                let pixels = 0;
                for (let i = 3; i < data.length; i += 4) {
                  if (data[i]) pixels++;
                }
                return { ...info, pixels, error: null };
              } catch (cause) {
                return { ...info, pixels: null, error: String(cause) };
              }
            };

            const results = [];
            try {
              for (const time of [null, 0.5, 0]) {
                const stage = time === null ? 'loadeddata' : `seek ${String(time)}s`;
                try {
                  if (time === null) {
                    await waitFor('loadeddata', () => {
                      video.src = `/tests/browser/fixtures/media/primary.${format}`;
                    });
                  } else {
                    await waitFor('seeked', () => {
                      video.currentTime = time;
                    });
                  }
                } catch (error) {
                  results.push(sample(stage, String(error)));
                  break;
                }
                results.push(sample(stage));
                await new Promise((resolve) => window.setTimeout(resolve, 250));
                results.push(sample(`${stage} +250ms`));
              }
              return results;
            } finally {
              video.remove();
              video.removeAttribute('src');
              video.load();
            }
          },
          { format, attached },
        );
        for (const sample of samples) rows.push({ format, attached, ...sample });
      }
    }

    console.log('Native canvas samples', JSON.stringify({ browserName, rows }));
    await writeFile(
      testInfo.outputPath('native-canvas.json'),
      JSON.stringify({ browserName, rows }, null, 2),
    );
    const summary = process.env['GITHUB_STEP_SUMMARY'];
    if (summary) {
      const lines = [
        `### Native canvas · ${browserName}`,
        'Counts show non-transparent pixels. See native-canvas.json for errors and media state.',
        '',
        '| Format | Video | Stage | Time (s) | Ready state | Pixels |',
        '| --- | --- | --- | ---: | ---: | ---: |',
        ...rows.map(
          ({ format, attached, stage, time, readyState, pixels, width, height }) =>
            `| ${format} | ${attached ? 'attached' : 'detached'} | ${stage} | ${time.toFixed(3)} | ${String(readyState)} | ${pixels === null ? 'error' : `${String(pixels)} / ${String(width * height)}`} |`,
        ),
      ];
      await appendFile(summary, `\n${lines.join('\n')}\n`);
    }
  });
}
