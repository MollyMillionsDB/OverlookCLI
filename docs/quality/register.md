# Quality register

Use [the standard](standard.md) and [project profile](profile.md). Keep one
entry per material risk, with a stable ID, affected area, evidence, impact
and a concrete retest. Use generic descriptions only. Link a safe revision
or test when available. Skip routine work logs.

**Open** means observed and unresolved. **Unverified** identifies an unanswered
question. **Deferred** requires a reason and trigger. **Closed** requires
evidence of the relevant retest and its environment. A fix awaiting verification
stays open. Preserve IDs when closing or archiving findings.

## Initial findings

These came from the Ridge 9M.21 review. Recheck against the target revision
before prioritizing changes. They are starting points for the audit.

| ID | Area and state | Evidence and consequence | Closure check |
| --- | --- | --- | --- |
| QA-01 | Settings, open | Refresh discarded a draft filter without warning. An edit can be lost. | Edit, refresh, cancel and save in separate trials. Verify intent and persisted state. |
| QA-02 | Feeds, open | The UI filters configured feeds. A user cannot connect a new source there. | Confirm the intended setup boundary. Test the agreed connection path with an unfamiliar feed and a failure. |
| QA-03 | Transfer client, open | The live frame failed while the simulated client passed. Cause unknown. | Check the trusted client and fallback separately in the target browser. Preserve service policy. |
| QA-04 | Discovery, closed for synthetic identity substitution | Matching inventory counts do not establish identity or generality. | Q7a detected both differences for equal-size synthetic sets. See [offline evidence](offline.md). Live coverage remains Q7c. |
| QA-05 | Settings, open | Home controls name widgets without explaining the effect of enabling them. | Predict the change from the label, then verify Home and the scope of the saved preference. |
| QA-06 | Shortcuts, open | The ordering view replaces familiar icons with wrapping labels and repeated controls. | Check recognition, reordering, cancellation and saved order with long names and keyboard or touch. |

## Integrity retest (P1 and P2)

[Regression tests](../../tests/test_ridge.py) on Windows with Python 3.14
verified QA-07 and QA-08 using exact checklist replacements, duplicate
titles, blank and nested rows, header variations and an excluded marker.
Both original probes passed. An isolated Edge session selected the second
duplicate and produced the exact proposed Git content with a simulated writer.
QA-16 and QA-17 verified envelope filtering, rejection of malformed revisions,
and preservation of the old file and directory on write, short write, close
and replace errors. A temporary preference saved and reloaded in Edge.
The browser fixture used an alternate loopback port and simulated Unix
private reads. Linux mode checks, live writes and PA acceptance remain separate.

## Discovery retest (D1–D4)

[Regression cases](../../tests/test_discovery_pass.py) and all eight original
probes passed on Windows with Python 3.14. QA-14 retained the valid neighbour
and scoped errors in four renderers. QA-13 counted one ID once across aliases,
including a changed sample. QA-10 through QA-12 covered non-root and sibling
views, escaped mount names without attachments, and literal Unicode whitespace.
QA-09 exported host history and refreshed an optional source during inventory
failure. Edge showed unknown coverage, separate usage evidence and a recovered
timestamp in isolated fixtures. Live host reconciliation remains open.

QA-21 measurement used a fake clock starting at 100 s with fresh host data
and both KB and transfer reads due. Advancing 70 s in the KB provider (within
its 75 s deadline) moved the first transfer read to 170 s, beyond its 30 s
interval. The host sample exceeded its 60 s lifetime. A fresh host sample
at 175 s restored current status. This measures a possible delay, not normal
production latency. Keep scheduling isolation open in Discovery and repeat
with blocked and recovering providers before acceptance.

## Q7a findings

Evidence below is synthetic or source review. No live mutation or disclosure
is asserted. See [offline evidence](offline.md) for reproduction. Hold shared
task edits and affected private reads until verified. Q8 proposed priorities; the owner subsequently approved workstream allocation.

