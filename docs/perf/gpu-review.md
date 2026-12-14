# GPU and post-processing audit against 1ecf149

## Attachment reduction

Three r180's GTAOPass constructs two depth-backed targets. JakSim configures
both as half-resolution R8. AO and Poisson denoise both disable depth tests
and writes, and sample the scene depth texture. The only relevant output of
each fullscreen draw is its red channel. Removing the two private depth
attachments therefore leaves shader inputs, depth decisions and color
operations unchanged. The scene target retains its depth texture.

Run `node --test tests/post-target-inventory.test.mjs`. The test uses the
installed GTAOPass, checks the external depth bindings, then resizes the
targets through full activity, idle shrink and restoration. Nominal figures
at a 1512 × 945 drawing buffer, assuming four bytes per depth texel:

| Pair of 756 × 473 targets | Bytes |
| --- | ---: |
| R8 plus depth before | 3,575,880 |
| R8 after | 715,176 |
| Difference | 2,860,704 |

This is an attachment calculation. No physical-memory or frame-rate gain
has been measured here. Profiles without GTAO allocate neither target.
In-memory mutations restoring the depth attachments and dropping the
previous cloud target failed the two respective tests.

## Reading the counters

HUD and detailed inventory now share one list. The old accounting omitted
previous cloud and cirrus targets, used the wrong SMAA field names for r180,
treated R8 as RGBA8, and omitted the resolve storage of a separate MSAA
framebuffer. The old detailed view also filtered small targets. Compare
before/after using the same accounting, or compare individual descriptors.
An increase in reported MiB across the change can reflect corrected counters.

The new figure covers configured 2D post and shadow targets, including
small idle targets. It estimates nominal storage, including single-sample
resolve storage on Three's separate renderbuffer path. It cannot observe
driver padding, compression, lazy allocation, actual sample rounding,
transient tile memory, the default framebuffer, or non-target resources.
The depthCopy wrapper references the existing scene depth texture.

## Render path and remaining risks

- Weather LUT updates at 50 or 125 ms intervals. The scene may bypass
  the color copy when subsequent draws avoid depth feedback.
- Optional GTAO and denoise feed the contact-shadow composite. Volumetrics
  precede TAA in composer registration despite a contrary inline comment.
  They use the clean projection and reuse alternating stationary ray samples.
- HDR sanitization, opt-in SMAA or TAA, cloud composition, bloom, optional
  World B cel shading, bokeh and grade follow. Precipitation, contrails and
  lightning can draw into the input buffer. Removing a copy without testing
  those paths risks a framebuffer feedback loop or corrupted history.
- Existing skyline hysteresis, vegetation bands and street furniture batches
  do not establish a bound on silhouette error under perspective. No new
  geometric proxy or pass fusion was accepted without matched GPU and image
  measurements. The historical M4 ablations in overhaul-2-baseline.md point
  to the scene pass. Their per-pass timings overlap and cannot be summed.
