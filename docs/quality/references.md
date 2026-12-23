# Q2 and Q3 • Reference designs and architecture decisions

Assessment of Ridge 9M.21. These recommendations inform scope review. The
linked products illustrate specific behaviours. No dependency change is approved.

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
