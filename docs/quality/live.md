# Ridge 9M.21 • Live review and repair proposal

Review performed on the owner-started temporary lab using the
[9M.21 launcher revision](https://github.com/MollyMillionsDB/OverlookCLI/commit/9c1b355442807d03077fea4ce6b3ad66f2082551).
The revision comes from the launch procedure. Coverage independently displayed
installed CLI 0.1.0rc7. No runtime build fingerprint was verified. Read-only
assessment only. No shared saves, task changes, note bodies or external client
operations. See the [offline assessment](offline.md) and [register](register.md).

## Q7b • Browser observations

- Inspected Home at 1040 and 325 CSS pixels. Narrow Home kept icons and
  readable labels. Arrange replaced them with repeated arrows and long host
  names breaking mid-word. Its heading ran into the help text. Cancel
  restored the shortcuts. Home feed expansion doubled the list and Show
  fewer restored it. The pinned project appeared first. This cannot resolve
  the overflow case in QA-19.
- Preferences described server scope and showed connected sources. The Home
  toggles still omit effects. Feed presentation controls had no source setup.
  Refresh with no edits retained the preferences page. Draft safety remains
  open. QA-02, QA-05 and QA-06 reproduce in this build.
- QA-22 reproduced with a configured route alias, its visible name and an
  unrelated string. The alias found the link globally. Only the name found
  the card locally. An alias alone cannot establish a container mapping.
- Followed a Home failure to Attention, then compared Monitoring, technical
  evidence and scheduled job details. The UI separated a failed execution
  from an armed timer and explicitly withheld a cause. History showed a
  sample count and a time window. Home host timestamps advanced.
- All binds expanded from grouped folders to services to one service's exact
  paths. Back restored the service graph and Forward restored the two links.
  This exercised populated data only. Checked host layers and a container
  view separately. Restored the viewport and returned to Home.

## Q7c • Evidence boundaries

Inventory was approximately one to two minutes old during comparison.
The Coverage pass in the same capture reported zero missing and zero extra
identities in all four scoped sets. The [collector](../../overlook/collectors/infrastructure.py)
compares Docker IDs to a container listing, service and timer IDs to systemctl,
unique host targets to findmnt and device names to proc partitions. The
samples are sequential and share the collector environment. Unit files are
context. A target match does not establish a mount root, layer or access mode.

Inventory health rows reconciled with Monitoring totals. Route evidence
accounted for a route outside shortcut policy. Timer state, job result and
trigger times were consistent across views. These are shared-source checks.
A separate SSH read was denied before connection. Independent verification
of job outcomes, container health, proxy associations, mount roots and flags
remains open. At the next authorized host comparison, pair fresh native
results with the same sample interval and identities. Repeat on drift.
No release, embedding, durability or live write acceptance follows.

## Q8 • Proposed repair order

Use the linked register for individual retests. Each row groups related work
under one proposed owner. Severity describes consequences within that scope.

| Order | Severity and owner | IDs | Journeys and decision |
| --- | --- | --- | --- |
| 1 | Blocker · knowledge adapter | QA-07, QA-08 | W2, P1. Keep task writes and affected private rendering out of acceptance until targeting and exclusion pass. |
| 1 | Blocker · state adapter | QA-16 | P1. Restrict returned state to allowed fields before trusting persisted input. |
| 2 | High · CLI | QA-10, QA-11, QA-12 | C3, H3. Correct mount identity, descendant coverage and flags together. |
| 2 | High · CLI and collection | QA-09, QA-13, QA-14 | P2, C1, C4. Preserve partial results, distinct identities and rendering under failure. |
| 2 | High · preferences | QA-01, QA-15, QA-17 | S3. Protect drafts, bound retired entries and clean up failed writes. |
| 3 | Medium · service and navigation UI | QA-06, QA-20, QA-22 | S1, S2, H4. Keep identity through search and reorder. Provide recovery when empty. |
| 3 | Medium · Home and preferences | QA-05, QA-18, QA-19 | S2, F1, W1. Explain effects, refresh limits and account for overflow. |
| Decision | Medium · integrations | QA-02, QA-03 | F1, F2. Decide source setup boundary and verify direct fallback before extending either integration. |
| Investigate | Unrated · collection | QA-21 | P2. Measure isolation before proposing scheduling changes. |
| Retain | Regression · CLI | QA-04 | C2. Keep the equal-count substitution check. |

## Q9 • Check the rules against failures

The [journeys](journeys.md) already required alias lookup, but a successful
global search could conceal QA-22. The [standard](standard.md) now calls for
the same item across entry points, a true miss and recovery. Apply that test
to an unrelated alias on a second route. For QA-07 a whole-document comparison
detects a changed neighbour even when the response reports success. For QA-08
vary whitespace around a synthetic header and inspect rendered output.
For QA-10 equal target sets leave path attribution untested. These checks
distinguish the known failures without requiring a new checklist for every
edit. Validate the rules prospectively during repairs.

Owner scope decision received 2026-12-22. The priority table above is historical
assessment, not a separate execution stream. Follow the approved allocation in
[the roadmap](../roadmap.md). Isolated development is approved; deployment
and live task writes remain separately gated.
