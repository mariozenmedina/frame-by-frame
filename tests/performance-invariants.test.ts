import { describe, expect, it, vi } from 'vitest';

import { SourceRegistry, SourceScheduler } from '../src/scroll/source-scheduler.js';
import { createController } from '../src/core/controller.js';
import { createNativeVideoRenderer } from '../src/media/video-renderer.js';
import { FakeVideoElement } from './helpers/fake-video.js';
import { createFakeScrollEnvironment } from './helpers/fake-scroll-source.js';
import type { FrameByFrameUpdateEvent } from '../src/types.js';

describe('deterministic performance invariants', () => {
  it('avoids unused snapshots and preserves subscribed event state during multi-binding scroll', async () => {
    const environment = createFakeScrollEnvironment();
    const targets = Array.from({ length: 10 }, () => new FakeVideoElement());
    let stateReads = 0;
    const controller = createController(
      {
        axes: {
          y: {
            bindings: targets.map((target, index) => ({
              id: `binding-${String(index)}`,
              target: target.asVideo(),
              clips: [{ id: 'clip', sources: [{ src: '/clip.mp4' }] }],
              segments: [{ scroll: [0, 10] as const, media: [0, 10] as const }],
            })),
          },
        },
      },
      {
        resolveSource: () => environment.resolved,
        sourceRegistry: new SourceRegistry(vi.fn()),
        reportAsyncError: vi.fn(),
        supportedRenderers: new Set(['video']),
        createRenderer: (config, onEvent, activity) => {
          const renderer = createNativeVideoRenderer(
            config,
            { target: config.target as HTMLVideoElement, owned: true, release: vi.fn() },
            onEvent,
            undefined,
            activity,
          );
          const getState = renderer.getState.bind(renderer);
          vi.spyOn(renderer, 'getState').mockImplementation(() => {
            stateReads++;
            return getState();
          });
          return renderer;
        },
      },
    );
    await controller.mount();
    for (const target of targets) {
      target.duration = 10;
      target.emit('loadedmetadata');
      target.emit('loadeddata');
    }
    stateReads = 0;
    environment.element.scrollTop = 5;
    environment.element.emitScroll();
    environment.frameHost.flush();
    expect(stateReads).toBe(0);
    for (const target of targets) {
      expect(target.seekAssignments).toEqual([5]);
      target.emit('seeked');
    }
    expect(stateReads).toBe(0);
    const updates = vi.fn<(event: FrameByFrameUpdateEvent) => void>();
    const unsubscribe = controller.on('update', updates);
    environment.element.scrollTop = 6;
    environment.element.emitScroll();
    environment.frameHost.flush();
    expect(stateReads).toBe(10);
    expect(updates).toHaveBeenCalledOnce();
    expect(updates.mock.calls[0]?.[0].reason).toBe('scroll');
    expect(updates.mock.calls[0]?.[0].state.bindings['binding-0']).toMatchObject({
      appliedTime: 6,
      seeking: true,
    });
    unsubscribe();
    stateReads = 0;
    for (const target of targets) target.emit('seeked');
    environment.element.scrollTop = 7;
    environment.element.emitScroll();
    environment.frameHost.flush();
    expect(stateReads).toBe(0);
    expect(updates).toHaveBeenCalledOnce();
    expect(controller.getState().bindings['binding-0']?.appliedTime).toBe(7);
    controller.destroy();
  });

  it('keeps scroll-burst work constant across event and subscriber counts', () => {
    const environment = createFakeScrollEnvironment();
    let metricReads = 0;
    let frameRequests = 0;
    const metricsTarget = {
      get scrollLeft(): number {
        metricReads += 1;
        return 50;
      },
      get scrollTop(): number {
        metricReads += 1;
        return 100;
      },
      get scrollWidth(): number {
        metricReads += 1;
        return 300;
      },
      get scrollHeight(): number {
        metricReads += 1;
        return 500;
      },
      get clientWidth(): number {
        metricReads += 1;
        return 100;
      },
      get clientHeight(): number {
        metricReads += 1;
        return 100;
      },
    };
    const scheduler = new SourceScheduler(
      {
        ...environment.resolved,
        metricsTarget,
        requestFrame: (callback): number => {
          frameRequests += 1;
          return environment.frameHost.requestAnimationFrame(callback);
        },
      },
      vi.fn(),
    );

    scheduler.refresh();
    expect(metricReads).toBe(6);
    metricReads = 0;

    const subscribers = Array.from({ length: 100 }, () => vi.fn());
    const unsubscribers = subscribers.map((subscriber) => scheduler.subscribe(subscriber));
    expect(environment.element.listeners).toHaveLength(1);

    for (let index = 0; index < 1_000; index += 1) {
      environment.element.emitScroll();
    }

    expect(frameRequests).toBe(1);
    expect(environment.frameHost.callbacks).toHaveLength(1);
    expect(metricReads).toBe(0);

    environment.frameHost.flush();

    expect(metricReads).toBe(2);
    for (const subscriber of subscribers) {
      expect(subscriber).toHaveBeenCalledOnce();
    }

    for (const unsubscribe of unsubscribers) {
      unsubscribe();
    }
    expect(environment.element.listeners).toHaveLength(0);
  });
});
