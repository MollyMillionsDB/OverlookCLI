# Development roadmap

2026-12-30: Step 2 complete. The [Ridge product specification](ridge-product-specification.md) governs the next phase. Step 3 workstream definition is active; implementation remains parked.

Start with the [Ridge planning agreement](ridge-planning.md) for active
work. The [functional baseline](#ridge-10-plan) and earlier decisions
remain for traceability. The functional Gantt was archived on 2026-12-27.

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
Step 3 implemented in [1f4cdce](https://github.com/MollyMillionsDB/OverlookCLI/commit/1f4cdce8aa98f5adc8e15a8fa98e13a92202ccff). Local Python 3.14: 25 passed, six Linux-only skips. [Linux CI 50514476716](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50514476716) succeeded. Steps 4–5 implemented in [d4fd8f2](https://github.com/MollyMillionsDB/OverlookCLI/commit/d4fd8f2ee4ea2904168d883b0f0e61d017e87ecf): the monitor adapter projects counts and boot-aware freshness, never invokes the checker. Local Python 3.14: 30 passed, six Linux-only skips. Linux CI 50514832869 found the new module missing from the installer allowlist; corrected in [058ac7b](https://github.com/MollyMillionsDB/OverlookCLI/commit/058ac7bfc09a2aac5e661725a09c11bfb9c955ff), also exercising unsafe-state rejection. [Corrected Linux CI 50515013485](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50515013485) passed both Python versions, 36 unit tests, installation/rollback and synthetic root-owned monitor state checks (including permission, symlink and FIFO rejection). **Milestone A live accepted 2026-12-19:** operator installed rc3 and returned a complete scoped report (207 ms), all five expected producer/consumer bindings, fresh healthy monitor (8 s), zero issues/unknown/stable, delivery current and timer active/waiting. Timestamp agreed with native timer. No induced failure, independent state-file comparison or notification delivery trial. Existing monitors unchanged.

Step 6 isolated branch [`step-6-relationships`](https://github.com/MollyMillionsDB/OverlookCLI/tree/step-6-relationships), foundation [d48e68f](https://github.com/MollyMillionsDB/OverlookCLI/commit/d48e68f35300de9d56dbd86e776180937746233f), adds allowlisted declared bind sources/destinations/modes including stopped containers. Local tests passed (30 passed, six Linux-only skips); The full relationship analyzer was committed as [617d78c](https://github.com/MollyMillionsDB/OverlookCLI/commit/617d78c2be6e94bd6aa26806e742d427e09d8c4b), with [Linux CI 50529759068](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50529759068) successful. Coverage, stopped declarations, native required/wanted/ordering evidence and inferred propagated FUSE consumers are explicit. Step 7 lifecycle/pressure observations committed as [ff60e0a](https://github.com/MollyMillionsDB/OverlookCLI/commit/ff60e0a488279cfc13bb1744dcf1fbbddb4cba36), version 0.1.0rc4 candidate on the isolated branch; [Linux CI 50529940849](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50529940849) passed 46 tests on both supported Python versions, install/rollback, Docker and real scoped relationship/lifecycle smoke tests. Candidate merged to main in [9c1e37c](https://github.com/MollyMillionsDB/OverlookCLI/commit/9c1e37c4d42eeb853c10048e7cb360ca1d88ebee); [main Linux CI 50530032806](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50530032806) succeeded. **Milestone B live accepted 2026-12-19:** operator installed rc4 from revision d3be9a3. Scoped report complete in 277 ms; expected bindings matched, monitor healthy and fresh (50 s), lifecycle and PSI observations available. Broad report found 14 containers and additional direct and inferred dependencies in 1540 ms. Systemd coverage explicitly partial at 128 units; ancestor-only required paths can be misleading. No payload or application readiness established.

**Milestone C assessment (2026-12-20): retain native monitoring.** Existing checker owns expected topology, debounce, restart history, transition alerts and delivery retry. CLI observations and persisted-state projection do not replace these policies; duplication offers no demonstrated benefit. No migration, parity trial or rollback needed because no replacement is proposed. Native scheduling and delivery remain unchanged.

### Discovery refinements

[0.1.0rc5](https://github.com/MollyMillionsDB/OverlookCLI/commit/fb97a8bcf50dfbdcd7915a93a84e01dcfba578c8) fixes both milestone B findings. Broad systemd reads continue in groups of 16 through the listed inventory and retry oversized groups in smaller batches. Time and output limits remain in force. Strict ancestor paths from systemd remain available as `ancestor_reference` in JSON and Python. Summaries omit them. Docker parent binds remain visible because they may expose a subtree.

[Linux CI 50617080681](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50617080681) passed 51 tests on Python 3.10 and 3.14, including a synthetic 273-unit inventory, timeout handling, split retries and ancestor filtering. rc4 remains the last live-verified installation. Deployment requires separate acceptance.

### Step 9 · Real-data review pending

The owner approved 9A–9G as isolated development. [Component lab](https://github.com/MollyMillionsDB/OverlookCLI/commit/e72efcf9da68a622fbfb9116bc7a04d927a21a59) and [Compose grouping and browser test fix](https://github.com/MollyMillionsDB/OverlookCLI/commit/9a5a3fac58f5f28eef8aea6dc3c683075ccf9a1f) implement the offline lab, local sampler, infrastructure views, evidence graph, launcher, transfer and feed adapters, selected Markdown, projects and sandbox tasks. See the [review guide](https://github.com/MollyMillionsDB/OverlookCLI/blob/main/dashboard/README.md).

[Linux CI 50625245579](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50625245579) passed 57 tests on Python 3.10 and 3.14, install and rollback, Docker, local host sampling, benchmark and Chrome checks for 16 components across seven previews and two widths. Local Edge checks also passed. The first runner could not download a compatible browser shell, resolved using hosted Chrome.

**9H passed visual review.** The owner approved real-source testing before composition. The revised sequence is 9I source integration, 9J real-data review and refinement, 9K composition, 9L integrated acceptance, then 9M production deployment and verification under milestone D. Step 10 follows dashboard acceptance.

**9I implementation, 9J in progress.** [Capture adapters](https://github.com/MollyMillionsDB/OverlookCLI/commit/66abb66a68f0055d49a92d6e23e5dd3780504b00) and [private review boundaries](https://github.com/MollyMillionsDB/OverlookCLI/commit/903c6ebbc5cd09186b415acd77023942abce3da9) support one-shot server snapshots. [CI 50630646699](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50630646699) passed on Python 3.10 and 3.14 with 62 tests, disposable Linux capture, install and rollback, browser and benchmark jobs. No production acceptance inferred. See the [capture guide](https://github.com/MollyMillionsDB/OverlookCLI/blob/main/dashboard/README.md).

**9J initial capture received.** The installed rc4 returned truncated systemd evidence in checks and relationships. Updating the checkout alone does not upgrade the installed CLI. [Capture diagnostics](https://github.com/MollyMillionsDB/OverlookCLI/commit/e6abc7089664d485d056a70a1118cef89da1f6ed) add progress, installed version, grouped coverage warnings and bounded KB failure categories. [Linux CI](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50631692889) passed. No scheduled refresh, production service, shared task writes or native notification changes.

### 9J assurance gate

9J.1–3 establish application-independent discovery and compare native inventories against CLI evidence. Every in-scope resource needs a visible disposition. Missing data, lack of authority, collection failure and confirmed absence are different. The CLI describes observations, private mapping supplies intent, the KB holds work and documentation, and the dashboard accounts for presentation. The live comparison is pending.

9J.4–6 [rc6 discovery](https://github.com/MollyMillionsDB/OverlookCLI/commit/5bbf51a1d496181a9fcf45288c1582d5bae13d1b) adds structural links, local devices, interfaces, listeners, usage and an audit. Independent enumerations check container IDs, loaded units, distinct mount targets and block kernel names. Files outside loaded units are context. No claim of exhaustive application or network dependency discovery. See [contract](design.md#inventory-assurance).

9J.7–10 [component reconciliation](https://github.com/MollyMillionsDB/OverlookCLI/commit/c7fce5e53b5ffc80826fcd3a674582f8407ad171) and [sampling race coverage](https://github.com/MollyMillionsDB/OverlookCLI/commit/3e1585b9e4d6f26d0a22d42e7f089a9d532e8893) account for unmapped and disconnected containers. Feeds and work are separate. Network membership is structural only. Configured URLs remain explicit. Use the topology view selector to explore alternate evidence.

9J.11–13 [review candidate](https://github.com/MollyMillionsDB/OverlookCLI/commit/552592a6bcbbc9374be24d7c9880abc36ada8255) supports selected shared task sections and optional ephemeral HTTPS RSS entry. [CI 50650771812](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50650771812) passed 69 tests on each of Python 3.10 and 3.14, 17 components across 7 scenarios and 2 widths, benchmark, Docker, installation and rollback. Both disposable hosts matched all four reference sets. The scoped stopped-container mount case remained explicitly partial. A new Compose-labelled container joined a new network after baseline. Separate browser tests injected isolated, stopped and late arrivals.

9J.14 received operator rc6 capture evidence. The four reference sets matched. KB access failed. 9J.15 adds the temporary Git-backed lab, native schedule supervision, proxy evidence, history and component revisions. The operator loaded Git, tasks, proxy, RPC and news. Live review found incorrect timer attribution, ambiguous project counts, navigation overflow and lost filter state. Resolve material gaps before acceptance. Keep 9K composition, 9L integrated acceptance, 9M production deployment and step 10 deferred.

### 9J refinement checkpoint

- 9J.16 correct timer attribution, project populations and excerpt labels.
- 9J.17–18 shared styles, responsive navigation, freshness and interaction state.
- 9J.19–20 rc7 storage views, volume references and URL-first launcher policy.
- 9J.21–22 job supervision, coverage, relationship lists and focused maps.
- 9J.23–25 component densities, accessible history, grouped resources, shared
  feeds and regression checks. See dashboard/README.md for limitations.
- 9J.26 rc7 live review completed. Inventory comparisons matched. The
  temporary connection was lost before sustained history could be assessed.
- 9J.27–30 implemented. Private route overrides and URL-first search, storage
  classification, connected maps, chart summaries and recovery. Synthetic
  tests cover missing samples, alias policy and manual and automatic recovery.
- 9J.31 sustained lab review completed. Owner approved branching for
  comparison. Preserve the baseline on freeze/9j31 at 039e57d.
- 9K owner selected Ridge. Comparison retained on assembly/9k-comparison
  at 6a33578. The component lab remains independently runnable.
- 9L.1–8 Ridge preview on assembly/ridge. Shell, navigation corrections,
  local clock, balanced shortcuts, separated Home sections, transfer
  prioritization, project selection, light detail panels and grouped
  bind exploration. See dashboard/README.md for scope and limitations.
- 9L.9 live feedback received. Owner approved lightweight persistence.
- 9M.1–9 Ridge iteration on assembly/ridge. Refresh continuity, compact
  alerts, shared settings, shortcuts, feed and transfer controls, topic
  browsing, work context, restricted task editor and topology styling.
  See dashboard/README.md. Live task writes remain gated.
- 9M.10 owner and browser review identified gaps in navigation, status
  interpretation, service customization and source-specific settings.
- 9M.11–20 implemented on assembly/ridge. Grouped storage and monitoring,
  Docker check evidence, topology history, service catalogue, ordering,
  preferences, feed filters, document priority and optional external client.
  See dashboard/README.md. Knowledge publishing and task conventions are
  separate workstreams. Live checklist writes remain gated.
- 9M.21 isolated tests and private review. Verify live selection recovery,
  service edits across restart, transfer client or direct link, optional
  private feeds, and monitoring clarity. Do not change service policy.
- Q0 established the [project quality standard](quality/standard.md).
  Use the [profile](quality/profile.md) and [register](quality/register.md)
  throughout each workstream. Q1–Q6 established the
  [cases](quality/journeys.md), [design comparison](quality/references.md)
  and [review procedure](quality/review.md). The [Q7a assessment](quality/offline.md)
  identified open defects. Q7b browser review and Q7c bounded reconciliation are documented in
  [live review](quality/live.md). Independent host checks remain open for
  release validation. Q8 and Q9 completed; standard v0.2 and owner GO recorded.
- 9N code, security and performance review before 9O deployment approval.
  Keep native scheduling and notifications unchanged. Retained alert
  transitions need historical evidence in step 10.

## Earlier execution plan

## Approved workstream allocation (2026-12-22)

The owner approved scope (GO) after Q9. Findings belong to product workstreams, not a separate corrective initiative. Task IDs match the revised Gantt.

| Stream | Task | Findings |
| --- | --- | --- |
| Discovery | D1 | QA-14 |
| Discovery | D2 | QA-10, QA-11, QA-12 |
| Discovery | D3 | QA-13 |
| Discovery | D4 | QA-09, QA-21 (measure before redesign) |
| Discovery | DA | QA-04 regression |
| Data integrity and privacy | P1 | QA-07, QA-08 |
| Data integrity and privacy | P2 | QA-16, QA-17 |
| Dashboard views | R1 | QA-01, QA-15 |
| Dashboard views | S1 | QA-05 |
| Dashboard views | R4 | QA-06, QA-22 |
| Dashboard views | R7 | QA-20 |
| Dashboard views | R8 | QA-19 |
| Integrations | R2, F1 | QA-02, QA-18 |
| Integrations | R5 | QA-03, direct link required; bounded embed trial |
| Deferred items | X1 | QA-03 remaining embedding work, only if deferred |

R2 provides generic RSS connection add/test/edit/remove, optional authentication
including URL keys/tokens, enable/disable, refresh intervals and presentation
settings. Research established feed managers; test public and authenticated
unfamiliar feeds, failures and recovery. Keep credentials server-side, redact
secret-bearing URLs and logs, bound fetches and redirects, and enforce an
explicit destination policy against unintended network access. Do not weaken
existing service protections. TorrentLeech is an example, not the specification.

R5 is P2: reliable direct access is required, successful embedding is not.
If disproportionate, record the reason and defer remaining embedding to X1
after snapshot history acceptance. No deferred enhancement blocks core release.

Discovery (D1–D4, R3) and integrity (P1–P2) can start independently after GO.
P1 and P2 have [synthetic regression evidence](quality/register.md#integrity-retest-p1-and-p2).
PA remains open for integrated acceptance.
D1–D4 have [synthetic regression evidence](quality/register.md#discovery-retest-d1d4).
QA-21 delay was reproduced. Keep provider isolation and its retest in Discovery.
DA follows discovery tasks; PA follows P1/P2. R1 follows P2, S1 follows R1,
R4 follows S1/R3, R6 follows D1/D4, R7 follows D2, R8 follows P1.
VA follows R4/R6/R7/R8. R2 follows S1/PA, F1 follows R2, R5 follows R3;
IA follows F1/R5 (direct link and disposition, not embedding success).
V1/V2 follow DA/PA/VA/IA; V3 follows V1/V2 and includes independent host
reconciliation outstanding from Q7c. SHIP requires V3 and owner approval.
P10/H1/HA follow SHIP in sequence; conditional X1 follows HA.
No production deployment or live task writes authorized by GO.


## Autonomous execution experiment (2026-12-22)

Preserve assembly/ridge at baseline 0a7ff8e299f80ac59f30111f4c6387f4039dbc68.
Develop on assembly/ridge-autonomous. The owner authorizes continuous isolated
implementation within the approved scope, not deployment or expanded access.
Select the next eligible task from existing workstreams and dependencies.
After each coherent batch, verify against the quality standard, commit a
recoverable checkpoint, reconcile the roadmap, register and existing Gantt,
and continue without requesting routine approval. Never rewrite baseline
history. Investigate ordinary failures and continue independent eligible work
when one task is blocked. Do not silently expand scope or waive acceptance.

Stop before spawning any additional agent, even if owner input is otherwise
unnecessary. Explain number, roles, value and potential allowance impact;
wait for explicit approval. Also stop for consequential unresolved product
choices, required owner validation or access, deployment, expanded permissions,
or final acceptance. Where independent work remains, continue it before
requesting technical input, but do not bypass the delegation approval gate.
No live task writes, private read expansion, production changes or native
monitor changes are authorized. Session and allowance limits remain external.

## Prototype checkpoint

Implementation evidence is recorded in the quality register. P1/P2, D1–D4
(including provider isolation), R3, R1, S1, R4, R6, R7 and R8 have synthetic
checks. R5 has a tested direct-link path and opt-in frame trial. Verify actual
client access at live review. Further embedding work belongs to X1.

DA, PA and VA remain open for independent review. Start with PA because R2
requires S1 and PA. F1 follows R2. Preserve Q7c native reconciliation at DA/V3.
No acceptance, deployment or new live permissions are implied by a checkpoint.
Update the existing Gantt in place for each coherent batch.

The first independent review of dbaca961 produced QA-23 through QA-27.
PA awaits independent retest of integrity fixes. DA and VA require completion
of interrupted reviews. Keep browser navigation under VA. Add R9 (QA-28)
to Dashboard views after R1 and before VA. Apply the same draft visibility
criterion to future editors. R2 remains gated by PA. Further delegation
requires fresh approval.

2026-12-23: Targeted PA retest found further boundary and writer cases.
See the quality register. PA remains open and R2 waits. R9 has a synthetic
implementation checkpoint including browser navigation. VA can resume
after approval for independent review. DA also remains open.

## Ridge 1.0 plan

2026-12-23 · Planning checkpoint against 72118c8. Scope agreed in principle.
Owner authorized isolated implementation on 2026-12-23. Continue to apply
the autonomous branch rules and obtain separate approval for every new agent.

Ridge is a daily operational dashboard. The standalone release must be
useful without a KB, Git access, a publisher, Docker or configured feeds.
Keep the full-width landscape, clock and compact performance panel as its
signature. Ordinary widgets and shortcuts can move independently below it.
Never make a new install configure a provider just to dismiss a warning.

Use the [Ridge decisions](quality/references.md#ridge-10-decisions) and
[release checks](quality/journeys.md#ridge-10-checks) alongside each task.
The research has been incorporated for planning. No acceptance status changes.

### Standalone implementation checkpoints

- P3/P4 and early R14. Assembly isolates legacy KB configuration, preferences
  and handlers. Local lists use independent revisions, stable IDs and atomic
  replacement. Synthetic Windows checks include conflicting writers and
  restart with simulated POSIX permissions. PA and actual Linux validation
  remain open. No external task migration.
- R11. Compact three-column trial at 960, 1100 and 1280 CSS pixels with
  the full landscape retained. Mobile order follows reading order. R19 remains
  open. See [research by task](quality/references.md#ridge-10-decisions).

- R10/R12. Contextual draft controls, intent recovery, immediate service
  previews and ambiguous-search handling implemented. R13/R15 add in-place
  layout and task widget selection. Review on the owner's usual screen at R19.
- D5/D6/R16. Initial dashboard reconciliation of scoped runtime identities
  and health evidence. Check against independent inventory and actual sample
  ages before any parity claim. R18 adds optional comparison series. See
  the [implementation changelog](../dashboard/README.md#standalone-changelog).
- Next gates are R19 and independent PA review. R2 still requires PA, S1 and
  R10. No agent launch, deployment or D7 work is authorized by this entry.

### Sequence and acceptance

Historical workbook Overlook-Project-Tracker.xlsx. Tasks names exact dependencies,
Outcomes defines closure and Project Plan groups parallel work. Stages are
dependency depth, not estimates. Counts stop at SHIP. DA and PA reviews began
on the prototype but their new prerequisites must finish before sign-off.

1. Begin with P3. Remove runtime KB dependencies, navigation, search results,
   credentials, reads and writes from the standalone path. Preserve old tests
   and compatibility evidence. Verify fresh and upgraded profiles, no phantom
   data and no background calls. P4 adds bounded, revision-checked local lists.
   PA independently verifies the actual standalone boundary including
   simultaneous writers, interrupted writes, restart and exposure.
2. In parallel R11 trials compact three-column Home and simpler typography.
   D5 reconciles service identities across runtimes. D6 combines compatible
   health evidence without assuming reachability. Hold D7 remote capacity
   for the owner's proposal after independent work. Leave its design open.
   Keep the D7 dependencies for R17 and DA. DA verifies scope and native
   parity, retaining QA-04 and Q7c.
3. R10 establishes contextual saves and navigation once for all editors.
   Apply it to Services R12, the Home editor R13 and local tasks R14.
   R15 binds each widget to one named list. R19 is an owner check of density,
   shortcuts and Home editing before VA. R16–R18 cover health, storage,
   topology and metric comparisons. See the quality register for reproductions.
4. Generic public and authenticated RSS (R2) requires PA, S1 and R10.
   Follow with F1 and IA. Retain the direct transfer-client link. Verify
   credentials and provider isolation again with the actual integration.
5. DA, PA, VA and IA converge at V1 regression and V2 operational safety.
   V3 requires fresh live evidence. Record any unverified shares or services.
   SHIP requires owner release approval. Deployment requires separate authority.

### After release

Snapshot history remains after SHIP. X0 reviews all deferred candidates
using real experience. It does not authorize implementation. X1 covers further
embedding and X2 covers optional providers, advanced presentation and standalone
Kanban. Keep the KB integration epic together under Deferred items. P1 and R8
are completed prototype evidence, excluded from core totals. K1 revisits provider
boundaries and private note safety, K2 previews reversible migration, K3 evaluates
two-way task operations and K4 assesses commands, project associations, publishing,
workflow views and enrichment. No dual authority or silent migration. Require
independent KB privacy and mutation review before any return to service.

## Parked experience route (2026-12-25)

See [Ridge experience route](ridge-experience-route.md) for the saved candidate product, frontend and two-workstream direction. Complete the remaining functional baseline and review the route with the owner before activating it. This is a planning checkpoint only.

### Functional closeout stocktake (2026-12-25)

Reviewed existing Overlook-Project-Tracker.xlsx, Library version 9, all 35 unfinished rows in Tasks and their Outcomes. 25 belong to the 55-task 1.0 scope (30 marked Complete, 2 In Progress, 23 Not Started); 10 are post-release. Existing rows and dependency stages remain intact pending implementation and owner's decision to load the parked route. Tracker status is a historical snapshot, not proof that no implementation exists. The following decisions supersede scheduling assumptions for this closeout, not acceptance criteria. Baseline development evidence is in [standalone changelog](../dashboard/README.md#standalone-changelog), [register](quality/register.md), and CI run 51389256495 for da578e2. Synthetic passes and the owner's comparison review are not independent/live release sign-off.

| Task | Tracker status at review | Disposition | Remaining value / closure |
| --- | --- | --- | --- |
| D5 | Not Started | Finish now | Initial reconciliation exists. Test non-Docker hosts, runtime identity collisions, shared backends and OS noise; no claims of complete app discovery. |
| D6 | Not Started | Finish now | Initial health aggregation exists. Exercise contradictory, stale, unavailable and missing evidence; separate running, reachable and healthy. No automatic probes/new adapters. |
| D7 | Not Started | Keep on hold; decide with owner | Worth doing; owner reserved a separate remote-capacity proposal. No speculative probes or remote filesystem changes. Retain dependency on DA/R17, or explicitly agree an unknown-capacity release boundary. |
| DA | In Progress | Finish now within available scope | Independent discovery gate is substantive. Reconcile native identities, scope, health and mounts, non-Docker and conflicting evidence. Do not sign off without D7 disposition; fresh actual host reconciliation at V3 too. Agent approval may be needed. |
| P3 | Not Started | Verify existing baseline now | Standalone separation implemented; test clean/legacy startup and absence of KB credentials, calls, search, reads/writes. Do not revive KB features. |
| P4 | Not Started | Verify existing baseline now | List storage implemented. Validate stable IDs, bounds, concurrent writers, atomic failure, restart and actual Linux ownership/perms. |
| PA | In Progress | Finish now; required gate | Independent targeted retest of P2/P3/P4 contract and previously found exposure/writer cases. Required before R2. Stop before any agent launch; no bypass. Later repeat feed-specific privacy checks. |
| R11 | Not Started | Verify baseline; visual refinement later | Compact Home and banner already implemented. Check functional responsive fit and readability. Defer aesthetic tuning and optional appearance controls to parked experience route. |
| R10 | Not Started | Verify existing baseline now | Scoped/batch saves, guarded navigation, cancel/failure/conflict and once-only destination/scroll/focus need regression across every editor. RSS must reuse this contract. |
| R12 | Not Started | Verify baseline; visual refinement later | One editor, immediate icon/name previews, local save/restore, retained drafts and accessible operations. Fix functional defects; final service-card proportions and styling go to Component Experience. |
| R13 | Not Started | Verify baseline; visual refinement later | Preserve widget/shortcut add, remove, configure, reorder, undo, cancel and persist contract. Fix data loss or inaccessible operations now. Direct manipulation, unified Home edit mode, grips/reflow and layout polish belong to saved route; do not rebuild this UI twice. |
| R19 | Not Started | Keep owner feedback; no duplicate review now | Owner reviewed the foundation and rejected current Arrange Shortcuts/Edit Home as final experience. Record this as useful review evidence, not visual acceptance. Revisit after experience changes; optional appearance settings need not block functional baseline. |
| R14 | Not Started | Verify existing baseline now | Multiple standalone lists and task lifecycle implemented. Check create/rename/select, complete/reopen, edit/archive/restore/delete, filters, restart, duplicate labels and conflicts. No Kanban or KB dependency. |
| R15 | Not Started | Verify existing baseline now | Repeated widgets, explicit list binding, renames, reassignment, missing lists and deletion safety. Correct persistence/identity before changing presentation. |
| R16 | Not Started | Verify existing baseline now | Service-centric health and coverage initial implementation exists. Validate counts, scope, fresh/partial/failing evidence, unknown checks and human-readable explanations against D5/D6. Later refine visuals, no additional provider. |
| R17 | Not Started | Finish safe portion now; D7 dependency held | Check meaningful storage layers, topology scope, network/service selection, traversal and exact paths. Keep capacity unknown where not established; complete remote-capacity portion only after D7 disposition. Final topology and storage presentation later. |
| R18 | Not Started | Verify existing baseline now | Compare arbitrary supported metric combinations, preserve first series/window/selection, scales, units and missing intervals. Visual chart polish later. |
| VA | Not Started | Retain; final sign-off after experience | Functional journey checks now where relevant, including narrow layouts, accessibility, persistence, refresh and drafts. Repeat independent rendered workflow acceptance on the final experience. No early sign-off. |
| R2 | Not Started | Implement now after PA/S1/R10 | Generic RSS connection manager is highest remaining new functionality. Add/test/edit/remove, name/URL, optional query secret/token and authentication, enable/refresh, filters and limits. Server-side secrets, safe URL/redirect/destination policy, bounded requests, redaction, conflict/restart handling; no site-specific controls or credential exposure. |
| F1 | Not Started | Implement/verify after R2 | Single shared renderer test unfamiliar public and authenticated sources, missing fields, duplicates, filtering, limits, remote setting change, stale/error isolation and safe item destinations. No custom tracker-only layout. |
| IA | Not Started | Finish integration gate now | Independently verify feeds and disconnected optional sources, protected secrets, and transfer direct-link fallback; recheck integrated final build. Embedding not required. |
| V1 | Not Started | Retain for final candidate | Run targeted regression during functional batches; full cross-stream regression must follow final experience and sign-offs. |
| V2 | Not Started | Retain for final candidate | Do safety/privacy/resource checks as changes land; final risk/restart/outage/rollback gate on actual release candidate. |
| V3 | Not Started | Retain for final candidate | Use a temporary live review for evidence as needed now. Final native comparisons, sustained freshness, real browser/access, storage and host reconciliation after V1/V2. |
| SHIP | Not Started | Retain after final acceptance | Explicit owner 1.0 decision only when release candidate is functionally and visually satisfactory. Hosting/deployment requires separate approval. |
| P10 | Not Started | Post-release only | Worth revisiting drift design after 1.0 usage; not the Home metric history feature. |
| H1 | Not Started | Post-release only | Potentially valuable inventory drift comparison; preserve dependency on P10. |
| HA | Not Started | Post-release only | Only needed if drift comparison proceeds; no false disappearance on collection failures. |
| X0 | Not Started | Post-release only | Keep explicit deferred-item review after daily use, not automatic expansion. |
| X1 | Not Started | Post-release candidate; likely omit | Direct transfer link sufficient for 1.0. Revisit embedding only if strong value and safe feasibility. |
| X2 | Not Started | Post-release candidate | Extra health providers, advanced banner personalization and Kanban only if daily use establishes demand. Core coverage improvements and limited experience controls are separate. |
| K1 | Not Started | Post-release candidate | Optional provider contract and privacy first if KB integration is useful; no bespoke vault dependency. |
| K2 | Not Started | Post-release candidate | Migration preview/ownership only if K1 and real demand justify it; reversible and explicitly authorized. |
| K3 | Not Started | Post-release candidate | Two-way task parity only if an optional KB integration is chosen; single authority, no dual stores. |
| K4 | Not Started | Post-release candidate | Command lookup, enrichment, project/work surfaces and publishing only if independently useful. Do not recreate a KB browser. |

#### Next execution sequence

1. Reconcile P3, P4 and R10 against the current branch; finish their functional tests and use the findings to verify R11–R15/R18 baseline behaviours. In parallel reconcile D5/D6 and R16/R17 safe scope. Retain the already completed tasks and regression cases. Update the existing tracker statuses in place with actual evidence as each batch closes; do not claim complete on the strength of a screenshot. R11–R13 revised presentation requirements and R19 follow-up transfer to the future route rather than being implemented twice. Do not mark visual criteria met unless verified or explicitly reallocated with owner approval.
2. PA is the immediate dependency of R2. Prepare a focused independent integrity review against the actual standalone build (with separate approval before spawning). Start generic RSS only when PA, S1 and R10 requirements are satisfied. Use existing research under docs/research/ridge-1.0; implement R2 and F1, exercise several unrelated feeds and reconcile IA, including credential boundaries and response isolation.
3. Resolve D7 with the owner at the separately agreed decision point; finish DA and R17 after an approved bounded measurement or explicit release-scope disposition. Use scoped native/live evidence when necessary and authorized. No new integrations or permissions for this pass.
4. Check the baseline against remaining functional criteria and report the remaining issues or holds. Ask owner to load the saved route once this functional round is complete. VA, V1–V3 and SHIP are intentionally reserved for final experience and release, not skipped or brought forward. Pre-route functional tests do not replace them. The 10 post-release rows remain out of scope. No new streams activate yet.

**No code, Gantt status, production or acceptance changes made by this planning review.** Reconcile the tracker at the next implementation checkpoint, including any explicitly agreed reallocations. The owner has authorized planning and triage here, not a new implementation batch or extra agents.

## Batch 1 of 4 · 2026-12-25

Owner approved the functional pass. P3 P4 R10 R11 R12 R14 R15 R18 D5 have baseline implementation evidence. R13 retains interaction and touch review. D6 R16 need host reconciliation. R17 retains the remote capacity decision. See the quality register. PA is next and requires approval for one independent reviewer before RSS. Leave D7, release acceptance, deployment and the saved design route untouched.

## Batch 2 of 4 · 2026-12-25

PA passed the scoped standalone review. R2, F1 and IA completed the synthetic integration pass. See the quality register and dashboard README. Do not equate this with operational sign-off. The next decision is D7 with the owner, followed by remaining infrastructure evidence and DA. Retain the saved experience route for after functional closeout. No release, host change, KB integration or additional reviewer authorized by this checkpoint.

## Batch 3 of 4 · native storage decision

D7 approved for isolated capacity reads of attached NFS. Expected storage
is reconciled independently of app links. D6, D7, R16 and R17 have functional
implementation and synthetic evidence. DA remains open for independent and
native reconciliation before closeout. No installation or live changes.
See the quality register. Retain the saved visual route and deferred scope.

## Extended Batch 3 · discovery acceptance

D6, D7 and R16 include cross-provider operational assessment, explicit
coverage detail and local filtering of mount unit file states. The host recheck
passed on 2026-12-26. DA and Batch 3 are complete. See the quality register
for scope and limitations. Batch 4 subsequently received owner approval.
Deployment and the experience phase retain their separate gates.

## Batch 4 of 4 · functional baseline closed, 2026-12-26

R13 and R15 were exercised on the built review. See the quality register
for the task identity correction, independent retest and remaining holds.
Keep the existing tracker as a historical dependency record. R13 retains
physical touch and interaction review. R15 passed its functional cases
and remains linked to R13 until that gate is reconciled. R19 and VA are
still required, followed by V1, V2, V3 and SHIP. All post-release items
remain deferred. No release or installation has been authorized.

The [saved experience route](ridge-experience-route.md) has been reread.
D7 and discovery acceptance are resolved for the sampled host. The owner
requested a fresh Gantt for the next phase. Carry forward unresolved
criteria rather than duplicating the completed functional work. First
compare focused layout and interaction options in an isolated Home trial.
Preserve the landscape, clock, capacity panel, draft recovery, per-widget
identity and server-side contracts. Review the proposed Product Experience
and Component Experience streams with the owner before activating them.
