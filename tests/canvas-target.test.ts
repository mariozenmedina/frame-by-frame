import { describe, expect, it } from 'vitest';

import { compileControllerConfig } from '../src/core/controller-config.js';
import {
  CanvasTargetRegistry,
  resolveCanvasDecoder,
  resolveCanvasTarget,
} from '../src/media/canvas-target.js';
import { VideoTargetRegistry } from '../src/media/video-target.js';
import {
  FakeCanvasElement,
  FakeMediaContainer,
  FakeMediaDocument,
  FakeVideoElement,
  installDocument,
} from './helpers/fake-video.js';

import type { ControllerBindingConfig, ControllerConfig } from '../src/core/controller-config.js';

const firstBinding = (config: ControllerConfig): ControllerBindingConfig => {
  const binding = config.bindings[0];

  if (binding === undefined) {
    throw new Error('Expected one compiled binding.');
  }

  return binding;
};

const compileBinding = (target: HTMLCanvasElement, decoderTarget?: HTMLVideoElement) =>
  firstBinding(
    compileControllerConfig(
      {
        axes: {
          y: {
            bindings: [
              {
                id: 'canvas',
                renderer: 'canvas',
                target,
                clips: [{ id: 'clip', sources: [{ src: '/clip.mp4' }] }],
                canvas: { ...(decoderTarget === undefined ? {} : { decoderTarget }) },
                segments: [{ scroll: [0, 1], media: [0, 1] }],
              },
            ],
          },
        },
      },
      new Set(['video', 'canvas']),
    ),
  );

describe('canvas targets', () => {
  it('claims supplied canvas and decoder targets and releases both', () => {
    const document = new FakeMediaDocument();
    const canvas = new FakeCanvasElement(document);
    const decoder = new FakeVideoElement();
    const host = new FakeMediaContainer(document);
    host.appendChild(decoder.asVideo());
    decoder.style.cssText = 'width: 100%';
    const config = compileBinding(canvas.asCanvas(), decoder.asVideo());
    const canvasRegistry = new CanvasTargetRegistry();
    const videoRegistry = new VideoTargetRegistry();
    const canvasHandle = resolveCanvasTarget(config, canvasRegistry);
    const decoderHandle = resolveCanvasDecoder(config, canvasHandle.target, videoRegistry);

    expect(canvasHandle).toMatchObject({ target: canvas, owned: false });
    expect(decoderHandle).toMatchObject({ target: decoder, owned: false });
    expect(() => resolveCanvasTarget(config, canvasRegistry)).toThrow(
      expect.objectContaining({ code: 'TARGET_CONFLICT' }),
    );

    decoderHandle.release();
    canvasHandle.release();
    expect(host.children).toEqual([decoder]);
    expect(decoder.attributes.size).toBe(0);
    expect(decoder.style.cssText).toBe('width: 100%');
    expect(document.body.children).toEqual([]);
    expect(() => resolveCanvasTarget(config, canvasRegistry)).not.toThrow();
  });

  it('mounts only the owned decoder in the canvas document and releases it once', () => {
    const document = new FakeMediaDocument();
    const container = new FakeMediaContainer(document);
    const config = firstBinding(
      compileControllerConfig(
        {
          axes: {
            y: {
              bindings: [
                {
                  id: 'created',
                  renderer: 'canvas',
                  mountTo: container.asElement(),
                  clips: [{ id: 'clip', sources: [{ src: '/clip.mp4' }] }],
                  segments: [{ scroll: [0, 1], media: [0, 1] }],
                },
              ],
            },
          },
        },
        new Set(['video', 'canvas']),
      ),
    );
    const canvasHandle = resolveCanvasTarget(config, new CanvasTargetRegistry());
    const decoderHandle = resolveCanvasDecoder(
      config,
      canvasHandle.target,
      new VideoTargetRegistry(),
    );

    expect(canvasHandle.owned).toBe(true);
    expect(container.children).toEqual([canvasHandle.target]);
    expect(decoderHandle.owned).toBe(true);
    expect(document.body.children).toEqual([decoderHandle.target]);
    expect(decoderHandle.target.getAttribute('aria-hidden')).toBe('true');
    expect(decoderHandle.target.getAttribute('inert')).toBe('');
    expect(decoderHandle.target.style.cssText).toContain('position:fixed');
    expect(decoderHandle.target.style.cssText).toContain('opacity:0');
    expect(document.created).toContain(decoderHandle.target);

    decoderHandle.release();
    decoderHandle.release();
    expect(document.body.children).toEqual([]);
    expect(decoderHandle.target.parentNode).toBeNull();
    canvasHandle.release();
    expect(container.children).toEqual([]);
  });

  it('releases the decoder claim if the document refuses insertion', () => {
    const document = new FakeMediaDocument();
    const canvas = new FakeCanvasElement(document).asCanvas();
    const registry = new VideoTargetRegistry();
    document.body.appendChild = () => {
      throw new Error('Insertion failed');
    };
    expect(() => resolveCanvasDecoder(compileBinding(canvas), canvas, registry)).toThrow(
      'Insertion failed',
    );
    const decoder = document.created[0]?.asVideo();
    if (!decoder) throw new Error('Expected the attempted decoder');
    const supplied = resolveCanvasDecoder(compileBinding(canvas, decoder), canvas, registry);
    expect(supplied.target.parentNode).toBeNull();
    supplied.release();
  });

  it('resolves selector references only when targets are mounted', () => {
    const document = new FakeMediaDocument();
    const canvas = new FakeCanvasElement(document);
    const decoder = new FakeVideoElement();
    document.selections.set('#canvas', canvas);
    document.selections.set('#decoder', decoder);
    const restore = installDocument(document);

    try {
      const config = firstBinding(
        compileControllerConfig(
          {
            axes: {
              y: {
                bindings: [
                  {
                    id: 'selected',
                    renderer: 'canvas',
                    target: '#canvas',
                    canvas: { decoderTarget: '#decoder' },
                    clips: [{ id: 'clip', sources: [{ src: '/clip.mp4' }] }],
                    segments: [{ scroll: [0, 1], media: [0, 1] }],
                  },
                ],
              },
            },
          },
          new Set(['video', 'canvas']),
        ),
      );
      const canvasHandle = resolveCanvasTarget(config, new CanvasTargetRegistry());
      const decoderHandle = resolveCanvasDecoder(
        config,
        canvasHandle.target,
        new VideoTargetRegistry(),
      );

      expect(canvasHandle.target).toBe(canvas);
      expect(decoderHandle.target).toBe(decoder);
      decoderHandle.release();
      canvasHandle.release();
    } finally {
      restore();
    }
  });

  it('rejects a resolved target that is not a canvas', () => {
    const document = new FakeMediaDocument();
    const canvas = new FakeCanvasElement(document);
    const config = compileBinding(canvas.asCanvas());
    const invalidConfig = { ...config, target: new FakeVideoElement().asVideo() };

    expect(() => resolveCanvasTarget(invalidConfig, new CanvasTargetRegistry())).toThrow(
      expect.objectContaining({ code: 'INVALID_TARGET_TYPE' }),
    );
  });
});
