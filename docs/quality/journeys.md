# Q1 and Q4 • Product expectations and acceptance cases

This is the target for assessment. A case describes a result to verify, not
a claim that it works or authorization to implement an extension. Use the
[profile](profile.md) for boundaries and the [register](register.md) for gaps.
Each row pairs an ordinary journey with a variation that could invalidate it.
Check the result at the user-facing boundary as well as in the collector.

| ID and user question | Required outcome | Independent challenge and pass condition |
| --- | --- | --- |
| C1 What did I ask the CLI to inspect? | Explicit selectors and combined profiles have explainable scope across collectors. Repeated selectors do not multiply physical resources. | Hand-list a union with an alias, a missing resource and an unrelated sibling. Compare stable identities across human and structured output. Distinguish invalid requests from collection errors. |
| C2 What exists? | A newly introduced service appears on the next successful applicable sample or has an explicit exclusion or coverage reason. Preserve false, zero and observed empty. | Substitute identities without changing counts. Compare both differences. Run at 0, 1, 64 and 65 containers. An inspection limit or denial must prevent a complete claim. |
| C3 What depends on this path? | Separate configured obligations, observed use, ordering and inference. Show evidence even when a required mount is down, or explain the blind spot. | Use unmounted descendants, sibling subdirectories on one export, escaped spaces, Unicode and stacked targets. Compare each edge against an explicit path tree including roots and read-only flags. |
| C4 Can I trust a partial result? | A bad row leaves good neighbours usable. Report source, scope, age, limitation and recovery action where known. | Mix valid, malformed, denied and timed-out inputs. Compare exit status and diagnostics to the [CLI contract](../../README.md). Remove the failure and verify recovery only on new evidence. |
| H1 What needs attention? | Home names the affected job and symptom. Opening it reveals evidence and next action. Counts reconcile within a population and sample. | Pair a waiting timer with a failed job, a healthy monitor and unchecked containers. Verify job, timer, delivery and health remain distinct. Do not invent a cause. |
| H2 What changed over time? | History states units, actual sample span and gaps. A held or disconnected view cannot imply fresh data. | Compare zero, one and two points, missing intervals and backward clock changes against the raw timestamps. Never interpolate absence into health. |
| H3 What storage and network do I have? | Separate devices, partitions, filesystems, binds, volumes, listeners and routes. Keep unavailable capacity explicit. | Mount one backing device twice. Count capacity once, preserve both paths. A port alone establishes neither URL nor reachability. No payload reads. |
| H4 Can I recover my place? | Topology exposes groups, exact paths, direction and evidence by pointer and keyboard. Back, Forward and Reset have distinct effects. | Drill into two groups, go back, refresh, remove the selected item, then change branch. Preserve valid context, explain invalid selections, clear obsolete forward history. Empty graphs offer a useful next step. |
| S1 Can I find and open the right service? | Inventory and launchable URLs remain distinct. Explain route-only, conflicting and unknown associations. Search finds aliases and display names. | Use two URLs on one container, two services with the same label, a non-web worker and a replacement container. Keep preferences on the intended URL and avoid duplicate launch targets. |
| S2 Can I personalize Home? | Describe effect, scope and save point. Preserve recognizable icons, order and focus with drag, keyboard and simple taps. Cancel restores the original. | Move across a wrapping row. Hide a service, add another, disconnect mid-edit and reopen. Check a second client after Save. A rejected stale save preserves the draft and offers recovery. |
| S3 Will settings survive failure? | Ordinary edits work within advertised bounds. Reject invalid or oversized state without losing the previous revision or unrelated preferences. | Exercise 30/31 pins only in deferred KB tests, 128/129 URLs, 24 KiB boundaries, interrupted write, restart and two clients editing one base revision. Compare persisted state and temporary files. |
| F1 Can I configure and read feeds? | Clearly separate private connection setup from Home visibility, filtering and limits. Show what is supported, disabled, empty, expired or failing. | Test an unfamiliar source, missing metadata, duplicates across feeds, exclusion conflicts and remote limit changes. Confirm one failure leaves other sources usable. Use the R2 server boundary below. |
| F2 Can I use the transfer client? | Show useful read-only activity without a client. For a trusted configured client offer an explicit direct link even when framing fails. | Simulate refusal, absent RPC and stale activity separately. Verify actual authentication and framing only in the authorized lab. Never change proxy policy for a test. |
| W1 (deferred KB) Where is my work? | Search, activity, explicit pins and the checklist retain their own meanings. A document remains discoverable when publication is offline. | Pin five active documents, remove one source and introduce ambiguous names. Each pin remains reachable or explained. Git housekeeping must not masquerade as project activity. |
| W2 (deferred KB) Can I edit this task safely? | Read-only by default. Display and mutation must identify the same revision and exact row. Reject ambiguous edits and preserve neighbouring bytes. | In a disposable fake writer test nested, blank, duplicate and CRLF rows plus concurrent revision changes. Capture the proposed diff for add, toggle, edit and remove. No real writes. |
| P1 What leaves the source? | Only intended fields reach their intended consumer. Keep private connection data, metadata and diagnostics out of unrelated surfaces. | Place distinct synthetic markers in excluded fields and an allowed title. Check CLI, API, HTML and error paths. Only the title may appear. |
| P2 What survives an outage? | Distinguish available evidence, stale prior evidence and failed startup. Sources recover independently within their applicable sampling cycle. | Fail inventory first and after success. Delay one optional provider. Check other timestamps, bounded history, request load and resource growth across many cycles. |

