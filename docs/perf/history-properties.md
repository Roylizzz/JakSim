# Historical regression properties at 1ecf149

The baseline has 92 reachable commits. The [historical ledger](bug-ledger.md) already documents 55 bug families including branch-only fixes. This addendum tracks five families tested in this change. It does not assert coverage of the other 50 or every bug in the 92 commits. External issues were not reviewed. The ledger's original HEAD refers to an older revision.

Run from the repo root on Node 26.12.1. The first command passed all five cases. The second killed all seven mutations, each via the expected property alone. It uses Node module load hooks in isolated subprocesses and leaves the worktree untouched.

```sh
node --test tests/history-properties.test.mjs
node tests/history-mutations.mjs
```

| Ledger and fix | Root cause and minimal trigger | Executed property | Mutations detected |
|---|---|---|---|
| B-P1 ef34579 | Three r180 raycast indexes normal.array after upload nulled it | One real indexed PlaneGeometry, all 64 drop masks across position, aMeta, index, normal, uv and uv1. Skip missing required arrays, otherwise hit once. Restore original attribute identities on return and all 8 reachable injected exceptions | Remove normal masking or uv1 restoration |
| B-S7 97fb737, 6ec7a4b | A killed tab reloaded into another costly boot. Manual navigation could also count as a crash | Compare crash counts and actions against a table through depth 4, both lite states, elapsed times 1, W, W+1 ms, pagehide or kill after successful starts, reset at each node | Stop after one crash or expire at exactly W |
| B-G1 97fb737 | Using w instead of pw led to NaN in builders | 256 rotated rectangular hosts, both windings, seed 0x97fb737. Transform returned corners back into the original frame and check positive dimensions and requested inset within 0.1 mm | Rename pw to w |
| B-V4 a4309b5, b6188d8, bd7710b | Trunk checks alone miss canopy penetration near walls | 10,000 cases, seed 0x431, 16 numeric species. Reconstruct radius after pruning or species substitution. Check 1.30 m trunk and 0.42 m crown clearance and exercise all four decisions | Relax original crown check by 0.5 m |
| B-SM2 9db24fd | A moving camera produced siren-like pitch sweeps | 4,096 steps, seed 0x9db24fd. Subsonic velocity changes and ear moves within snap radius. Bound absolute log pitch change by 0.08 times elapsed seconds after initialization | Replace time-based slew limits with ±1 |

B-P1 and B-S7 exhaust bounded inputs only. The latter stops exploring after redirect or stop and does not simulate browser events or storage failure. The last three rows use deterministic sampling. The roof test covers convex rectangles because linear half-plane inequalities holding at all four corners hold over their convex hull. That argument does not cover a concave host or courtyard. The tree test covers the solver, not every placement path. None of these results proves whole-city correctness.

## Counterexamples reproduced on baseline

- B-G1. Calling safeRoofBox on [[0,0],[10,0],[10,10],[0,10]] with margin zero returns a 10 by 10 box. The documented 1.8 m minimum is a default that callers can override. place-emitter.js uses 0.7 m for one path. Changing this globally could alter placement and requires a separate visual review.
- B-V5. resolveTreeBuildingClearance({ sp: 'palem', signedDist: 60, src: 0 }) returns species 0 while resolveTreeSpeciesIndex('palem') returns 3. This is a direct helper input mismatch. No specific in-world tree was established to have reached the solver with a string.
- B-SM2. For a source at (1000,0,0) moving at (-50,0,0) m/s toward a stationary ear at the origin, delay satisfies 343t = 1000 + 50t. The two fixed-point iterations return 3.402397213 s instead of 1000/293 = 3.412969283 s. This refutes the source comment's sub-millisecond accuracy claim by a 10.57 ms error. It does not violate the pitch slew bound.
