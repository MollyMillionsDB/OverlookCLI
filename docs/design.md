# Discovery contract

Call `from overlook import discover` and use
`discover(["docker", "mounts"], containers=["example-app"], targets=["/mnt/example"])`.
The return value is the same dictionary as JSON output. Invalid requests
raise before collection. Use profile="name" or a list of profile names,
directory for a trusted local profile directory and units for unit names.

The registry in api.py supplies both help and request planning. A request
deduplicates selectors, visits each collector once and shares Docker inventory
including failures. Each collector returns rows and diagnostics. The framework
adds source, elapsed milliseconds and status. Missing optional fields are
omitted. Preserve observed false, zero, empty inventory and explicit absence.
Collection time is UTC. Observations across collectors are not atomic.

## Evidence boundaries

Read device, mount root, type, flags and namespace together. Host candidates
share a device and filesystem type, with component-wise root ancestry. NFS
also requires matching server text and an ancestor export path (no DNS or
filesystem resolution). A sibling export sharing a device is not a candidate.
Host matching is restricted to the requested targets, or all host mounts
when no target filter is supplied. Container rows report `host_match` as
`matched` (one candidate), `ambiguous` (multiple mount entries, even if at
the same target), `unknown` (source evidence unavailable), or `unmatched`
(no candidate in scope). None proves binding validity or health. Root and
access mode still need comparison against expected values. Autofs and stacked
entries are retained. Stable report comparison should use namespace, target,
type, source and root; device numbers and PIDs are only observation-time
evidence. Preserve duplicates instead of collapsing stacked entries.
Container destinations come from Docker mounts. Also report nested FUSE
and NFS mounts under those destinations, including unmatched devices.
An absent undeclared child cannot be inferred without an expected topology. PID, ID and start time are
rechecked after reading the namespace. Discard changed observations and retry
after stabilization. A mounted filesystem does not prove working I/O. No
filesystem health decision, read probe or restart policy is executed.

The subprocess environment uses local system paths and the default local
Docker socket. Rootless and remote contexts are unsupported. No environment
values, health logs, credentials files, arbitrary labels, unit command lines,
mount option strings or raw stderr belong in reports. Selectors, names,
paths, selected labels and mount identities are visible. Never encode secrets
in these fields. The renderer is not a sanitizer for arbitrary input.

Docker `binds` contains only declared host bind source, destination,
read-only mode and recognized propagation, including stopped containers. It excludes other mount types
and raw Docker configuration. These declarations are independent of observed
live namespace mounts; they do not establish that a mount is present or used.

## Limits and failure handling

Sequential collection has a 15 second cooperative budget. Direct subprocesses
get at most 3 seconds each, 256 KiB combined stdout/stderr. Kernel metadata
reads have a 256 KiB cap. Budget exhaustion or truncated observations are
reported explicitly. No hard deadline for a blocked kernel read, process
startup or waiting for stdin EOF. Use trusted regular local profiles only.
Bounded inputs include 16 profiles of 64 KiB, 64 selectors per kind, 64
containers and 16 KiB for stdin names. CLI output limit is 1 MiB. Narrow
selectors first. Inspect denied or unavailable results before repeating.
No state is persisted by discovery.

## Persisted monitor state

The monitors collector projects the existing filesystem checker status format
from its fixed local state location. It only opens a regular root-owned file
in a root-owned, non-group/world-writable directory, with a bounded read and
no symlink following at the directory or file. No runtime configuration,
issue messages, check keys, restart history, boot identifiers or notification
credentials are returned. Counts represent observed current-cycle issues,
unknown checks, stable (debounced) issues and announced issues. Missing
required fields are errors; an omitted announced map is valid on a healthy
initial state. For per-check diagnosis consult the existing checker locally.

`last_health` is the latest persisted check's assessment: unhealthy if it
recorded issues, unknown if it has unknown checks and no issues, else healthy.
`freshness` is independent: fresh within 180 seconds and on the current boot,
stale past that limit, previous_boot after a reboot, future for a timestamp
ahead of the local clock, unknown if current boot identity is unavailable.
The 180-second review hint assumes a nominal one-minute timer, is reported
with the result, and does not change policy or schedule. `delivery_status`
is the existing checker's delivery state; accepted means transport acceptance,
not confirmation of receipt. Never interpret a stale healthy result or an
active/waiting timer as current health. Docker `health=starting` remains a
distinct observation, not an unhealthy result. Missing or denied state is
not a healthy observation. The collector does not execute the checker, modify
its state, inspect payloads, signal services or send alerts.

Operational decisions belong to separate consumers. First integrate fresh
results from existing checks, preserve scheduler and delivery ownership and
only consider replacing duplicate logic after separate regression and
rollback verification. Installation is separate from discovery. No monitoring migration or web service.


