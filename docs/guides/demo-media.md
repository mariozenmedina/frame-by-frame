# Demo media: sources, credits, and preparation

The tutorial uses four short silent excerpts from two open films. These assets have their own
license; the library's MIT license does not replace the films' Creative Commons terms.

| Film                            | Attribution                                      | Source and terms                                                                                                                                                               |
| ------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Big Buck Bunny (2008)           | © 2008 Blender Foundation / www.bigbuckbunny.org | [Official project and license](https://peach.blender.org/about/), [official download](https://download.blender.org/peach/bigbuckbunny_movies/big_buck_bunny_480p_h264.mov.zip) |
| Sintel (2010), trailer excerpts | © Blender Foundation / durian.blender.org        | [Official sharing terms](https://durian.blender.org/sharing/), [official trailer](https://download.blender.org/durian/trailer/sintel_trailer-720p.mp4)                         |

Both excerpts are used under [Creative Commons Attribution 3.0 Unported](https://creativecommons.org/licenses/by/3.0/).
The original films and their creators do not endorse this project. No original audio, logos,
or full-film credit sequences are redistributed. The material is excerpted for interactive
technical demonstrations, not presented as an unmodified complete film.

## Derivatives

All four clips were trimmed to four seconds, stripped of audio and metadata, resized to 854 pixels
wide, resampled to constant 24 FPS, and encoded as H.264 baseline / yuv420p. A keyframe appears
every six frames (0.25 seconds), with scene-cut keyframes disabled and MP4 faststart enabled.
JPEG posters are derived from the first frame. The source aspect ratio is retained.

| File                 | Source interval               | Purpose                             |
| -------------------- | ----------------------------- | ----------------------------------- |
| `bunny-meadow.mp4`   | Big Buck Bunny, 32–36 seconds | Single clip and first sequence clip |
| `bunny-forest.mp4`   | Big Buck Bunny, 62–66 seconds | Reverse-time example                |
| `sintel-journey.mp4` | Sintel trailer, 20–24 seconds | Second sequence clip                |
| `sintel-detail.mp4`  | Sintel trailer, 13–17 seconds | Easing example                      |

Exact byte counts, SHA-256 digests and source offsets are checked into
[the media manifest](../../site/public/media/manifest.json). The last requested frame is
`95 / 24` seconds, inside the four-second asset. Snapping uses 24 FPS, the actual encoded rate.
This is a deliberate lightweight demonstration profile, not proof that arbitrary production
media will scrub equally well.

## Reproduce

Download the official ZIP and trailer above into ignored `.cache/site-media/`. Extract the ZIP
to `.cache/site-media/bunny/` and name the trailer `.cache/site-media/sintel.mp4`. Then run:

```sh
pnpm generate:site-media
```

The script uses the same digest-pinned FFmpeg Docker image as the browser fixtures, with networking
disabled during encoding. Original downloads are not committed or included in the static site.
Only the compact derivatives, posters, manifest and this attribution are distributed.
