# Ridge 1.0 planning agreement

Agreed 2026-12-27. Current work is **step 3, define the workstreams**.
Planning is active. Experience implementation, release and deployment
each need separate owner decisions. Update this status as decisions are made.

## Sequence

1. **Done. Preserve the baseline.** The functional Gantt is retired as
   Overlook-Functional-Gantt-Archive-2026-12-27.xlsx, version 18.
   Preserve it unchanged alongside the functional checkpoint b50afac.
   Its 55 release rows include 47 completed, two in progress and six
   unstarted. Ten additional post-release rows stay parked.
2. **Done. Define Ridge 1.0.** See the approved [product specification](ridge-product-specification.md).
3. **Current. Define the workstreams.** Product Experience owns shared identity,
   responsive layout, navigation and behaviour. Component Experience
   owns complete journeys on individual surfaces. Give each outcome one
   owner and record dependencies. The [saved route](ridge-experience-route.md)
   supplies candidates. Do not turn each control into an epic.
   See the [workstream agreement](ridge-workstreams.md): Product Experience
   agreed 2027-01-01; the seven Component Experience responsibilities and
   discussion method are agreed. CE1 (Personal homepage) is next.
4. **Check feasibility.** Compare the baseline with representative real
   data in an approved read-only review before locking the design. Keep
   private evidence out of Git. Identify assumptions, costs and limits.
   Compare existing solutions and a focused Home trial before committing
   to architecture. Record feasible, uncertain and deferred outcomes.
5. **Choose delivery plateaus.** Use one bounded plan if feasible.
   Otherwise each plateau ends with a usable build, agreed scope and
   effort ceiling, evidence, a stopping condition and an owner review.
   Decide to advance, correct, narrow or stop. Specify the nearest
   plateau in detail and refine later ones at those reviews.
6. **Create the new Gantt.** Only after agreeing the preceding decisions,
   build the new plan. Preserve R13 and R15 as linked interaction and
   binding acceptance work, R19 owner review, VA integrated acceptance,
   V1 regression, V2 operational safety, V3 live validation and SHIP.
   Map old IDs to their successors once. Retain the original criteria
   and unresolved holds in the [register](quality/register.md).
   Acceptance belongs to the work it verifies.

## One authoritative plan

Maintain one structured, text-editable plan in this repository. Generate
the Excel Gantt from that data. Treat workbook edits as proposals until
incorporated into the source. Never maintain competing task lists.
Use stable IDs, workstream, epic, outcome, dependencies, plateau, status,
acceptance evidence and holds. Show dependency order and parallel work
without invented dates or durations. Validate references and cycles.
Stamp exports with the source revision so stale copies are recognizable.

At step 6 verify a small edit, regeneration, readback and rollback from
both Instant and Medium sessions. Do not assume either environment's
capabilities. If rendering is unavailable, preserve the Git edit, mark
the export stale and regenerate when available. Keep the archived workbook
out of this workflow. The exact data format and renderer remain open.

## Protect scope during execution

For each discovery, compare it with the agreed outcome before scheduling it.

- Correct a reproducible defect within the affected work and retest.
- For a necessary prerequisite, identify the blocked criterion, effort
  and trade-off. Obtain agreement on any scope or budget change.
- Substitute a better method when it preserves outcomes, boundaries and
  acceptance requirements. Record consequential decisions.
- Park optional improvements for post-1.0 review. A new product goal
  requires an explicit owner decision and a documented change to scope.

Keep existing quality, safety, live-access and reviewer approval rules.
Do not quietly reduce evidence requirements to fit an effort ceiling.
At each checkpoint record the build, outcomes, remaining gaps and next
decision. The [roadmap](roadmap.md) preserves earlier decisions.

## Planning references

- [GOV.UK Service Manual](https://www.gov.uk/service-manual/agile-delivery/how-the-alpha-phase-works)
  informs the early test of risky assumptions with focused prototypes.
- [Shape Up, Set Boundaries](https://basecamp.com/shapeup/1.2-chapter-03)
  informs the effort ceiling and explicit trade-offs. Ridge does not
  adopt a mandatory calendar cadence.