## Relationship evidence

`-r --path /mnt/example` searches lexical component matches, with the path
separate from inventory scope. Repeat --path for multiple queries. Relative,
noncanonical and traversal paths are rejected; symlinks are not resolved.
No selector means all listed Docker containers and loaded systemd services and
timers; selectors narrow these inventories. Coverage rows list each source's
collection completeness, counts, stopped namespaces skipped, and known gaps.
Never equate a selected subset or a successful empty result with no dependents.

- `declared_bind`: Docker host source/destination/mode, including stopped
  containers; overlapping ancestor binds do not prove payload use.
- `observed_mount`: uniquely matched live NFS/FUSE namespace identity.
  Resolve the relative mount root below the host target. An NFS export suffix
  can also identify the subtree. Conflicting suffixes yield no observed edge.
  The mount inventory itself continues to list candidate mount points.
- `inferred_via_shared_view`: an input bind overlapping the query plus a
  uniquely matched FUSE view on a writable shared/rshared output bind,
  and another container declaring a bind to that view or descendant. This is
  a potential chain, not proof of producer ownership, use, or live consumer state.
- `required_mount`, `bound_mount`, `wanted_mount`, `ordering_mount`: separate
  systemd dependency properties referencing query/descendant mount units.
  Decode canonical escaped systemd names independently of current attachment.
  Ordering alone does not establish a requirement. `required_path` and
  `wanted_path` are unambiguous lexical RequiresMountsFor/WantsMountsFor paths.
- `configuration_reference`: overlapping Compose directory/config-file label,
  not configuration content or actual access.

Rows use query, relationship, subject, path, destination and any via/view
as semantic identifiers; process/device identifiers are not durable keys.
No application settings, scripts, unloaded unit enumeration or filesystem
content inspected. Ambiguous FUSE matches do not create inferred edges.
For systemd path properties, exact and descendant paths count as dependency
evidence. Strict ancestors are returned as `ancestor_reference` with the
original property and path in JSON and the Python API. Human, compact and
Markdown summaries omit these rows. Dependency rows take priority within
the 512-row edge budget. Docker parent binds remain relevant because they
can expose a subtree. No additional paths are accessed.

Broad systemd detail reads continue through the listed inventory in groups
of 16. Oversized responses split down to individual units as needed. The
session deadline still applies. Unread batches, missing units and oversized
singletons produce diagnostics and incomplete coverage.

Docker inventory is capped at 64; relation output has a 512-edge limit and
the shared time/output limits. Truncation or access errors are explicit.
Repeated collectors reuse the inventory, host mount table, namespace samples
and selected unit details within one request.


## Operational checks

`-k` reuses Docker inventory and detailed systemd results, including broad
loaded services/timers. Docker's running-without-health, starting, unhealthy,
and stopped states are distinct; a stopped container may be intentional.
Native active, waiting, inactive and failed states do not imply policy
violation or application readiness. Successful oneshot inactivity is normal;
last result and timer timestamps are observed independently, not freshness
guarantees. Add -w to read the existing monitor's own boot-aware status.
CPU, memory and I/O pressure are bounded /proc/pressure observations with
10/60/300s percentages and cumulative stalled microseconds; no threshold,
alert or action is implied. Missing pressure support is a diagnostic.

## Inventory assurance

Discovery must work without private profiles or known applications. Compare
resource identities, never counts alone. Preserve unrelated and stopped
containers and label partial sources. Installed unit files are a separate
population from loaded units. Never conflate shared networks with traffic,
port publication with a reachable web UI, or process state with readiness.

Use --connections alone for container network membership, Compose ownership,
declared binds, port mappings and native service/timer references. Each
native row identifies the declaring unit and the referenced resource. A
Triggers edge points from timer to service. After is ordering only.
--interfaces and --listeners observe local namespaces via ip and ss without
probing or attributing sockets to applications. --devices uses lsblk without
serials, labels or UUIDs. --usage requests a bounded Docker stats sample
independently of discovery. Its values are Docker display strings.

--audit is an opt-in whole-host comparison. It rejects selectors and compares
separate native enumerations with the discovery paths for full container IDs,
loaded unit IDs, distinct mount targets and block kernel names. It includes
unit file context. Native listings share kernel and daemon sources, so this
tests enumeration and projection, not independent truth about application
behaviour. Unit changes, aliases, hotplug and races can cause differences.
Difference counts are exact within each observation, examples capped at 32.
A completed comparison with differences can return exit zero. Check assessment.
Unavailable, timed out and truncated sources must never count as a match.
Limits in the core contract still apply. The 64-container inspection ceiling
is explicit. Uninspected resources beyond that bound require scoped follow-up.

### Storage evidence (rc7)

