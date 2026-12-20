# Dashboard component review

The development lab is a standalone offline HTML file. Download the Overlook-Lab
artifact from the isolated tests run, unzip it and open Overlook-Lab.html in a
modern browser. No server, npm runtime, login or CLI installation required.
Start with Topology, select the shared view, switch evidence and try upstream
and downstream. Pair Overview with Monitoring, then simulate stale or partial
data. Add and complete a task alongside Documents. Reset discards sandbox edits.

## 9A–9B · Boundary and lab

The CLI stays independent. This directory is excluded from installation.
The browser consumes allowlisted observations and prepared source data only.
It has no service credentials, command execution, scheduler, Docker socket,
operational controls or notification delivery. Bootstrap 5.3.3 and Cytoscape.js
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
CPU deltas and root capacity. Never probe remote storage for space.
First samples and detected resets have no CPU rate. Pressure is Linux PSI
some over 60 seconds. Graphs leave missing values and long gaps open.
Samples are static. The lab flags future or older than three minutes on
import. Monitor freshness remains the checker's observation at capture.
This is development history, not step 10 snapshot retention or drift.

## 9E · Relationships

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

## Review gate

9H evaluates usefulness and missing evidence with the owner. Defer Home,
Work and Infrastructure composition to 9I. Deployment behind Nginx needs a
separate access review, live evidence and rollback plan. Native checks and
delivery retain ownership. No new environments are enrolled.
