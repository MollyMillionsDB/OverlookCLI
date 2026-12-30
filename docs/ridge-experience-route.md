# Ridge experience route — saved planning checkpoint

2026-12-30: The [product specification](ridge-product-specification.md) is authoritative. Step 3 defines workstreams against it; earlier candidates are not additional requirements.

2026-12-27 · [Planning is active](ridge-planning.md). The functional
baseline and D7 are complete. The new agreement supersedes the earlier
sequencing and tracker instructions below. Implementation remains parked.

2026-12-25 · Candidate direction agreed for preservation; **parked, not active implementation scope**.
Baseline: assembly/ridge-autonomous at da578e234e4d9a07d5b214d358307b9cc7c53982.
Resume only after the remaining functional work has been reconciled and the owner asks to load this route. Review it against the then-current build and roadmap before adding or splitting workstreams.

## Product and delivery target

Ridge is a lightweight, standalone, daily operational dashboard, intended to run as a self-hosted web service on a user's server and open as a homepage on multiple devices. The generated comparison HTML is an isolated review artifact, not the intended production distribution or persistence layer. The initial personal installation can be on Overlook behind its existing reverse proxy; no hostname, private configuration, credential, service change or deployment is committed here. Keep OverlookCLI an independent read-only discovery tool. Keep the application server-side state small, bounded, revision-aware and recoverable. Tasks and preferences operate without a KB or external integration. All KB work stays deferred.

## Architecture assessment before experience implementation

Do not confuse prototype limits with product limits. Review the current frontend, backend, state contract, component boundaries and test harness. Compare mature reusable grid/reorder/layout, accessible menu and form, icon and graph/chart solutions against required interactions and current research. Retain the Python backend and vanilla frontend if they can support the target reliably; adopt a narrowly justified library or framework if it substantially reduces risk and duplicate effort. No automatic rewrite or broad dependency expansion. Check bundle/runtime cost on modest hardware, licensing, maintenance, keyboard and touch, responsiveness, predictable persistence and migration/rollback. Validate any candidate in an isolated branch with an actual browser before committing to it.

## Candidate future workstreams

### Product Experience (general UX and visual coherence)

- Ridge identity: retain the distinctive landscape, prominently legible clock and compact performance panel. Consistent typography, restrained radius, spacing, surfaces and colors; simpler, denser presentation with clear boundaries.
- Layout and responsive system: coherent desktop three-column Home where viable, balanced gutters, sensible minimum widths, mobile reading order and accessible reflow. Shared spacing, alignment and hierarchy across pages.
- Interaction language: conventional navigation, controls, edit affordances, contextual actions, keyboard/touch alternatives, consistent feedback, loading, stale, empty and error states. Preserve existing draft protections, scoped save/discard and conflict recovery.
- Personalization: discoverable, limited settings; keep the identity recognizable and avoid uncontrolled theme/configuration complexity.
- Establish criteria and representative rendered examples rather than a prescriptive pixel specification divorced from the components.

### Component Experience (specific user-facing responsibilities)

Use epics defined by a meaningful user task/surface, not individual buttons. A Home widget workspace is one component responsibility even though its implementation includes multiple controls. Proposed grouping:

- Home: signature banner, quick-launch shortcuts, widget workspace/editing, task-list widgets, shared feed cards, attention and transfer summaries.
- Infrastructure: overview/health/monitoring and coverage; storage/capacity; topology navigation; history/metrics; inventory and network tables.
- Services catalogue and per-card configuration; standalone task management; settings and connections; global search/navigation.
- Apply product-level conventions to each area, investigate its particular usability requirements and compare established reference products without cloning their interfaces. Refine the conventions based on actual rendered components. Group related surfaces where this makes review manageable.

## Home first trial

Current Arrange Shortcuts and Edit Home interactions are functional foundations, not acceptable final UX. Explore a single explicit in-place edit mode on Home, preserving the actual shortcut icons and widget content. Provide discoverable entry/exit, drag handles or equivalent, visible drop targets, responsive live reflow, contextual adding/removing/configuring, Save/Done and Cancel/undo/reset where appropriate. Consider resizing only where it serves the user and respects breakpoints. Keyboard/touch access is required, not just pointer drag. Avoid extra separate arrangement screens and avoid imitating a desktop window manager. The hero remains visually and structurally distinct from movable widgets; possible banner personalization remains bounded and optional. Trial with different widths, long names, sparse/dense content, multiple task widgets and unfamiliar feeds, preserving source and saved draft identity.

## Sequencing and release guardrails

1. Finish the agreed functional baseline, including generic RSS setup and unfamiliar-feed rendering, and verify pending data/state/discovery requirements. Do not spend polish effort on interaction surfaces likely to change.
2. On completion, load this saved route, assess frontend architecture and approve the next bounded scope. Reconcile the existing Gantt: add Product Experience and Component Experience only if this route is still chosen. Reallocate existing presentation tasks rather than duplicating them.
3. Establish shared visual/interaction conventions and test a vertical Home slice. Iterate with component epics, rendered browser checks by the implementer before handoff, user milestone checks, and independently reviewed acceptance where appropriate.
4. Run integrated workflow, operational, privacy, regression and live acceptance on the final candidate. Release and deployment are separate owner decisions. Do not consider the offline comparison accepted as production.

Existing [quality standard](quality/standard.md), [profile](quality/profile.md), [research](quality/references.md), [register](quality/register.md), and [roadmap](roadmap.md) remain applicable. Keep user-directed D7 remote capacity decision separate; no KB, extra providers, Kanban or further embedding expansion before 1.0. No new agents without explicit approval and allowance discussion. No implementation, production permission, or sign-off is granted by this document.
