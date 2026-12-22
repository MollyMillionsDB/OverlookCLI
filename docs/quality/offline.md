# Q7a • Offline assessment of Ridge and OverlookCLI

**Assessment performed. Product acceptance remains open.** Reference code
[9M.21](https://github.com/MollyMillionsDB/OverlookCLI/commit/9c1b355442807d03077fea4ce6b3ad66f2082551)
at Q0 revision 4bf61b0. Compared 51 local source, markup, styling and test
files in dashboard, overlook and tests to that branch after normalizing line
endings and trimming outer whitespace. No operator data was required.

## Reproduce

From the repository root with Python 3.10+ and the dashboard assets described
in [CI](../../.github/workflows/test.yml), run the following. The two Python
suites need no browser assets. Set LAB_BROWSER to a compatible local Chromium
executable and install the CI Playwright version for the last two commands.

```sh
python -m unittest discover -v
python -m unittest docs.quality.probes -v
python -m dashboard.build
node dashboard/assembly.cjs
node dashboard/browser.cjs
```

Run separately. The [acceptance probes](probes.py) are opt-in, return nonzero
for outstanding discrepancies and are outside default discovery. Do not invert
assertions to endorse current defects. During repairs, move resolved checks
into the corresponding regression suites. A safe rejection can pass a narrow
safety probe while the full journey still needs separate validation.

## Evidence

- Windows synthetic baseline, 83 tests collected, 73 passed, 10 skipped.
  Skips cover Linux installation, subprocess, Git, deadlines and Unix state
  permissions. Both browser suites passed on Edge. The lab reported 17 panels,
  seven scenarios and three densities. Earlier [Linux CI](https://github.com/MollyMillionsDB/OverlookCLI/actions/runs/50851080331)
  passed for 9M.21. It did not run these new probes.
- Eight new checks targeted suspected gaps. One passed and seven failed.
  This is a deliberately selected set of counterexamples, not a defect rate.
- Independent reviews covered discovery, functional correctness, reliability,
  privacy, architecture, product and visual usability. Reviewers shared the
  same model family and some had the initial register. Two separately found
  the checklist mismatch. The lead reran the probes and used a separate
  in-app browser against a disposable loopback build.
- In the synthetic browser the failure banner opened Attention, the timer
  and container counts were distinguished in Monitoring, and Back returned
  from All binds to Selected storage. Keyboard Move later kept focus on the
  moved tile's grip and Cancel restored order. Leaving Settings with Tasks
  unchecked and returning reset it without a warning (QA-01). Home labels
  omit their effect (QA-05). Arrange replaces icons with text and two
  controls per tile. The heading and instructions touch (QA-06).
  The empty bind selector contradicted the instruction (QA-20).

| Probe | Independent expectation | Observed |
| --- | --- | --- |
| inventory_identity | The same two IDs in reverse order match. Swapping one produces both differences. Timeout stays unknown. | Passed, QA-04. Separate unit substitution also identified both sides. |
| task_identity | Toggle the displayed child or reject the ambiguous section. | The flat parent changed, QA-07. The check mirrors the two-row display filter. Independent in-memory removal also selected the neighbour. |
| note_header | Display body alone for an accepted header or refuse ambiguous input. | Trailing spaces exposed the excluded synthetic marker, QA-08. |
| partial_startup | A host sample remains available with a failed first inventory. | State.export returned no snapshot, QA-09. |
| sibling_mount | The pears view does not establish access to apples. | Both queries returned observed use, QA-10. |
| unavailable_descendant | The declared dependency survives loss of its mount. | Exact query found it. Parent query missed it, QA-11. |
| mount_path_whitespace | Preserve the path and read-only flag. | Escaped space passed. Nonbreaking space truncated the path and reversed the flag, QA-12. |
| single_container_two_selectors | One stable container ID counts once. | Two rows returned, QA-13. |

## Independent visual review

The 375 and 1440 pixel Home renders and service catalogue support three
additional questions for Q7b. The synthetic Transfers tile and Transmission
panel use different names. The catalogue explains that web availability is
untested only below eight cards. On mobile, Tasks follows the transfer,
RSS and project lists. Check whether a person can associate a shortcut with
the correct client, distinguish container health from URL availability at
the first card and reach Add task through Work without scrolling Home.
These are usability hypotheses. The observed alert link already leads to
the correct job even though it has no shortcut.

## Other evidence and limits

Reviewer experiments outside the saved probes used synthetic projections and
temporary state. QA-14 used a null state beside a valid row in containers.inspect
and human_row. QA-15 compared live.launcher with ridge.preferences and draft()
after route turnover. QA-16 and QA-17 exercised Store.read and a failed write
before os.replace. QA-18 simulated loadPrefs with a smaller remote limit.
QA-19 follows from projectsCard slicing four entries before the separate
active-pin exclusion. QA-21 is a scheduling hypothesis. No continuous soak,
production permissions, real embedding, private integrations or cross-device
durability were verified. See the [register](register.md) for retests.

## Live handoff

The owner starts the existing temporary Ridge 9M.21 lab. Keep task writes
disabled. Do not open note bodies or use shared saves for this pass.

- **Q7b** Check real widths and names, source status, alert to job evidence,
  storage layers, topology return paths, route ambiguity, pins and feed
  summaries. Observe refresh without saving. Record what the UI communicates
  before looking up implementation details.
- **Q7c** Record source age, installed CLI version and selected scope.
  Compare independently observed identities, timer vs job, container status,
  mount roots and associations within the same interval. Count changes across
  samples as unresolved until reconciled. Record unavailable comparisons as
  unverified. Keep all private values out of the public record.
- **Q8 and Q9** Reconcile findings with the owner, rank fixes and update the
  standard before approving product work. Do not treat successful review
  execution as acceptance of the affected features.