| ID | Area and state | Evidence and consequence | Closure check |
| --- | --- | --- | --- |
| QA-07 | W2, closed in synthetic review | The projected checklist strips initial indentation and gives visible rows different indexes from the writer. Toggle or remove can affect a neighbour. | Compare the exact proposed Git diff with the selected row for every operation, including empty, indented and duplicate rows. Reject ambiguity. |
| QA-08 | P1, closed in synthetic review | A header opener with trailing spaces passes metadata parsing but note output includes the header. | One header grammar for both paths. Strip or refuse ambiguous headers. Verify a synthetic excluded marker never appears. |
| QA-09 | P2, closed in synthetic review | Failure of the first inventory suppresses export of available host history and prevents optional source refresh. | Export a partial snapshot with separate source ages, then ingest a good inventory and verify recovery. |
| QA-10 | C3, closed in synthetic review | A mount rooted below an export is attributed to a sibling path as observed use. | Test both siblings and a non-root host view. Require the exact root or explicit uncertainty. |
| QA-11 | C3, closed in synthetic review | A parent path query misses a required unmounted descendant even when the exact query finds it. | Resolve the known obligation or expose the scope limitation. Distinguish obligation from attachment. |
| QA-12 | C3, closed in synthetic review | Unicode whitespace in mountinfo shifts path and flag fields. A read-only mount appears writable. | Check nonbreaking and escaped spaces, exact targets and read-only flags. |
| QA-13 | C1, closed in synthetic review | Name and ID selectors for one container return duplicate rows. | Deduplicate identity across output and derived counts without dropping diagnostics. |
| QA-14 | C4, closed in synthetic review | A null container state survives inspection but human rendering expects a state. Bad input can lose good neighbouring checks. | Feed malformed and valid rows together. Keep the neighbour and report a scoped issue in all formats. |
| QA-15 | S3, open | The service draft serializes every URL including retired entries. 129 entries exceed the save limit. Server priority defaults allow 50 IDs while saves accept 30. | Exercise churn, 30/31 pins, 128/129 URLs, byte limits and unrelated edits. Provide recovery without erasing hidden services. |
| QA-16 | P1, closed in synthetic review | Store.read validates preferences but returns additional top-level keys from the state file. | Return only validated fields and verify a synthetic unknown key cannot reach the client. |
| QA-17 | S3, closed in synthetic review | A simulated temporary file write failure leaves residue before replacement cleanup starts. | Inject write, close and replace failures. Check prior revision and directory contents after each. |
| QA-18 | F1, open | Loading a different preference revision can retain the previous feed display count. | Change the limit from eight to three in another client. Compare Home after refresh and reload. |
| QA-19 | W1, open | Home excludes every active pin from Priority documents while In progress only shows four. Further active pins disappear from both previews. | With five active pins, show or explicitly account for each. Check hidden projects and unavailable sources. |
| QA-20 | H4, open | A synthetic empty bind graph instructs the user to select a service while the selector is disabled. | Replace the impossible instruction with an actionable explanation. Verify restored data enables navigation. |
| QA-21 | P2, open | A simulated 70-second KB read delayed the transfer sample and left host evidence stale. | Delay one provider with a fake clock and measure other publication ages and recovery against their sampling intervals. |

## Live review

| ID | Area and state | Evidence and consequence | Closure check |
| --- | --- | --- | --- |
| QA-22 | S1, open | Global search finds a configured alias that Find a service silently omits. A true miss also leaves an empty list with save controls. The card search index skips aliases. | Search both surfaces by alias and display name. Check duplicate aliases, an unrelated query, explicit no-match feedback and clearing the filter. |

See the [review and proposed priorities](live.md) for all IDs. Existing
entries retain their original evidence and closure checks.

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

### R3 and QA-22 implementation evidence

Synthetic route tests vary declaration order, replacement names, ports and
paths. Ridge browser checks cover repeated URL spellings, one shared alias
on two targets, conflict wording, a miss and keyboard recovery at 390 and
1200 px. Retain the live alias check at acceptance. R4 ordering remains open.

### D4 follow-up · QA-21

