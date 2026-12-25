# Q2 and Q3 • Reference designs and architecture decisions

## Ridge 1.0 decisions

Use the [release sequence](../roadmap.md#ridge-10-plan) for scope and the
[checks](journeys.md#ridge-10-checks) for verification. The comparisons below
refer to the prototype at 72118c8 and the [finding register](register.md).
The five research notes record documentation reviews. Their open questions
are historical leads, not instructions to expand the release. Where advice
differs, follow the release plan and this table. No new dependency is required.

| Task | Existing behaviour or risk | Convention to carry forward |
| --- | --- | --- |
| P3, P4 | The assembly exposes Knowledge and Work. The task writer in ridge.py targets document rows. | [Home Assistant local lists](../research/ridge-1.0/02-tasks-and-service-model.md) and [first use](../research/ridge-1.0/03-dashboard-conventions.md) support a useful first run. Start with one local list. Store tasks separately from preferences. Keep legacy private data inactive and intact. |
| R10 | The navigation guard interrupts the destination. QA-29 records the second click and scroll jump. | [Editing and search](../research/ridge-1.0/05-storage-editing-search.md) extends the R9 feedback pattern. Show local actions in the active dirty section. Keep a title marker when folded. Review outstanding changes together on leaving a dirty scope. |
| R11, R13 | The assembly assigns content to fixed columns. Shortcut arrangement depends on a hold gesture. | [Home Assistant sections](../research/ridge-1.0/01-feeds-and-home.md) and [Glance and Homepage](../research/ridge-1.0/03-dashboard-conventions.md) inform explicit Edit Home below the fixed wide landscape, clock and compact meters. Keep visual and reading order predictable. Trial denser spacing, smaller corners, sans-serif and larger clock. Drop decorative header stripes and arrows while preserving obvious links. |
| D5, R12 | URL matching, saved icon lookup and first-result Enter can conceal ambiguity. QA-30 records competing editors. | [Homarr](../research/ridge-1.0/02-tasks-and-service-model.md) separates services, launch targets, connections and widgets. Give each its own identity. Use one catalogue with a single expanded editor. [Search](../research/ridge-1.0/05-storage-editing-search.md) uses the same aliases and distinguishes inspect from launch. |
| R14, R15 | The prototype checklist couples a display row to one external source. | [Task cards](../research/ridge-1.0/02-tasks-and-service-model.md) and [task views](../research/ridge-1.0/03-dashboard-conventions.md) suggest an inline add action, active items first and discoverable completed and archived groups. Bind each widget to one stable list ID. Allow repeated instances. Keep boards and KB workflows deferred. |
| D6, R16 | A container check count cannot answer whether a service works. | [Netdata and Grafana](../research/ridge-1.0/04-monitoring-and-history.md) and [runtime evidence](../research/ridge-1.0/05-storage-editing-search.md) suggest service symptoms first, evidence and coverage next. Keep existing native authority. A second display of Docker state adds no independent check. |
| R17, R18 | QA-34 found unexplained graph and storage labels. The lab hardcodes CPU plus Memory. | [Investigation and comparison](../research/ridge-1.0/04-monitoring-and-history.md) supports a focused graph with an equivalent list and additive metrics. Use plain storage group names with technical details beneath. D7 uses isolated NFS measurements. Live verification remains open. |
| R2, F1 | live.py schedules named sources. ridge.py accepts three feed keys. providers.py expects an RSS channel and recognizes specific discussion links. | Separate [subscriptions](../research/ridge-1.0/01-feeds-and-home.md) from [widget presentation](../research/ridge-1.0/05-storage-editing-search.md). Reuse one compact renderer. Trial five visible entries, newest first, with bounded expansion. Trial inherited 30-minute refresh and a 15-minute minimum subject to publisher limits and backoff. These timings are local hypotheses. |
| R5 | The transfer card already offers a direct client link before checking RPC and ranks four rows. | Retain that separation per the [service model](../research/ridge-1.0/02-tasks-and-service-model.md). Leave management in the client. Embedding stays deferred. |

## Prototype context

The following 9M.21 observations explain earlier decisions. Checklist projection
applies only to deferred KB work. R10 supersedes the R9 single-bar rule.
R13 covers the bounded Home editor. R2 covers private connection setup within
the approved server boundary.

## Interaction decisions

| Journey | Established precedent | Ridge decision and check |
| --- | --- | --- |
| S1–S2 | [Firefox shortcuts](https://support.mozilla.org/en-US/kb/customize-items-on-firefox-new-tab-page) keeps rearrangement on the tiles. [Grafana](https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/create-dashboard/) lets editors move panels in context. | Keep Ridge icons and wrapping layout while editing. Put the action on the group and contextual actions on each tile. Show insertion and reflow before committing. A general dashboard builder adds no value to this repair. |
| S2 | [W3C dragging movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements) and [Atlassian alternatives](https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines) | Offer move commands on the selected item that also work by single taps. Keep keyboard focus, announce position, allow cancellation. A keyboard-only fallback misses touch users. |
| F1 | [Home Assistant integrations](https://www.home-assistant.io/common-tasks/general/integrations/) and [FreshRSS subscription management](https://freshrss.github.io/FreshRSS/en/users/04_Subscriptions.html) expose connection setup separately from reading. | List source state, setup location, last result and recovery before presentation preferences. Do not copy credential entry into shared preferences. New server-side connections require a separate trust decision. |
| H1–H3 | [Red Hat web console storage](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/10/html/managing_file_systems/managing-partitions-using-the-web-console) and [system administration guide](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/7/pdf/system_administrators_guide/Red_Hat_Enterprise_Linux-7-System_Administrators_Guide-en-US.pdf) use distinct resource and service views. | Group by object type, show failing jobs first, put raw results one step deeper. Keep timer and service rows linked. Retain read-only operation and explicit capacity boundaries. |
| H2, H4 | [Chart.js gap handling](https://www.chartjs.org/docs/latest/api/interfaces/LineControllerChartOptions.html) and [Cytoscape compound nodes](https://js.cytoscape.org/index.html#compound-nodes) | Use explicit missing samples or a justified time gap. Compare native grouping with the current bounded drill-down on a dense fixture. Keep exact path evidence and accessible lists independent of canvas layout. |

## Build, reuse or defer

- **Keep the CLI boundary.** The registry, shared executor, bounded field
  projection and independent inventory pass serve different purposes. Preserve
  independent observations while sharing canonical identity and coverage
  definitions. The audit compares sets of targets, so a match says nothing
  about multiplicity, backing roots or current application health.
- **Share interpretation.** In dashboard/knowledge.py, live.py, sources.js and
  ridge.py, three transformations assign checklist positions. Use one bounded
  server projection and revision-bound identifiers. Reuse its header grammar
  for note reads. A full Markdown editor would widen scope and permissions.
- **Separate application state from lab controls.** dashboard/assembly.js
  reads English labels and forwards clicks to a hidden button. components.js
  addresses controls by label. lab.js replaces panels on refresh. Share an
  explicit state model for source age, selection, drafts and refresh actions.
  Verify with changed labels, duplicate names, keyboard focus and reconnect.
- **Keep bounded JSON and SQLite.** Reconcile client and server limits before
  serialization. Persist sparse overrides and explicit order. A partial capture
  must not erase absent entries. Test conflicting clients, write interruption
  and cleanup before considering any storage migration.
- **Isolate provider failures.** dashboard/live.py gates export on first inventory
  and reads providers serially. First permit partial snapshots with explicit
  coverage. Measure delay using a fake clock before adding concurrency. Preserve
  per-source limits and the foreground producer's finite lifetime.
- **Use existing rendering tools first.** Bootstrap, Chart.js and Cytoscape
  already ship in the isolated build. Keep browser-native form controls.
  Evaluate a sortable library only if a small prototype cannot satisfy S2
  across touch, keyboard and pointer. Compare offline packaging, licensing,
  bundle cost, dependency updates and maintenance before adoption. Keep
  transfer management in the existing client and knowledge publishing external.
  No framework migration, global drag grid or competing service UI is justified
  by this evidence.

### Pending edits, R9

- [Shopify save bar](https://shopify.dev/docs/api/app-home/latest/apis/user-interface-and-interactions/save-bar-api)
  informs the contextual save/discard actions. Keep a single visible bar.
- [VS Code settings](https://code.visualstudio.com/docs/configure/settings)
  informs marking modified controls. Ridge compares to the last saved value,
  including folded editors, and exposes the differences before navigation.
