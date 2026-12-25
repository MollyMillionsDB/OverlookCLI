# OverlookCLI

Read-only local Linux discovery for operators and agents. Python 3.10+,
standard library at runtime. See [installation and rollback](docs/install.md),
[verification evidence](docs/verification.md) and [development roadmap](docs/roadmap.md). After installation use
`overlook` in place of `python3 -m overlook` below. For source use run
from a trusted checkout as an ordinary user.

```sh
python3 -m overlook --list
python3 -m overlook --describe mounts
python3 -m overlook -Hca
python3 -m overlook -dms --container example-app --unit example.service --path /mnt/example -a
python3 -m overlook -Hj | python3 -m overlook render -M
printf '%s\n' example-app | python3 -m overlook -dj --containers-from -
```

With no flags the CLI reads host information. Use -H for host, -c for tools,
-d for Docker, --compose for project labels, -m for mounts and -s for systemd.
Use -w/--monitors for the supported filesystem checker's existing local status.
It never invokes the checker or sends notifications. A successful read can
show an unhealthy or stale last check. On a host with this checker installed,
the status is normally accessible only to root. See the [monitor contract](docs/design.md#persisted-monitor-state).
Use -r/--relationships with at least one canonical absolute `--path` to
find path-related evidence. Without container or unit selectors it searches
all listed Docker containers (including stopped) and loaded services/timers;
with selectors it explicitly narrows the search. It reports declarations,
observed mounts, possible indirect consumers and coverage separately.
It does not scan file contents or inspect scripts/app settings.
Broad systemd reads continue in batches until the inventory is covered or
the execution budget runs out. Use -j to include ancestor-only systemd
references omitted from the dependency summary.
Use -k/--checks for Docker and loaded-systemd lifecycle, last results and
Linux CPU/memory/I/O pressure evidence. This does not impose expectations
on deliberately stopped services or classify an active service as healthy.
Use -w alongside it for the persisted filesystem check.
Use -a for compact rows with shared column headers, -j for schema 1 JSON,
-M for fenced Markdown or omit the format for a human summary. The summary omits verbose fields such as IDs, ports
and unit dependencies. Use JSON for the complete structured report. Render accepts
a trusted JSON report from stdin without rediscovery.

## Profiles

See [deployment.json](profiles/examples/deployment.json). Choose names from
your own environment. The synthetic example will report missing resources
on most machines.

```sh
python3 -m overlook --profile-dir profiles/examples --profiles
python3 -m overlook --profile-dir profiles/examples -p deployment -a
```

Default directory is /etc/overlook/profiles.d. Keep private profiles outside
the checkout. Repeat -p to combine profiles. Selectors form one union per
kind across the whole request. Any explicit container scope narrows all
container-aware collectors. --path is an exact host mount target. Use
--container with -m for actual container mount views. Bare -m only reads
host mountinfo. Use `python3 -m overlook --shares -j` to reconcile NFS
expectations from fstab and systemd with the current kernel mount table.
An optional --path limits reported targets. This check never accesses mount
paths and requires no Docker inventory. The standalone Ridge server separately
samples capacity for attached NFS shares. Bare -s summarizes loaded services and timers. Use --unit
for detailed properties. No profile commands, includes or substitutions.

## Reading a result

Exit 0 complete, 1 partial, 2 invalid request, 3 no usable collection or
output too large, 4 internal failure, 130 interrupted. A successful observation
can describe an unhealthy application. Inspect diagnostics before acting.
Narrow the request on truncation. For denied results verify existing local
permissions. The CLI never elevates itself.

Reports retain real infrastructure identifiers. Review before sharing. No
automatic uploads, writes to documentation, remediation or notifications.
See [design and limits](docs/design.md) and [contributor guide](AGENTS.md).

Run the isolated tests from the checkout with `python3 -m unittest discover -v`.

### Unfamiliar host

Run `overlook -Hdk --connections` for lifecycle and structural links,
`overlook --devices --interfaces --listeners` for local storage and networking,
`overlook --usage` for running container statistics and `overlook --audit`
for independent native set comparisons. Root is not required by the CLI.
Some sources require additional access. Inspect coverage before drawing conclusions.
Keep outputs private. See [discovery boundaries](docs/design.md#inventory-assurance).