Controlled futures hold the KB from second 100 to 170. Transfer results
publish at 100, 130 and 160 with fresh host observations and one KB request.
A failed transfer retains the old observation time and subsequently recovers.
The catalog and error canaries stay private. The Linux smoke test uses a
temporary empty proxy directory. Real host timing and resource use remain
part of DA.

### R1, S1 and R4 implementation evidence

QA-01/05/06/15/22 have synthetic coverage for held refresh, cancelled
and confirmed navigation, stale save, alias search, sparse customizations,
explicit retirement, 30/31 pins, 128/129 addresses and oversized state.
Rendered Ridge checks include labelled Home controls, retained icons, drag,
keyboard movement across rows, undo and cancel. Confirm shared persistence
and touch interaction on actual devices at acceptance.

### R6, R7, R8 and R5 · synthetic Ridge retest

On the autonomous branch, Edge at 390 px distinguished a failed system
unit from unchecked containers and exposed the disabled-check count.
QA-20: no bind edges removes the selector instruction. Reloading with
a bind restores selection. QA-19: five active pins appear across the two
previews, all five remain when projects are hidden, and missing KB evidence
leaves IDs with an explanation. QA-03: Home exposes the configured link
even when RPC is absent. A simulated client loads only on request and the
link survives a blocked frame. Actual access requires target-browser validation.
Defer further embedding work to X1 because the previous live failure remains
unexplained and additional policy or authentication changes are out of scope.

### Independent review of dbaca961 · synthetic evidence

Three separate reviewers worked from the same revision without prior
conversation. Integrity finished. UX and discovery sent partial results
before interruption. The implementing agent retested changes. Independent
acceptance remains open. No live documents, writes or native comparisons.

| ID | Owner and state | Reproduction and follow-up |
| --- | --- | --- |
| QA-23 | P1, synthetic retest | An indented delimiter in multiline metadata exposed an excluded note. Indented headings or comments admitted unrelated rows. Shared section checks now reject ambiguity. Exercise blocked notes, exact neighbours and catalog withdrawal before handoff in test_ridge. Recheck with independent fixtures before PA. |
| QA-24 | P2/R1, synthetic retest | At 128 active customizations the 129th had no recovery. Reset a saved entry, save its replacement and check only the intended URL is released. |
| QA-25 | D4, synthetic retest | No first host sample blocked independent results. Older or repeated times stopped the lab. Test startup, clock regression and recovery in test_live. Retest real sampling at DA. |
| QA-26 | R3/D1, synthetic retest | A named proxy group could inherit container health. A same-name unit could mask a container failure. Test separate files, both alerts and nested projection clipping. Includes remain outside inventory scope. |
| QA-27 | VA, partial | On a narrow viewport confirmations appeared offscreen. Tested contextual saves, shortcut focus, named task actions and focus after removal. In-session Back and Forward now revisit Ridge views. Retest navigation and task cancellation at VA. |
| QA-28 | Dashboard views R9, synthetic pass | Owner observation, separate from independent findings. Any interaction that guards unsaved work should identify changed items and consequences before navigation, including collapsed editors. Review change, revert, discard, conflict and recovery across views. Include future guarded editors. |

### Targeted integrity follow-up, 2026-12-23

PA remains open. Independent synthetic retest of 28b581d found commented
or displaced front matter leaked private notes, and HTML blocks and Unicode
line separators could create editable headings. Reject ambiguous boundaries
in the shared parser. Replaying the same probes now excludes both private
notes and refuses both edits. A normal CRLF note still targets the exact row.
Interrupted writes recovered, but parallel writers could lose updates.
Serialize revision check through replacement on a stable sibling ridge.lock
in the private local directory. Test two stores racing with the same revision.
Network filesystems and non-cooperating writers are outside this guarantee.
Recheck independently before PA. No live reads or writes used.

R9 uses one before/after comparison for Settings, Services and ordering.
Edge synthetic review includes a collapsed service at 375px, Back with an
edit, manual revert, navigation after save, narrow keyboard reorder and
discard, feed conflict/retry, and Escape during task creation. Confirm
comprehension with the owner and complete independent VA before sign-off.

