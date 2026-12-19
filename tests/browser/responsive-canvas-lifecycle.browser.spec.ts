import { appendFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import {
  expectNoFixtureErrors,
  fixtureMetrics,
  fixtureState,
  isWindowsWebKitMediaLimited,
  openFixture,
  setupScenario,
  windowsWebKitMediaSkipReason,
} from './helpers.js';

test.beforeEach(async ({ page }) => {
  await openFixture(page);
});

test('commits responsive media replacements when the viewport changes', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 720 });
  await setupScenario(page, 'responsive');
  const wide = await page.evaluate(() => window.frameByFrameFixture.ready());

  expect(wide.activeBreakpoints).toEqual([]);
  expect(wide.bindings['responsive']?.selectedSource).toMatch(/primary\.(webm|mp4)$/u);

  await page.setViewportSize({ width: 500, height: 720 });
  await expect.poll(async () => (await fixtureState(page)).activeBreakpoints).toEqual(['compact']);
  const compact = await page.evaluate(() => window.frameByFrameFixture.ready());
  expect(compact.bindings['responsive']?.selectedSource).toMatch(/accent\.(webm|mp4)$/u);

  await page.setViewportSize({ width: 900, height: 720 });
  await expect.poll(async () => (await fixtureState(page)).activeBreakpoints).toEqual([]);

  await page.evaluate(() => window.frameByFrameFixture.destroy());
  await expectNoFixtureErrors(page);
});

test.describe('reduced motion', () => {
  test('pins the first media endpoint while preserving native scroll', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await setupScenario(page, 'reduced-motion');
    const ready = await page.evaluate(() => window.frameByFrameFixture.ready());
    expect(ready.prefersReducedMotion).toBe(true);

    await page.evaluate(() => window.frameByFrameFixture.scrollDocument(1));
    await expect
      .poll(async () => (await fixtureState(page)).axes['y']?.progress ?? 0)
      .toBeGreaterThan(0.95);
    expect((await fixtureState(page)).bindings['reduced']?.resolution?.targetTime).toBe(0);
    await expect
      .poll(
        async () =>
          await page.evaluate(
            () => window.frameByFrameFixture.target('#reduced-video').currentTime,
          ),
      )
      .toBeLessThan(0.05);

    await page.evaluate(() => window.frameByFrameFixture.destroy());
    await expectNoFixtureErrors(page);
  });
});

// Run only after the pixel assertion has failed, so probes cannot make a missing frame pass.
const diagnoseCanvas = async () => {
  const fixture = window.frameByFrameFixture;
  const target = document.querySelector<HTMLCanvasElement>('#canvas-target');
  if (!target) throw new Error('Missing canvas target');

  const countPixels = (canvas: HTMLCanvasElement) => {
    const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
    if (!pixels) return null;
    let count = 0;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i]) count++;
    }
    return count;
  };
  const snapshot = () => ({
    binding: fixture.state().bindings['canvas'],
    frames: fixture.metrics().frames,
    corner: fixture.canvas().nonTransparentPixels,
    full: countPixels(target),
  });
  const before = snapshot();
  fixture.refresh();
  const afterRefresh = snapshot();

  // Independently copy the selected fixture's first frame with no controller or crop.
  const video = document.createElement('video');
  const source = before.binding?.selectedSource;
  const control = async () => {
    if (!source) return { status: 'no source' };
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const status = await new Promise<string>((resolve) => {
      const finish = (result: string) => {
        window.clearTimeout(timer);
        resolve(result);
      };
      const timer = window.setTimeout(() => {
        finish('timeout');
      }, 3000);
      video.onloadeddata = () => {
        finish('loadeddata');
      };
      video.onerror = () => {
        finish('error');
      };
      video.src = source;
    });
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const info = {
      status,
      readyState: video.readyState,
      width: canvas.width,
      height: canvas.height,
    };
    if (status !== 'loadeddata') return info;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    return { ...info, full: countPixels(canvas) };
  };
  try {
    const nativeCopy = await control().catch(String);
    return { before, afterRefresh, nativeCopy, size: [target.width, target.height] };
  } finally {
    video.onloadeddata = video.onerror = null;
    video.removeAttribute('src');
    video.load();
  }
};

