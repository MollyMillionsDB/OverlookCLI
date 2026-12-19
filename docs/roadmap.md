# Development roadmap

Finite development project; execution in numbered order. Historical Phase 0
and Phase 1A–1E references in earlier evidence correspond to steps 1 and 2.
The former Phase 2 monitoring integration is now steps 3–8, the former
Phase 3 dashboard is step 9 and the former Phase 4 concept is step 10.

| Step | Deliverable | Acceptance |
| --- | --- | --- |
| 1 | Research and design | Complete; approved architecture |
| 2 | Discovery foundation and live installation | Complete; 0.1.0rc2 on Linux; operator acceptance |
| 3 | Mount identity correction | Synthetic collisions, nested binds, ambiguity and scope tests |
| 4 | Existing monitor state collection | Bounded read-only adapter, allowlisted status, missing/denied/malformed tests |
| 5 | Health and freshness semantics | Separate observation, health and freshness; **A:** live discovery and monitor parity |
| 6 | Reusable relationship analysis | Stable identities, coverage, direct vs inferred edges, stopped-container declarations |
| 7 | Additional operational checks | Evidence-driven reusable checks; **B:** live scoped and broad results |
| 8 | Evaluate monitoring consolidation | **C:** preserve native checks unless demonstrable benefit, parity and rollback; separately approve replacements |
| 9 | Dashboard | **D:** isolated tests and separately approved self-hosted deployment, no privileged web access |
| 10 | Snapshots and semantic drift | **E:** equivalent-scope comparison, privacy, local retention and live acceptance |

Each gate requires Linux tests and actual operator evidence where live
validation is specified. Continue independent isolated work while a gate is
pending, without calling it accepted. No automatic uploads, remediation,
notifications or changes to native supervisors. Private selectors and deployment
specifics belong in operator configuration. Prefer existing checks over
additional implementations. Stop at final acceptance, handing off ongoing
operation separately.

## Checkpoint

Steps 1–2 complete. Installed baseline 0.1.0rc2, revision
[0b4d9b0](https://github.com/MollyMillionsDB/OverlookCLI/commit/0b4d9b0f72fdcb44b3057d70eced299a6a793869).
[Linux CI](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50099118438)
passed 28 tests on Python 3.10 and 3.14 and install/container smoke tests.
Step 3 implemented in [1f4cdce](https://github.com/MollyMillionsDB/OverlookCLI/commit/1f4cdce8aa98f5adc8e15a8fa98e13a92202ccff). Local Python 3.14: 25 passed, six Linux-only skips. [Linux CI 50514476716](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50514476716) succeeded. Steps 4–5 implemented in [d4fd8f2](https://github.com/MollyMillionsDB/OverlookCLI/commit/d4fd8f2ee4ea2904168d883b0f0e61d017e87ecf): the monitor adapter projects counts and boot-aware freshness, never invokes the checker. Local Python 3.14: 30 passed, six Linux-only skips. Linux CI 50514832869 found the new module missing from the installer allowlist; corrected in [058ac7b](https://github.com/MollyMillionsDB/OverlookCLI/commit/058ac7bfc09a2aac5e661725a09c11bfb9c955ff), also exercising unsafe-state rejection. [Corrected Linux CI 50515013485](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50515013485) passed both Python versions, 36 unit tests, installation/rollback and synthetic root-owned monitor state checks (including permission, symlink and FIFO rejection). Milestone A pending operator validation of rc3. Step 6 isolated development can proceed separately, without deploying before A. Existing monitors unchanged.

Step 6 isolated branch [`step-6-relationships`](https://github.com/MollyMillionsDB/OverlookCLI/tree/step-6-relationships), foundation [d48e68f](https://github.com/MollyMillionsDB/OverlookCLI/commit/d48e68f35300de9d56dbd86e776180937746233f), adds allowlisted declared bind sources/destinations/modes including stopped containers. Local tests passed (30 passed, six Linux-only skips); Linux CI pending. Next: reusable path analysis, coverage, namespace and unit relationship evidence. Keep this branch off live main until milestone A evidence arrives. Operator request issued once for A; continue isolated work without requesting the same evidence again.