### Owner checkpoint and reproduction · 2026-12-23

Baseline 72118c8, workspace synthetic comparison build, in-app browser over
temporary loopback. The downloaded file tab was inaccessible. This was an
implementer walkthrough after owner feedback, not independent acceptance.
No production observations, task writes or runtime changes.

| Finding | Evidence and outcome required |
| --- | --- |
| QA-29 · R10 | Edit Cinema, choose Home, then discard. Services remained at scroll 0. Repeat and Save left Services at 505 px. Settings Save left Preferences at 664 px. Resume the intended destination once and acknowledge the outcome. Cancel or failed save must retain edits. Verify with two drafts, Back and Forward. |
| QA-30 · R12 | Choose Book. Cinema kept the play glyph until Save. Open Transfers and both display-name inputs remain visible. Preview changes immediately, keep one open editor, equalize collapsed cards and retain title badges. Local actions affect one draft. Leaving a section exposes batch review. |
| QA-31 · R18 | I/O pressure survived a Storage round trip. CPU + Memory replaced it with a disabled CPU field. Support additive comparison, labelled scales, gaps and summaries. |
| QA-32 · R10, R14, K4 | All in Projects reverted to in-progress after Home. Done and Library also reverted in the walkthrough. Rows concatenate raw statuses. Preserve equivalent core filters for the session. Revisit project-specific labels, alignment and defaults only if Projects returns. |
| QA-33 · R11, R13, R19 | Two columns at 960 CSS px put news below Tasks. Three at 1100 and 1280. Trial tighter margins, restrained corners, larger clock and no decorative arrows. Test readability before setting a breakpoint. Retain the wide banner and accessible navigation. |
| QA-34 · D5–D7, R16–R17 | Observed Selected storage, Native units, namespace wording and Docker-only coverage language. Explain network, service and path scope first. Present missing checks separately from incidents. Synthetic data cannot establish remote capacity or actual service health. Verify at DA and V3. |

QA-23 follows K1 if isolated. P3 and PA must demonstrate that disabled
features cannot disclose data or issue requests. QA-24 concurrent preference
writes remain in PA. No waiver of independent review. The previous R9
confirmation flow is superseded as a design target by R10. Existing evidence
describes the prototype, not completion of the revised behaviour.

## 2026-12-25 · Batch 1 functional evidence

Windows synthetic review on assembly/ridge-autonomous. Python unittest discovery ran 108 tests with 11 skips. Edge standalone.cjs, browser.cjs and assembly.cjs passed. Reviewed Home at 960px, multi-metric history, storage and network topology. Reproduced and corrected malformed list validation errors, missing list refresh after a competing write and misleading health coverage with stale, partial or future Docker evidence. Added regression checks including list lifecycle and native-only data. Separated network shapes from members after visual inspection.

D5 counts observed runtime entities, not deduplicated business applications. R11/R12 baseline checks do not certify the next design. Touch, real native parity and remote capacity remain open. Simulated responses and Windows checks cannot establish Linux permissions, deployed persistence or live coverage. PA requires independent checks of disabled-source isolation, restart and competing writes. DA and VA remain open.

## 2026-12-25 · Batch 2 · PA, R2, F1 and IA

- One independent reviewer on the Batch 1 branch exercised disabled legacy settings (no scheduled access or exported marker), fresh-process restoration and competing list / preference writers (one success, one conflict). Isolated Windows files used the test-only reader shim. Interrupted replacement remains covered by the synthetic suite. Real host storage and permission checks remain required.
- QA-02 and QA-18: subscription lifecycle and conflicts, private canaries, malformed data, redirect rejection, authentication, rate limiting, stale retention, recovery and independent filters. Headless Edge against simulated loopback responses verified two Home widgets, a remote limit change, cancellation, blocked navigation and removal. Reviewed the form at 375 and 1050 CSS pixels. Connection fields are excluded from panel memory.
- Independent review found a credential echo before title truncation, missing Home fallback with absent RPC and a synchronous publisher test that could stall requests. Retests confirmed the revised marker handling, the configured link with absent and null RPC, and nonblocking single-use result tickets. A failing connection endpoint left transfers usable. Conservative masking may suppress benign titles. No live credentials or external publisher were used.
- Local unittest discovery: 115 cases, 11 platform skips. Standalone, prototype assembly and component browser runs passed after preserving the historical prototype wording. Recheck live authentication, framing, publisher behaviour, permissions, persistence and integrated exposure during V2/V3. No production acceptance.