test('draws and resizes the opt-in canvas renderer', async ({ browserName, page }) => {
  test.skip(isWindowsWebKitMediaLimited(browserName), windowsWebKitMediaSkipReason);

  await setupScenario(page, 'canvas');
  const ready = await page.evaluate(() => window.frameByFrameFixture.ready());
  expect(ready.bindings['canvas']?.renderer).toBe('canvas');

  const decoder = page.locator('video[data-fbf-decoder]');
  await expect(decoder).toHaveCount(1);
  await expect(decoder).toHaveAttribute('aria-hidden', 'true');
  await expect(decoder).toHaveAttribute('inert', '');
  await expect(decoder).toHaveCSS('position', 'fixed');
  await expect(decoder).toHaveCSS('opacity', '0');
  await expect(decoder).toHaveCSS('pointer-events', 'none');

  try {
    await expect
      .poll(
        async () =>
          await page.evaluate(() => window.frameByFrameFixture.canvas().nonTransparentPixels),
      )
      .toBeGreaterThan(0);
  } catch (error) {
    const diagnostics = await page.evaluate(diagnoseCanvas).catch(String);
    console.error('Canvas diagnostics', JSON.stringify(diagnostics));
    throw error;
  }
  const initial = await page.evaluate(() => window.frameByFrameFixture.canvas());
  expect(initial.width).toBe(initial.clientWidth);
  expect(initial.height).toBe(initial.clientHeight);

  await page.evaluate(() => {
    window.frameByFrameFixture.setCanvasCssWidth(240);
    window.frameByFrameFixture.refresh();
  });
  await page.evaluate(() => window.frameByFrameFixture.settle());
  await expect
    .poll(async () => {
      const resized = await page.evaluate(() => window.frameByFrameFixture.canvas());

      return {
        grew: resized.clientWidth > initial.clientWidth,
        matchesClientWidth: resized.width === resized.clientWidth,
        painted: resized.nonTransparentPixels > 0,
      };
    })
    .toEqual({ grew: true, matchesClientWidth: true, painted: true });

  const resized = await page.evaluate(() => window.frameByFrameFixture.canvas());
  await page.evaluate(() => window.frameByFrameFixture.destroy());
  await expect(decoder).toHaveCount(0);
  await expectNoFixtureErrors(page);
  console.log(
    'Canvas renderer verified',
    JSON.stringify({ initial, resized, decoderRemoved: true }),
  );
  const summary = process.env['GITHUB_STEP_SUMMARY'];
  if (summary && process.env['NATIVE_CANVAS_PROBE'] === '1') {
    await appendFile(
      summary,
      `\n### Canvas renderer · ${browserName} · passed\n\n` +
        `The 20 × 20 sample contained ${String(initial.nonTransparentPixels)} non-transparent pixels ` +
        `at first draw and ${String(resized.nonTransparentPixels)} after resize. ` +
        'The hidden decoder was removed on destroy.\n',
    );
  }
});

test('disables, reloads, destroys, and detaches the custom scroll source', async ({ page }) => {
  await setupScenario(page, 'lifecycle');
  await page.evaluate(() => window.frameByFrameFixture.ready());
  expect((await fixtureMetrics(page)).scrollListenerAdds).toBe(1);

  await page.evaluate(() => window.frameByFrameFixture.scrollSource(0, 0.35));
  const beforeDisable =
    (await fixtureState(page)).bindings['lifecycle']?.resolution?.targetTime ?? 0;
  const disabled = await page.evaluate(() => window.frameByFrameFixture.disable());
  expect(disabled.status).toBe('disabled');

  await page.evaluate(() => window.frameByFrameFixture.scrollSource(0, 1));
  expect((await fixtureState(page)).bindings['lifecycle']?.resolution?.targetTime).toBe(
    beforeDisable,
  );

  const enabled = await page.evaluate(() => window.frameByFrameFixture.enable());
  expect(enabled.status).toBe('ready');
  await expect
    .poll(async () => (await fixtureState(page)).bindings['lifecycle']?.resolution?.targetTime ?? 0)
    .toBeGreaterThan(0.35);

  const unloaded = await page.evaluate(() => window.frameByFrameFixture.unload());
  expect(unloaded.bindings['lifecycle']?.loadState).toBe('unloaded');
  await page.evaluate(() => window.frameByFrameFixture.load());
  await page.evaluate(() => window.frameByFrameFixture.ready());

  const updatesBeforeDestroy = (await fixtureMetrics(page)).updates.length;
  const destroyed = await page.evaluate(() => window.frameByFrameFixture.destroy());
  expect(destroyed.status).toBe('destroyed');
  const destroyedMetrics = await fixtureMetrics(page);
  expect(destroyedMetrics.scrollListenerRemoves).toBe(destroyedMetrics.scrollListenerAdds);

  await page.evaluate(() => window.frameByFrameFixture.scrollSource(0, 0));
  expect((await fixtureMetrics(page)).updates).toHaveLength(updatesBeforeDestroy);
  await expectNoFixtureErrors(page);
});
