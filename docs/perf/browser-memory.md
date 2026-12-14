# Browser memory follow-up, December 14

The report was memory exhaustion while opening JakSim in a Mac browser. The original browser session was unavailable. These are reproducible Node measurements on Apple M4, Node 26.12.1, with no claim that a specific browser process or GPU hit its limit.

| Observation | Parent 88a2e1b | Follow-up |
|---|---:|---:|
| Synthetic queue, peak decoded bytes waiting for publication | 17,534,592 | 1,131,264 |
| Same geometry, updates until all 64 staged | 65 | 65 |
| Extra backing stores while decoding actual paired surface and height textures | 48,631,468 B | 0 B |
| 250,000 synthetic placement records, heap plus array buffer delta after GC | 34,065,096 B | 20,235,296 B |

The queue experiment uses a fake worker, 282,816 bytes per mesh, 1,131,264 bytes admission target and one publication per frame. The earlier worker counter stopped counting after a reply. Reservations now span queued work, worker execution, and staging until publication or discard. This bounds raw codec work by the larger of the configured limit and the largest individual mesh, which must run alone if oversized. The desktop default is 56 MiB. Blob copies, codec internals, GPU residency and other scene resources are separate. Desktop tile generation also waits for pack pressure to clear.

The paired views use one transferable source buffer of 48,631,708 bytes until both texture consumers release it. Per-worker serialization can delay loads when several assets are requested at once. Placement rows keep double precision until the final float descriptor. This benchmark excludes the rest of the street scene. Both comparisons produced matching SHA-256 output hashes. The observations overlap in time and cannot be added into an estimate of overall savings.

Run from the project root after compilation.

```sh
node --expose-gc scripts/bench-browser-memory.mjs
node --test tests/cold-pressure.test.mjs tests/decode-pressure.test.mjs tests/placement-pages.test.mjs tests/boot-guard.test.mjs
node scripts/e2e/memory.mjs --profile desktop
```

For the queue control, copy scripts/bench-codec-pressure.mjs to the parent revision and invoke pressureProbe() from the module. The other two controls are included in the benchmark itself. See [raw results](run3/memory.json). The integration run passed 1,199 tests with five skips, strict performance audit, geometry audit and production build. The additional diagnostic test passed separately with all 13 focused tests. Browser profiling was blocked by localhost listen EPERM. Rendering, whole-tab peak, visual parity, and crash resolution remain unverified.

Open the same origin with ?diag=1 to inspect prior startup steps without loading the city. On browsers exposing performance.memory the log now includes the highest JS heap sample taken at completed steps. The value excludes GPU and worker memory and can miss a peak inside an unfinished step. Local diagnostics have no remote upload. Roll back this follow-up by building 88a2e1b in a clean worktree.