## Batch 3 · D6, D7, R16, R17 and DA

The standalone review distinguishes runtime failures from missing health
checks and treats an exited container with a healthy record as conflicting.
Expected NFS mounts remain visible without services. Windows synthetic
fixtures and Edge exercised missing, idle, failed, changed and ambiguous
mounts, disabled applications, historical capacity and recovery. The CLI
tests cover denied metadata, escaped names, reserved space, stale identities
and overlapping views. Linux CI additionally exercises descriptor reads
against a temporary local directory and lock exclusion with a simulated hang.

### Extended Batch 3 · DA passed on 2026-12-26

The approved reviewer reproduced lost static companion mounts, false
recovery after losing unit evidence and conflicting health absent from
Attention. Corrections landed before the operational assessment extension.
The prior review does not certify the later changes.

Owner-supplied native results confirmed service and timer inventory parity,
NFS source, read-only flag and exact capacity bytes for the attached
share. An obsolete export was intentionally removed. The installed
monitor reported a fresh healthy observation with a plausible age.
This does not test outage recovery or notification delivery.

Unit-file enumeration previously failed despite successful native listing.
The revised collector filters locally. The independent Docker comparison
had assumed a health field on unchecked containers. It now compares the
optional field and runtime state by identity. A private replay of the native
distribution matched and a missing record produced a difference.
The owner's follow-up host run returned complete share discovery without
diagnostics. Mount and automount state agreed with the on-demand policy.
Docker inventory matched by identity, lifecycle and optional health result
with zero differences. The checker identifies the collector revision
a731d27. The subsequent UI changes through 2a1e708 left its modules intact.
This closes discovery acceptance for the sampled host. Keep host-specific
evidence outside the repository.

Browser fixtures cover missing application checks, a native-only service,
inactive jobs, conflicts, failed units, stopped containers and partial
provider counts. A synthetic pass establishes presentation and reasoning
over the supplied evidence only. Retain the live and independent gates.

## Batch 4 · functional closeout, 2026-12-26

This checkpoint supersedes earlier baseline holds only for the evidence
listed here and in the preceding batch records. It does not certify release.

- R13 / QA-06. The independent Edge review exercised pointer movement,
  keyboard shortcut movement and undo, cancellation and reset. Edit Home
  now retains up to 32 layout changes for undo within the current draft.
  Cancel discards the entire draft. Browser touch emulation exercised add,
  undo and cancel at 375 CSS pixels. The banner remains separate. Retain
  physical touch, visible drag reflow and the unified editor for Experience.
- R15. The reviewer found that selecting the first list stored an empty
  reference. Replacing the list set could silently display another list.
  Explicit selections and new widgets use list IDs. When saving a changed
  layout, legacy default references resolve to the first available ID.
  Unsaved legacy defaults still follow the first list until then. An absent
  explicit ID stays unavailable until reassigned. Independent retest passed
  first and nonfirst loss, reassignment, sibling isolation, rename, cancel
  and sequential undo. Simulated server reload tested the saved reference.
  R15's functional cases pass. Its tracker status still depends on R13.
- Regression scope includes the Python fixtures and the rebuilt standalone,
  prototype and component browser runs. Reviewed rendered Home and editing.
  The isolated review resets on reload. It cannot establish multi-device
  persistence, private feed availability or production readiness.

R19 remains an owner decision after the new interaction trial. Carry VA,
V1 through V3 and SHIP into planning with their original criteria. Retain
production and live integration holds including the client fallback,
permissions, external sources, operational safety and recovery. No new
real host observation or deployment in this batch.
