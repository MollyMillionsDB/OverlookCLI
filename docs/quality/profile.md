# OverlookCLI and Ridge quality profile

Use the [standard](standard.md) with the existing [discovery contract](../design.md),
[dashboard review guide](../../dashboard/README.md) and [roadmap](../roadmap.md).
This baseline identifies durable boundaries. Use the [journeys and checks](journeys.md) for supported outcomes.
No item here asserts that the product has passed review.

## Ridge 1.0 scope

Use the [standalone release plan](../roadmap.md#ridge-10-plan). Run core
journeys on a clean installation with no KB, publisher, task provider or
Docker requirement. Repeat with legacy configuration and verify KB access
stays inactive. Retain prototype KB tests as regression evidence. Any reachable
private path still blocks core acceptance until isolated or verified.
The deferred KB review remains mandatory before enabling those capabilities.

Before changing a Ridge surface, find its task in the [decision table](references.md#ridge-10-decisions)
and use the corresponding [release checks](journeys.md#ridge-10-checks).
Read the linked comparison if the choice is unclear. Record departures with
evidence. Trial values are starting points for rendered checks. Older research
follow-ups and prototype examples do not add release requirements.

## What must remain dependable

- **Discovery.** Keep the local, read-only standard-library CLI usable on its
  own. Test unfamiliar services, overlapping names, multiple routes and
  incomplete inventories. Compare identities as well as counts. A missing
  result cannot establish health, absence or recovery. Distinguish observed,
  declared and inferred relationships. Respect collection and privacy limits.
- **Monitoring and storage.** Separate a running process, a health result,
  a timer's state and the last job outcome. Give the scope and age of evidence.
  Explain unknowns to the extent supported. When a native declaration establishes an expectation, reconcile it with
  observed state independently of downstream consumers. Distinguish intentional
  inactivity, failed activation and incomplete discovery. Distinguish local capacity, remote
  filesystems and alternative views of the same data. Preserve native monitors,
  scheduling and notifications.
- **Dashboard.** Keep Ridge legible and usable with real content lengths,
  keyboard, pointer and narrow screens. Explain the effect and scope of settings.
  Verify navigation, return paths, unsaved edits and recovery. Confirm ordinary
  service changes are reflected without editing source code.
- **State and integrations.** Keep persistent state bounded. Exercise invalid
  state, parallel edits, interrupted saves, restart and compatibility. Use
  synthetic secrets to check exposure. Keep private connection data separate
  from presentation preferences. Check a disconnected source and recovery
  without losing unrelated functionality. Keep knowledge access independent
  of publishing. Never weaken a service's protections to make an embed work.

## Review resources

Use [reference designs and architecture decisions](references.md) when
choosing patterns, the [review procedure](review.md) for milestone checks
and the [offline assessment](offline.md) for initial evidence and live scope.
Track changes in the [register](register.md).

## Evidence by scope

Use the repository's synthetic tests and the relevant browser suites in
[CI](../../.github/workflows/test.yml). For dashboard work, inspect the built
UI yourself before handoff. A simulated remote client establishes only the
simulated path. Report the build and scope tested. Keep real host details,
screenshots, tokens and raw evidence outside public records.

Check each deliverable against its own criteria. When work crosses boundaries,
test both sides together. A completed prototype, a passed review and permission
to deploy are separate decisions. Keep existing installation, live validation,
monitoring and deployment gates. This standard grants no operational permissions.

## Applying the entry questions

| Assignment | Route |
| --- | --- |
| Explain existing CLI output | Ordinary use. Reassess if proposing a behavioural fix. |
| Correct spelling in a guide | Check the edit in context. No full review. |
| Rename a settings toggle | Check its meaning and operate it in the rendered view. |
| Change a one-line save default | Check shared state, existing settings, failure and recovery. |
| Add support for a new service | Test a second unfamiliar configuration and reconcile discovery with display. |
| Assess a release | Review independently and separate synthetic evidence from live results. |
