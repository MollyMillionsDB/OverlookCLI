# Dashboard component review

## Standalone Ridge checkpoint

Open Overlook-Compare.html for the standalone synthetic Home. Edits there
last until reload. The component lab and the CI-only Prototype.html retain
historical regression cases. Earlier Knowledge, project pins and Git task
instructions below do not apply to standalone Ridge. Never grant a writer
credential for this build.

The assembly server ignores legacy KB settings. Work starts with one local
list. In Edit Home choose Add widget, select a task list and save the layout.
The initial Tasks widget follows the first list. Rename a list in Work and
its widgets follow it. Adjust a widget or remove it without deleting tasks. A checkmark saves
immediately. Use Edit to change a title, Archive to set an item aside and
Archived to restore or permanently delete it. If another client saved first,
copy pending text, cancel the edit, reload tasks and check before retrying.
Local lists live beside preferences in lists.json (32 lists, 1,000 tasks
total, 512 KiB). They are shared by clients of the same review server.
There is no migration or synchronization with external notes.

See the [release decisions](../docs/quality/references.md#ridge-10-decisions)
and [verification cases](../docs/quality/journeys.md#ridge-10-checks).

## Custom RSS and Atom subscriptions

In the connected standalone review, open Settings → Feed connections → Add
feed. Give it a shared name and enter a direct HTTPS URL. Test connection
reads without subscribing. Save feed stores a connection, even if polling
is off. Then use Home → Edit Home → Feed → Add widget. Choose the source,
optionally enter a heading and comma-separated include or exclude words,
and select 3, 5 or 8 entries. Any inclusion matches, exclusion wins.
Save changes. Repeat to use the same source twice. The offline HTML only
simulates this with sample data. Do not enter real credentials in a demo.

As in [subscription managers and dashboard editors](../docs/research/ridge-1.0/01-feeds-and-home.md),
removing a widget leaves the subscription alone. Removing a subscription
previews affected widgets and deletes its connection. Reassign or remove
the remaining Home slots in Edit Home. A conflicting save keeps the draft.
Copy any nonsecret edits, cancel, reload connections and reapply them.

- Choose Private URL for path or query keys, Basic for username/password
  or Bearer for a token. Only choose Public for unsigned feeds with safe
  links and no query. Private entries expose titles only. Conservative
  filtering can omit titles matching path components or secret values.
  Use trusted publishers. Never put secrets in names, titles or filters.
- On edit, leave URL and credentials blank to retain them. Supply the URL
  when switching access modes. Re-enter credentials when replacing an
  authenticated endpoint. A connection is shared with the review session.
- The private state directory holds subscriptions.json (owner-only plaintext,
  16 sources, 128 KiB). Protect the account and backups. Polling starts with
  the server. Disabling stops scheduling and drops cached rows. A request
  already in flight may finish but cannot republish into the removed slot.
- Direct verified HTTPS on public IPv4 port 443 only. No redirects, local
  servers or compressed responses. UTF-8 RSS 2.0 and Atom, 512 KiB, 8 s
  worker deadline, at most 100 displayed entries. A failed refresh retains
  the last good session result with its time. Normal refresh is 30 minutes
  (minimum 15), with increasing delays on errors. Check the last result
  and next attempt in Settings. Manual refresh respects rate limits.
  Built-in sources keep their existing separate configuration.

## Standalone changelog

2026-12-23 · Development build on assembly/ridge-autonomous. These changes
are available for owner review. They have not passed production acceptance.

| Area | Change and research rationale |
| --- | --- |
| First use | [Home Assistant onboarding](../docs/research/ridge-1.0/03-dashboard-conventions.md) influenced keeping optional providers out of the first-run path. No KB navigation, note fetch, pins, task writer or repository polling in standalone assembly. Legacy settings stay dormant. |
| Task lists | [Local lists and task cards](../docs/research/ridge-1.0/02-tasks-and-service-model.md) inspired one default list, multiple named lists and lightweight checkboxes. Completion, archive and deletion are separate operations. Stable IDs distinguish identical titles. Conflicts preserve the committed revision. |
| Home | [Glance and Homepage](../docs/research/ridge-1.0/03-dashboard-conventions.md) informed the column proportions. Owner feedback kept the landscape, clock and meters. Tighter spacing, reduced corners, sans-serif headings and fewer decorations make three columns viable at 960 CSS pixels in the fixture. |
| Layout | [Sections and cards](../docs/research/ridge-1.0/01-feeds-and-home.md) informed in-place placement, preview, reset and cancellation. Move headings by drag or buttons. Task widgets can repeat with different lists and limits. Custom feed widgets can also repeat. Built-in feeds retain one slot per source. Shortcut order still has its own Home action. |
| Services and preferences | [Editing precedents](../docs/research/ridge-1.0/05-storage-editing-search.md) informed local Save and Discard, a batch review and resuming a blocked destination. One service opens at a time. Its title and icon preview edits. The title retains a marker on collapse. Ambiguous search requires a selection. |
| Overview and Coverage | [Monitoring](../docs/research/ridge-1.0/04-monitoring-and-history.md) and [runtime checks](../docs/research/ridge-1.0/05-storage-editing-search.md) informed the distinction between process evidence and app checks. Separate runtime identities survive similar names. Several URLs do not multiply a backend. No URL probes or new adapters. The unit of counting is an observed runtime service, not a deduplicated business application. |
| History | [Grafana comparisons](../docs/research/ridge-1.0/04-monitoring-and-history.md) informed adding individual metrics, retaining a time window and showing separate usage and pressure scales. Gaps and sample summaries remain visible. |

### Verification scope

Windows and headless Edge, synthetic builds. Run python -m unittest discover
and the browser jobs in the CI workflow. The standalone script covers 320,
375, 760, 960, 1100 and 1280 CSS pixels, edits across sections, navigation,
list selection and widget reassignment, a simulated conflict, ambiguous
runtime evidence and mixed chart axes. Inspect the rendered results. The
legacy assembly suite uses a separate synthetic prototype build.

Open checks include real Linux ownership and permissions, stale and competing
clients on the actual server, native inventory parity, touch hardware, saved
layout recovery after interruption and the owner's daily-use review. The
custom feed review uses synthetic publishers. Live authentication remains unverified.
Live NFS acceptance and KB integration remain outside this build.

## Network storage in standalone Ridge

The same-host Linux review server checks NFS declarations and mounts at
startup and about every five minutes. It uses the checkout's shares collector
without changing the installed CLI. Required but missing storage is visible
in Attention and Monitoring even with no applications. A failing mount unit
is evidence of a mount failure. A stalled capacity check alone does not
prove that the server is down. Check Storage for the last observation,
mount details and gaps in coverage. Compare the exact target and export
with native evidence before drawing conclusions.

An armed on-demand mount needs no measurement while idle. Manual and
optional entries remain visible. Only an attached, unambiguous NFS target
is eligible for an unprivileged capacity check. Individual sizes can overlap.
Never add them to estimate physical capacity. The displayed available space
excludes reserved blocks and may differ from total less used. Last successful
sizes are session-only and marked historical after an unsuccessful read.
The offline preview contains illustrative values only.

## Component lab and historical prototype

The default development lab is a standalone offline HTML file. Download the Overlook-Lab
artifact from the isolated tests run, unzip it and open Overlook-Lab.html in a
modern browser. No server, npm runtime, login or CLI installation required.
Start with Topology, select the shared view, switch evidence and try upstream
and downstream. Pair Overview with Monitoring, then simulate stale or partial
data. Add and complete a task alongside Documents. Reset discards sandbox edits.

## 9A–9B · Boundary and lab

The CLI stays independent. This directory is excluded from installation.
The browser consumes allowlisted observations and prepared source data only.
It has no service credentials, command execution, scheduler, Docker socket,
operational controls or notification delivery. Bootstrap 5.3.3, Chart.js 4.4.1 and Cytoscape.js
3.30.3 are embedded at build time with SHA-256 verification. Rebuild from
the repository root using the lab job in .github/workflows/test.yml. Keep
the two downloaded dependencies and generated HTML outside commits.

Register panels in lab.js by group. A panel accepts a DOM parent, renders
using text nodes and reads the current sample. Keep missing, zero, stale,
partial, failed and unchecked states distinct. Use both widths and the pair
selector. Loading and empty are shared placeholders. Failure and long data
exercise selected fields and source boundaries. These previews are illustrative,
not a simulation of every production outage. Sidebar placement and colors
are provisional.

## 9C–9D · Local sampling

Use the trusted Python API or pipe CLI schema 1 JSON into the separate
consumer. For a local Linux development check in a private directory with
the repository on the Python path:

    umask 077
    python3 -m overlook -Hj | python3 -m dashboard.sample history.sqlite demo --same-host > sample.json

Use a private profile including host, docker, mounts, checks, relationships
and monitors for broader coverage. Feed partial reports too. Inspect the
CLI exit status independently. Select the resulting JSON in the lab's local
sample control. Only infrastructure panels are enabled there. Never publish,
upload or commit these files. Paths, labels and images can identify services.
Accept only trusted local samples. Reset to return to the synthetic environment.

The input limit is 8 MiB. The projection preserves per-source coverage and
diagnostic reasons, with at most 1,024 rows per section. The SQLite database
retains only counters and metrics for up to 24 hours and 1,440 observations
per configured environment. Assign each host a stable unique environment
slug, restrict the configured set and serialize sampling per host. Use
--same-host only on fresh data from this machine. It adds Linux aggregate
CPU deltas and root capacity. This historical capture path never samples remote space.
First samples and detected resets have no CPU rate. Pressure is Linux PSI
some over 60 seconds. Graphs leave missing values and long gaps open.
Samples are static. The lab flags future or older than three minutes on
import. Monitor freshness remains the checker's observation at capture.
This is development history, not step 10 snapshot retention or drift.

## 9E · Relationships

Select a box or use the node menu to enable direction. Upstream follows
incoming paths and Downstream follows outgoing paths. Clear resets selection.
The legend explains parallel evidence and the limits of inferred connections.
The graph refits when its panel changes size. The map palette lives in lab.css.

Nodes use typed identities within one environment. Arrows lead from a
queried resource toward a matching subject. Observed namespace mounts and
declared binds can coexist. An inferred path through a producer and shared
view is a hypothesis. Native edges include ordering and wants. Inspect the
relation before concluding a hard dependency. A visible mount does not prove
payload use. Ancestor and configuration references do not form dependency
edges. Grouping by Compose project shows members from Docker inventory,
including auxiliary containers. Grouped edges do not apply to every member.
Filtering changes graph traversal. Always check Coverage before interpreting
an apparent absence. Large, dense real inventories still need usability review.

## 9F–9G · Service and knowledge sources

sources.js defines adapters. Launcher entries map display name, group,
icon path, trusted HTTP(S) URL and container name. Status describes container
evidence only. Local search covers configured services and supplied documents.
Transmission accepts a torrent-get response with name, percentDone, status,
rateDownload, rateUpload and uploadRatio. Negative ratios are excluded from
ranking. RSS 2.0 parsing uses plain titles and permits only Hacker News
discussion links. Keep tracker keys, raw private RSS, RPC sessions and
credentials server-side. Only synthetic XML and RPC responses are used here.
A future approved host adapter must project private inputs before delivery
to the browser, bound requests, cache independently and report freshness.
No live integrations or external fetches run in this lab.

Selected Markdown documents, headings and project lists work without a
publishing service. The example Projects section uses lines like
`- [active] Example` with active, paused, planned or done. This is a proposed
input convention, not a KB migration. Tasks use a dedicated plain Markdown
checklist with one top-level item per line. Checked rows retain completion
history. Exact expected text guards sandbox edits. No KB writes, persistence
or authorization service exists here. A future shared editor needs explicit
approval, authenticated document allowlisting and server-side revision
comparison before saving. Keep agent edits in the same underlying document.
Full-vault publishing and contextual links are separate decisions.

## 9I · Private capture on Linux

This is a point-in-time review. It does not expose a server or poll on tab
open. From a trusted checkout, as the ordinary operator, using an already
installed CLI and existing scoped profile:

    id=$(python3 -c 'import uuid; print(uuid.uuid4().hex)')
    config=$(printf '%s' '{"news":true}' | base64 -w0)
    targets=$(printf '%s\n' /mnt/example | base64 -w0)
    bash dashboard/capture.sh "$id" "$config" example "$targets"

Use only non-secret options in that command. The first capture downloads
pinned CSS and graph assets from GitHub and checks their digests before
embedding. Every run repeats the download. Only the installed discovery
binary runs via sudo. Data flows into an ordinary-user process. The host,
scoped profile and broad inventory are separate reports and may race.
The broad report supplies checks, containers, relationships and structural links. With rc6, two additional passes sample resources and compare native inventories. The scoped
report supplies host, mounts and monitor evidence. Partial results are
retained. A three-second interval supplies a second CPU point. This does
not establish trends. Review Coverage before interpreting the graph.

Copy /tmp/lab-ID/review.html over SSH to a private location and open it
locally. Treat that file as sensitive even after switching to synthetic
mode. Remove the remote copy after transfer. Reset selects synthetic data.
Server snapshot reopens the fixed capture. There are no live browser requests.
No deployment, automatic KB writes or automatic notifications.

Optional private JSON at ~/.config/overlook/review.json must belong to the
operator with mode 600. It overrides command fields. Keep it outside Git.
Choose only trusted endpoints and deliberately approved excerpts.

- services is an array of [name, group, HTTP(S) URL, container, optional icon
  index 0–3]. Use direct links without credentials or URL parameters.
- vault is the absolute directory of a trusted local Markdown mirror.
  areas explicitly opts in area ranges, e.g. ["60-69"]. Never include
  sensitive areas. INDEX.md supplies structural links. Area and topic homes
  must declare normal visibility before any subjects are read. Only simple
  scalar frontmatter is supported. Work reads status, not source. Only
  subject names, homes, status and requested sections reach the browser.
  sections maps subject IDs to approved level-two headings. Excerpts are
  bounded to 3,000 characters in the initial 8 KiB. No automatic redaction
  of approved prose. Do not select sections containing credentials.
- rpc is a trusted Transmission RPC URL. Optional auth is user:password.
  Only torrent-get is sent, with one session challenge retry. news enables
  Hacker News RSS. tracker is a private RSS URL. Use verified HTTPS or
  loopback HTTP. For interactive reviews set prompt_tracker to true to enter
  the HTTPS feed URL once at a hidden terminal prompt. Enter skips it. The
  value is never saved by the capture and is excluded from output. Redirects are rejected. Only titles and validated Hacker
  News discussion links are projected. Titles and transfer names are private.
- A separate optional ~/.config/overlook/review-tasks.md (mode 600, maximum
  16 KiB) provides checklist lines for test edits. Edits stay in the tab.
  To read a shared checklist instead, include its approved section in
  sections and set task_document to the exact subject basename without
  .md. This takes precedence over the local file. Only checkbox lines reach
  the editor. Editing never writes to the original document.

Missing providers stay disabled. Failed providers are isolated. Check file
visibility, trusted certificates and endpoint availability privately before
retrying. Do not paste credentials, raw XML or the private HTML into issues.
The Linux adapter bounds input sizes and uses deadlines for individual
sources. Unresponsive kernel filesystem I/O can outlive user-space deadlines.

## Review gate

9H approved the visual direction. 9I connects real inputs for 9J review.
Defer Home, Work and Infrastructure composition to 9K. Deployment behind Nginx needs a
separate access review, live evidence and rollback plan. Native checks and
delivery retain ownership. No new environments are enrolled.

## 9J · Completeness checks

New containers enter Inventory, the topology node list and Launcher's
unassigned section by identity on every capture. The live launcher includes configured shortcuts and eligible declared HTTPS routes. A service can have multiple URLs and a URL can have no identified container. Use service mappings for preferred URLs.
Use the Network panel to compare sockets and publications. Named projects
are structural groups. Membership never proves application dependency.
Selected storage traces scoped path evidence. Storage lists host layers separately. Switch views for network membership,
all declared binds, published ports and one-hop systemd references. Large
maps above 400 nodes or 800 edges explicitly require narrower scope.
A disconnected node has no represented edge in that view.

Coverage shows independent set comparisons, unsupported sources, unassigned
containers and configured targets absent from discovery. None observed
means the collector returned no matching records. Unknown means insufficient
evidence. Not inspected means outside the report. Not applicable is used
for a stopped container's resource sample. Partial, denied, unavailable,
timeout and stale remain distinct. Missing native probes, failed services
and missing configuration are separate issues. No attempt is made to infer
HTTP health, configured but inactive health checks, proxy routes, application
credentials, database dependencies or past inventory changes.

Check a newly introduced container, one without links, a hidden auxiliary
service, a stopped worker, a timer and a failed source. Compare equal-count
but different identity sets. Test withheld private notes and unavailable
providers. Keep Feeds separate from Services and Work separate from Documents.
The independent checks compare immediate enumerations, not historical drift.

## Temporary live lab (9J)

Use a trusted, clean checkout and installed rc7 on Linux. From its root, with
SSH forwarding local 127.0.0.1:8765 to remote 127.0.0.1:8765, run:

```bash
token=$(python3 -c 'import secrets; print(secrets.token_hex(16))')
printf 'http://127.0.0.1:8765/%s/\n' "$token"
bash dashboard/live.sh "$token" e30= example L21udC9leGFtcGxl
```

Here e30= encodes an empty JSON object, example is an existing private profile
and the final argument is base64 for newline-separated absolute paths.
Keep credentials out of arguments. Use an optional owner-only mode 0600
~/.config/overlook/review.json for overrides (including sensitive sources).
Only run this on a trusted host. The fixed standalone producer runs under
sudo, invokes the installed CLI, and sends observations over a one-way pipe.
The web process runs without sudo. It serves only a token-scoped page and
state on loopback. Treat the URL as private. No requests trigger discovery.
Use Ctrl+C to stop. The producer exits after at most 72 hours. Normal exit
removes its mode 0700 temporary directory. After abrupt termination check
/tmp/overlook.* for private remnants. No system service or proxy changes.

Host samples every 15 seconds accumulate up to 1440 points (about six hours)
in session-local SQLite. Gaps remain visible. Usage refreshes every 30s,
monitor state every minute, structural inventory every five minutes and
audit every 15 minutes. These observations are asynchronous. Refresh held
panels explicitly. External fetches may delay updates. Optional inputs:

- repository (owner/name), areas, sections and task_document select Git
  metadata and Markdown. Use a dedicated read-only GitHub deploy key at
  ~/.ssh/overlook_lab_readonly. The client obtains GitHub SSH host keys
  via HTTPS metadata and fails closed. A temporary depth-one bare repository
  includes **all files at the current revision**. No working tree, publication,
  scripts from the KB, write-back, or fallback to another mirror. Live tasks are read-only. Offline edits remain disposable. Only configure sections safe to display.
- nginx is an absolute trusted directory of readable .conf files. dns_suffix
  limits automatic shortcuts. Literal HTTPS root routes on allowed hosts qualify even when the backend
  cannot be identified. Use exclude_hosts for exact lowercase exceptions.
  Unresolved targets have no container health claim. Configured services
  take precedence. Check Coverage and Topology → Proxy routes for other
  declarations. Includes, variables and alternate paths can be missed.
  No claim of activation, browser reachability or application health.
  From the checkout, python3 -m overlook.routes /path/to/conf.d prints
  the filtered declarations without a dashboard.
- timers maps watched timer names to maximum trigger ages in seconds.
  Inspect other loaded timers independently. Trigger age is evaluated at
  inventory time using the server timezone. Missing evidence stays unknown.
  Existing native jobs and notifications retain ownership of execution.

Chart.js is downloaded from cdnjs/cdnjs with a pinned digest, as are the
other two assets from their upstream repositories. See capture.sh for URLs.

## Component acceptance (9J.16–26)

Use the density selector to compare Compact, Summary and Detailed treatments.
The live lab preserves control values, selected graph identities, graph viewport
when compatible, disclosures and inner list scroll across refresh and pairing.
Values are scoped to this tab. The Refresh button applies the latest cached
snapshot. A held panel shows observation ages. Live checklist entries are
read-only. Documents render a safe subset of Markdown as text nodes. The
project population is status-tagged notes, with excluded notes counted separately.

Storage groups host layers separately from profiled mount evidence. Remote
and FUSE usage is intentionally unknown. Volume names identify attachments
on this daemon. Device numbers can correlate host targets within one sample.
No capacities are summed. Charts show actual duration, local time, optional
CPU and memory comparison and accessible sample values. Network groups use
name hints and keep raw evidence searchable. Topology includes a relationship
list and focus controls. Proxy layouts prioritize readable rows and may need
panning. Use Fit for the entire graph. Monitoring distinguishes timer state
from linked execution errors. A failed job is counted once per service.
Feed presentation is shared. Private tracker rows remain titles only.

The lab CI artifact includes twelve synthetic screenshots at two viewport
widths. Browser checks cover panel overflow, navigation at six widths,
context after refresh, privacy and live-mode rendering with simulated input.
Inspect real source coverage and job evidence separately. No automatic
production promotion follows a passing test.

## Live review 9J.27–31

Launcher shows links and KB search results. Coverage lists containers without
a confirmed mapping. A manual root link wins for its scheme, host and port.
An eligible proxy URL is still offered when its backend is unknown. To give
a discovered URL a private display name, search aliases or an explicit
container mapping, add this object to the private review configuration.

```json
{
  "route_overrides": {
    "https://books.lab.invalid": {
      "name": "Library",
      "aliases": ["bookshelf", "catalog"],
      "container": "reader"
    }
  }
}
```

All three fields are optional. Use the exact URL from Coverage. An override
cannot add a route or waive exclusions. Omit container to keep automatic
exact upstream matching. An explicit mapping is operator input, even when
the container is absent. Topology keeps the original declared upstream.
Search aliases carry no identity or health claim. Keep all labels nonsecret.

Storage distinguishes unique targets from mount layers and separates fusectl
from FUSE data views. Maps start at a readable scale. Pan, select a node or
choose Fit for an overview. Resources without edges are listed separately.
Comparison charts summarize each series independently and leave gaps in
missing samples. The time span describes the sample window, including gaps.

During loss of fresh responses the lab shows the last successful contact
and retains historical values. Reconnect retries immediately. Automatic
retries continue every 15 seconds. This cannot restart an SSH tunnel or
expired lab. Restart the temporary session and open its new URL if needed.

For live acceptance, check a private alias, unknown backend, storage totals,
dense map and held filter across refresh. Leave the same lab running for at
least 15 minutes. Compare both series and inspect timestamps across inventory
updates. Use the isolated browser test for connection loss and recovery.

## 9L Ridge preview

The owner selected Ridge after 9K. Keep the comparison at 6a33578 and
the lab at 039e57d. Build as above. Overlook-Compare.html now opens the
Ridge synthetic demo. Overlook-Lab.html remains the regression lab.
Enable Ridge for a temporary session with `"assembly": true` in the
private launcher. Use the existing rc7 CLI. No persistent deployment.

- Home uses local browser time and four time-of-day palettes. Observation
  times are separate. A held or disconnected view needs attention even
  when the clock is moving. Root disk excludes remote filesystems.
- Services use configured links and permitted proxy candidates. Display
  labels shorten hostnames, with local pictograms and initials as fallback.
  Check the destination on hover. A shortcut does not confirm availability.
  Use route overrides for titles, aliases and known backend associations.
- Home projects are in progress. Optional private `project_priority` is an
  ordered list of up to 30 unique topic numbers such as `["42.12"]`. Then sort by
  optional explicit `last_activity` (YYYY-MM-DD), excerpt availability and
  index order. No Git timestamp inference. Only configured sections can
  be read. Other items show index metadata. Search accepts 4212 or 42.12.
  Keep the source checklist current when closing work. No dashboard writes.
- Transmission prioritizes reported errors, downloading, checking and
  uploading. Idle seeds contribute to counts. Rates describe the sample.
  Feed metadata is optional. Private feeds never expose source links.
- Infrastructure → Topology → All binds groups declarations by shared
  directory. Select Docker services for consumers, a folder or service
  for exact paths, Clear to return. Exact paths also opens the flat view.
  Grouping is visual only. It never asserts a parent directory was bound.
  The native units view remains separate. Check scope after refresh.

Run `node dashboard/assembly.cjs` after the browser suite with the same
environment. It uses synthetic samples and intercepted loopback responses.
Review real labels, transfers, timer evidence, selected projects and bind
expansion in one private session. Never upload live screenshots or state.

## Ridge 9M private review

The temporary assembly uses the same loopback and SSH boundary as 9L.
Settings controls Home sections, landscape, feed length and project pins.
Services → Shortcuts controls names, short text or emoji icons, order,
visibility and automatic inclusion. Hiding a link leaves discovery intact.
Use Save changes explicitly. Reload saved settings before reapplying a
conflicting edit. Open Home checks preferences every 30 seconds when visible.
The offline preview loses edits on reload.

One private JSON file at `~/.local/state/overlook/ridge.json` holds up to
24 KiB per server account. Use one lab instance. The directory must be
private and owned by that account. Stop the lab and move the file aside
to restore defaults. Treat the URL keys as private. History stays temporary.

Knowledge uses the Git index of eligible topics. The private launch option
`read_notes: true` permits on-demand reads of indexed normal notes up to
64 KiB at the sampled revision. Missing visibility defaults to normal.
This exposes more content than the configured section previews. Use only
on a trusted private session. Keep secrets outside those notes. Project
metadata may include last_activity (YYYY-MM-DD) and next_action (180
characters maximum). Missing fields are omitted.

The offline Tasks editor uses disposable data. Keep live tasks read-only
during this review. A separate experimental writer requires task_writer
set to true and task_path matching the exact indexed task_document in
owner-only ~/.config/overlook/review.json, a configured section and a
private ~/.config/overlook/task-token. The application limits edits to
the selected checklist. The underlying GitHub credential can have broader
authority. Do not enable before a separate permissions and recovery review.
On conflict, reload and inspect the latest revision before retrying.
No writer credentials belong in the launcher or browser.

Note reads and section previews share the same metadata boundary. A header
starts on the first line with three dashes, allowing surrounding whitespace
and an initial UTF-8 BOM. An unclosed header prevents reading the note.
Checklist numbering includes only nonempty top-level checkbox rows. Blank
rows are preserved in the file. The experimental writer refuses nested
checkboxes, ambiguous headings, fences through the section and edits outside
the preview bounds (under 8188 bytes per note and 3000 characters per section
including its heading). Use the source editor for those cases.

Preference reads expose only the validated revision and preferences. A missing
file starts with defaults. If the file is invalid, preserve it for inspection
and restore a known good private copy before retrying. Failed writes leave the
previous version in place and clean up temporary files on handled exceptions.

### Refinement preview (9M.11–21)

Use Services to customize each card inline. Save the catalogue to apply
changes. On Home choose Arrange shortcuts or hold a shortcut, then drag
a grip or use the arrow buttons. Saving assigns consecutive positions.
Visibility and priority affect presentation only. Priority documents use
the existing numbered knowledge index. Documents remains a temporary reader.
Topology keeps the last 40 navigation states in the tab including camera
and selection. Back and Forward revisit these against the current data.
Inventory search is scoped to the current visit.

Optional private server settings for the temporary assembly:

- transfer_client accepts a trusted HTTPS origin followed by
  /transmission/web/ with no credentials or query. Use a separate origin.
  Home links directly to the configured client, including during RPC failure.
  The heading offers that link and an optional isolated frame trial.
  Opening the client exposes its own real controls. Ridge does not supply
  authentication or proxy requests. Keep existing service protections.
  Without this setting the limited read-only transfer panel remains.
- tracker and tracker_day are independent private HTTPS RSS URLs for the
  latest hundred and daily feeds. Put URLs only in the private server
  configuration. Never include these values in a browser preference or
  report. The parser takes at most 100 items per private feed and exposes
  titles and simple categories only. Settings filters these in memory.
  Titles are deduplicated case-insensitively within each feed and the daily
  feed omits matches already in the enabled latest-hundred feed.
- The CLI may supply healthcheck evidence when no Docker status exists.
  Older collectors still work and leave the reason unspecified.
  The prototype reports root capacity only. Monitoring distinguishes recorded
  job results from scheduler state. It never fetches raw journal content.

The browser suite uses synthetic state and a simulated client. Validate
actual embedding, authentication, settings across restarts and feed
metadata separately before accepting the live environment.

### Service identity in Ridge

Home, Services and global search share one entry per browser URL. A manual
root link takes precedence over an automatic route. Distinct paths and
non-default ports remain separate. For repeated manual links the first
title wins and later names remain searchable. Conflicting backend names
suppress health attribution. An unmatched route can still be opened.
Search includes saved labels, categories and configured aliases. A shared
alias may return several links. Check the host and path before opening.

### Live refresh isolation

The unprivileged live server schedules at most one read for each of six
optional sources. A short-lived Python process runs each due read with its
existing alarm and a three-second outer grace period. Only its own settings
travel through stdin. The server publishes completed reads alongside the
latest host reports and keeps the previous timestamp on failure. Startup
can show partial results before all sources return. Shutdown may wait for
running reads. Native sampling and the offline capture remain unchanged.

### Editing shared preferences

Save applies to other devices in live mode. Settings, Services and shortcut
ordering show a change count. Expand it to compare the original and pending
values. Reverting all edits clears the bar. Internal navigation and Refresh
show this review until you save or discard and repeat the action. On conflict,
copy edits first, discard the draft, reload saved settings and reapply.
Use one private local directory for the state file and its stable ridge.lock
sibling. Keep the lock in place while any writer can use the directory. The
server retains at most 128 shortcut preferences and 24 KiB of state. New
unmodified Services cards do not take slots. Absent shortcuts are retained
until explicitly forgotten in Services. Ordering writes all positions.
Drag an icon or use the arrow controls or keyboard arrows, then Save.
Undo reverses a move. Discard abandons the current batch. Escape preserves
an edited task title until you explicitly discard or confirm. Browser Back
and Forward revisit views within this page session. History stores an
opaque session marker and position. Reload does not restore drafts.

### Review boundaries

Use flat scalar front matter and an unindented closing delimiter. Ambiguous
metadata can exclude the entire note. Approved excerpts and mutations use
one section boundary. Use a single exact level-two heading. Indented headings
and tab-separated headings also end a section. Unsupported HTML, Unicode separators, comment, fence or
underline syntax can suppress an excerpt or prevent a write. Recheck the
sample before editing after a conflict. An already submitted remote request
cannot be recalled.

Restore defaults in Services to release a preference slot on Save. Other
hidden services retain their settings. Named Nginx groups detected across
the scanned files are separate from Docker containers. A matching name alone
cannot identify a group member. Unread files and unexpanded includes limit
detection. No route association establishes reachability.

A missing or delayed host sample leaves independent inventory and sources
available. History resumes when timestamps advance past the last recorded
second. A clock rollback may therefore leave a gap.

## Standalone review notes

Use Refresh after a task-list conflict to load the latest shared lists before retrying. Health coverage needs usable inventory and check evidence. A missing result does not establish failure. Network nodes show membership, not routing. Application paths do not measure free space on a remote server.