Docker inspection additionally projects attached volume names, destinations
and read-only flags. Connections exposes these as kind volume, distinct from
host binds. Names are daemon-local, including generated anonymous names.
No driver options, volume contents or backing directories are requested.
Detached volumes are outside this population. The live lab keeps unfiltered
host mountinfo separate from profiled namespaces. Device numbers identify
potential shared backing within a sample only. Layers and bind views must
not be added together as capacity. The original capture samples root usage only.
Standalone Ridge can also sample attached NFS as described below.

## Ridge 9M state boundaries

Discovery stays read-only. Keep dashboard choices in one bounded,
revision-checked file replaced atomically by the loopback server. A
shortcut preference belongs to a URL, independent of container identity.
Treat explicit project activity as distinct from Git maintenance edits.
Resolve note names against the sampled catalog on the server. Keep paths
and credentials out of browser requests. The optional writer uses a
separate credential and a file revision check. Test it with disposable
data before considering any production permission. Dashboard preferences
do not configure native monitors or notification delivery.

## Ridge refinement

Docker inspect projects an optional healthcheck classification (absent,
disabled or configured) when no health status exists. The template checks
only for the disable sentinel and never emits command strings. Missing
classification remains unknown. Discovery stays metadata-only. The standalone server uses a separate
unprivileged worker for bounded measurements.

An operator-selected transfer client gets a single HTTPS frame origin
in the temporary page policy. Explicit navigation loads that application
with its own permissions. The CLI has no network or control role.
No browser-provided feed addresses, private links or credentials flow
through the preference endpoint. Navigation history is memory-only.

## Discovery failure boundaries

A malformed Docker state or restart count rejects that inspection only.
Count successful inspections by container ID. Keep the first observation
and report a change if another selector returns different data for that ID.
An unavailable inventory does not suppress host history or prevent optional
reads after the first inventory attempt. Coverage reports usage-only evidence
separately. Optional reads still run serially and can delay publication.

## Custom feed boundary

Only the standalone loopback review accepts private subscriptions through a dedicated same-origin POST route. Store revision-checked configuration separately from preferences. Home stores opaque IDs and presentation options. An isolated worker receives one connection via stdin. Check all IPv4 answers and connect to a checked numeric address with hostname TLS verification. Never follow redirects. Test jobs expose only a single-use ticket, outcome and count. Normal reads project status, titles and safe presentation fields. Keep articles and validators in process memory. Discard in-flight results after replacement. See dashboard/README.md for supported inputs and limits. Discovery CLI code never executes this path.

## NFS expectations and capacity (D7)

The optional shares collector compares local fstab NFS entries, loaded
mounts and enabled systemd units with host mountinfo. It projects policy,
target and state, never raw unit configuration or mount options. Exact server
and export identities are compared lexically. Host aliases can require manual
reconciliation. Manual and nofail entries do not alone prove failure.
A missing mandatory mount, a failed unit, a different occupant or an unarmed
configured automount needs attention. Incomplete reads carry diagnostics.
Do not infer reachability from attachment or report an idle automount as down.

Ridge runs this check on a background thread. Only already attached,
unambiguous NFS targets qualify for a capacity subprocess. Match kernel
mount ID, device, export and root around descriptor-based fstatvfs. Do
not fall through to local capacity. The worker opens no payload files.
The four-second timeout bounds the parent's wait, not recovery of a kernel
task. Four inherited nonblocking file locks per state directory limit stuck
children across restarts. A slot collision defers that read. At most 16
distinct identities are attempted per cycle. Alias rows reuse a reading
for the same device, source and root. Different exports are never summed.
Discard old measurements on identity loss. No host configuration changes,
notification delivery or new dependencies on installed software.

## Operational assessment in Ridge

Home, Overview and Monitoring share one interpretation of service evidence.
Count runtime identities by kind and name. Exclude timers and duplicate
routes. A host service and container may implement the same application.
This is a runtime inventory, not an application count. Keep inactive jobs
and intentionally stopped processes in other states unless independent
failure evidence exists. Running counts require current running evidence
without a contrary result. Surface failed, dead, restarting, unhealthy
and conflicting observations. Keep mount incidents, monitor freshness
and recorded job outcomes visible independently of this count.

Coverage retains provider details. A missing application check alone is
not an incident. A listening socket, lifetime restart count or running
process cannot establish application responsiveness. No new endpoint
probes. Never count an expired result as current. A partial composite
sample may contribute one provider's records only if its completeness
flag and count agree with the available rows. Suppress overall totals
when evidence cannot support them.

Enumerate loaded mount units with full names. Read installed unit file
states without a server-side state filter, then select enabled and
runtime-enabled files locally. A generated-only host is valid. Pair
automounts with static companion mounts. Preserve diagnostics if the
unit list fails. A failed unit cannot become ready solely through loss
of unit metadata.
