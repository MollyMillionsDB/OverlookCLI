# Contributor guide

OverlookCLI is a local read-only Linux discovery library and CLI. Keep public
code, docs, CI and fixtures generic. Never commit real reports, deployment
profiles, credentials, private paths or host identifiers.

For Ridge planning or changes, first read the [current planning agreement](docs/ridge-planning.md).
Read the [authoritative product specification](docs/ridge-product-specification.md) before Ridge design or planning.
Check the active step and scope before scheduling work. The functional
Gantt is historical. Keep the next plan in Git and derive the visual Gantt
from it. Routine work within approved scope needs no new planning cycle.

## Does this assignment involve development?

Check at intake and again if the work changes. Would you do any of the following?

- Design, implement, review or fix a capability, including a one-line fix?
- Change a UI, report, default, error message or interaction?
- Change what is collected, stored, transformed, exposed or integrated?
- Choose an architecture, dependency, deployment or migration approach?
- Define expected behaviour, tests, acceptance or reusable development rules?
- Make a decision affecting reliability, privacy, security or compatibility?

**One yes is enough.** Before the affected work, read the
[quality standard](docs/quality/standard.md), the
[project profile](docs/quality/profile.md) and relevant
[open findings](docs/quality/register.md). Apply the smallest review that
covers the actual risk. Use the same route for equivalent risks outside
this list. Carry it through implementation, verification and handoff.

For ordinary usage questions, read-only operation or typo-only edits that
leave meaning unchanged, continue below. No separate intake report is needed.

## Project conventions

Start with the smallest sufficient context. For usage see README.md, then
python3 -m overlook --list or --describe NAME. Reuse reliable current evidence.
For changes inspect relevant tests and modules. Consult docs/design.md when
changing contracts, privacy, execution or architecture. Update the authoritative
reference alongside behavior. Keep examples runnable and record meaningful
limitations, recovery and verification evidence without a work diary.

Prefer a scoped profile for recurring combinations. Recommend one when repeated
investigations converge. Keep local selectors in operator-owned profiles.
Add a collector only for reusable missing observations. Keep one-off diagnostics
separate. Use the registry for metadata, the shared executor for subprocesses
and the report envelope for timing, diagnostics and status. Preserve zero,
false and observed empty inventories. Distinguish missing evidence from health.
Never infer recovery from an incomplete result.
When adding a runtime module, update the installer's explicit file allowlist
in tools/deploy.py. Do not copy whole source directories as root.

Use Python 3.10+ standard library. No shell, arbitrary commands, auto-elevation,
network probes, raw logs, environment dumps, configuration contents, mounted
payload access or unbounded capture. Allowlist fields before rendering.
Keep detection, policy, delivery and administration outside discovery.
Native supervisors retain ownership. Existing monitoring stays authoritative
until separately approved changes pass parity and rollback checks.

Run python3 -m unittest discover -v using synthetic fixtures. Cover denied,
missing, malformed, truncated and timed-out inputs, privacy canaries and
output compatibility. Version incompatible report changes. Verify Linux behavior
before deployment. Installation, live validation, monitoring integration and
dashboard work each require their own acceptance gate. Never upload observations
or automatically edit an operator's documentation.

## Autonomous branch

On assembly/ridge-autonomous follow the [autonomous execution experiment](docs/roadmap.md#autonomous-execution-experiment-2026-12-22). Checkpoint commits are recovery points, not approval gates. Stop and obtain explicit owner approval before spawning any additional agent. Preserve all operational and acceptance boundaries.