## Ridge 1.0 checks

The IDs below are roadmap tasks. The table above uses journey IDs. Apply
both where relevant. Use the [decision table](references.md#ridge-10-decisions)
for rationale. For each changed path, predict the result from a hand-built
fixture, operate the rendered build where applicable and compare the actual
output and saved state. Vary at least one assumption beyond these examples.
Retain existing failure, privacy and accessibility checks.

### Standalone first use and tasks

- **P3.** Start clean with no optional providers. Reach Home and local tasks
  without setup. Repeat with synthetic legacy credentials, pins, document
  titles and a configured writer. Trace startup, refresh, search, direct
  navigation, exports and attempted writes. Require zero KB requests, reads
  of private notes or mutations. Confirm no secrets, phantom results or dead
  tabs. Compare legacy data before and after. Keep W1 and W2 isolated.
- **P4 and PA.** Use two clients on the same revision. Edit different tasks,
  then the same one. A stale write must leave the winning revision intact
  and offer recovery. Interrupt persistence and restart. Compare complete
  lists, IDs and unrelated preferences against the expected committed state.
  Check empty, invalid, oversized and boundary records. Repeat QA-24 for
  preferences. PA requires independent verification of isolation and writes.
- **R14 and R15.** Add duplicate titles across two lists and within one.
  Rename, complete, reopen, archive, restore and delete by identity. Require
  confirmation or real undo for deletion. A checkbox commits immediately,
  with rollback and an explanation on failure. Text edits use R10. Show one
  list twice with different limits, then rename it. Both titles and the full
  view must agree. Reassign one widget, remove the other and verify no task
  changed. A missing list offers reassignment without silently switching lists.

### Editing, navigation and Home

- **R10, QA-29 and QA-32.** Explain each setting's effect, audience and save
  point. Change two sections. Fold the first and inspect the global summary
  of old and new values without exposing secrets. Save or discard the second
  locally. The first must remain dirty. Manually restore it and verify all
  markers clear. Repeat with batch actions and check every affected value.
  Hold a draft across refresh and a competing save.
- Follow a link, Back, Forward and a search result with pending edits.
  Save successfully or discard and arrive exactly once at the intended
  destination with feedback and predictable focus. Cancel, validation error,
  failed save and conflict must keep the original location, scroll and edits.
  Returning to a session filter or metric must preserve it without a dirty
  marker or a preference write.
- **R12, QA-30.** Change an icon and name. Preview immediately. Click outside,
  then open another card. Check one expanded editor, badges by dirty titles,
  local Save and Discard beside restore defaults and aligned collapsed cards.
  Check long names, offline icons, hidden shortcuts and rediscovery. Search
  mixed case, punctuation, two matching aliases and a miss. Enter must not
  silently launch an ambiguous match. Escape restores focus.
- **R11, R13 and R19, QA-33.** Compare 960, 1100 and 1280 CSS pixels with
  realistic titles, zoom and a narrow phone. Try three columns where readable.
  Check the wide banner, meters, clock, actionable alert and keyboard links.
  Enter Edit Home, add, configure, reorder across rows and remove repeated
  widgets. Verify insertion feedback, tap alternatives and keyboard position.
  Cancel, reset layout and save separately. Confirm reload order, unaffected
  connections and lists, and recovery after a rejected save. Take the rendered
  density and editing paths to the owner at R19.

### Infrastructure

- **D5, D6 and R16, QA-34.** Hand-map a native service, similarly named
  container, two routes, unmatched URL and non-web worker. Reconcile Home,
  Overview, Services, Inventory and Network by identity and sample. Explain
  coverage denominators. Show runtime, health, reachability and freshness
  separately. Pair a waiting timer with a failed job. Name the symptom and
  link to evidence. Never promote missing checks to incidents or successes.
- In Coverage compare unconfigured, disabled, denied, partial, stale and
  recovered sources. Show affected scope, last success and a useful next
  step. Check that unavailable optional sources leave the rest usable.
  Require fresh evidence before clearing a failure. No new probes.
- **R17.** Separate local filesystems, network mounts and application paths
  in plain language. Reveal exact targets on demand. In Topology expand a
  shared parent, select one service and recover via Back. Compare direction,
  hidden counts and declared versus observed relationships with the list.
  Include a cycle, isolated node, missing target and narrow viewport. For D7,
  disconnect the application fixtures and compare required, optional, manual,
  failed and idle NFS states. Deny mount evidence, substitute an export,
  stall a capacity worker, verify no overlapping retry, then recover.
  Compare used, available and total bytes separately on an approved live host.
- **R18, QA-31.** Start with pressure, add CPU, then add a different unit.
  Preserve the first metric and time window. Label each scale, split plots
  when needed and align timestamps. Remove a series and navigate away and
  back. Hand-check latest valid value, sample count, span and applicable
  summaries with zeros, gaps, one point, counter resets and clock regression.

### Connections and presentation

- **R2.** After PA, S1 and R10, use isolated public RSS and unfamiliar Atom
  fixtures. Add, test without subscribing, save, rename, rotate credentials,
  disable, re-enable and remove. Retain identity on edits. Preview affected
  widgets before removal. Confirm disabled polling stops and removal clears
  stored connection secrets. Check anonymous access, secret URL paths and
  queries, and optional HTTP Basic over verified TLS. Keep secrets server-side
  after entry. Inspect browser responses, preferences, exports, logs and errors
  for synthetic markers.
- Reject disallowed destinations and redirects by default. Bound response
  size, time and parsing. Try malformed XML, unsafe markup, a timeout, 304,
  401 and 429. Check last attempt versus last success, backoff, manual retry,
  stale entries, successful empty results and recovery. Verify another feed
  continues updating independently.
- **F1.** Put one source in two widgets with different titles, limits and
  filters. Inclusion matches any listed keyword and exclusion wins. Distinguish
  no matches from source failure. Try equal titles with distinct IDs, missing
  IDs, missing or future dates and long text. Preserve independent items,
  stable order and safe public links. Keep private entries title-only. Removing
  a widget must not unsubscribe or change a sibling.
- **R5 and IA.** Verify zero activity, failed transfers, stale and absent RPC,
  with and without a trusted client URL. Keep the configured direct link
  available independently. Recheck provider isolation and actual data exposure
  across integrations. Live authentication remains a separate authorized check.

## Completion boundaries

For each affected workstream, record the case IDs, build, environment, independent
expectation, actual observation, unresolved risks and retest. Check the combined
product again when a shared boundary changes. A pass in one environment covers
only that path. Future snapshot comparison, production hosting, a general
knowledge editor, native monitor replacement and live task permissions remain
separate decisions. R13 is limited to supported Home widgets.
