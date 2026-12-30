# Ridge 1.0 — Product Specification

Version 1.0 of the specification · agreed 2026-12-30.
Authoritative product target, not a claim of implementation or release acceptance.
Changes to requirements or exclusions require explicit owner agreement. The
[planning agreement](ridge-planning.md) governs delivery; the
[quality profile](quality/profile.md) and existing acceptance evidence remain binding.

## Vision and audience

- **P01 — Purpose.** Ridge is a lightweight self-hosted personal front page
  for a digital ecosystem. It brings relevant information, ongoing activity,
  infrastructure awareness and service access into everyday use, reducing
  the need to actively seek information.
- **P02 — Audience.** General self-hosting users, with the approachable
  interaction philosophy of an iPad. Technical experience must not be a
  prerequisite for ordinary use. Develop against the owner's real installation
  without hardcoding its services, feeds, names or topology. Broad commercial
  compatibility and onboarding are not release goals.
- **P03 — Modes.** Support passive awareness during unrelated daily activity,
  intentional access to information and services, and progressive investigation
  of operational issues. Preserve context when moving to deeper evidence or
  specialized tools. Ridge is a start screen, not another administration suite.

## Product structure

- **P04 — Home.** Primary destination, useful even when nothing is wrong.
  Combine selected feeds, activity, shortcuts, tasks and infrastructure
  information. Preserve the distinctive landscape, clock and compact resource
  panel with bounded personalization. Support both dense technical and quiet
  minimalist layouts using the same product.
- **P05 — Services.** Second in everyday priority: convenient discovery,
  configuration and access to the wider ecosystem; native interfaces remain
  authoritative for specialized operations.
- **P06 — Infra.** Third in everyday priority, critical when investigating.
  Progress from concise operational summaries to health, coverage, storage,
  topology, history, inventory and network evidence. Explain scope and
  uncertainty in ordinary language. Preserve existing discovery contracts.
- **P07 — Work.** Fourth in everyday priority: lightweight standalone task
  lists and their complete existing lifecycle, not a productivity suite.
- **P08 — Settings.** Supporting surface for central configuration of widgets,
  connections, services, profiles and preferences. Not a separate competing
  configuration system.

## Experience and personalization

- **E01 — Design.** Professional in execution, personal in experience.
  Simple by default, capable by choice. Consistent typography, restrained
  surfaces, clear hierarchy, compact readable layouts and human-friendly
  language. Borrow iPadOS interaction principles, not necessarily its styling.
- **E02 — Widgets.** Ready-made purpose-oriented widgets. Users choose,
  add, remove, rearrange, configure content and adjust size within sensible
  limits; allow multiple instances where meaningful. Offer useful defaults
  and only justified presentation options. Developers assemble widgets;
  users assemble their homepage. No arbitrary data-field mapping or queries.
- **E03 — Editing.** Direct manipulation in the actual layout, discoverable
  edit entry/exit, visible placement feedback and responsive reflow.
  Contextual actions, preview, undo, cancel and recovery. Preserve draft
  protections, stable widget/source identities and saved configuration.
  Keyboard and touch alternatives are required.
- **E04 — Gallery.** Recognizable widget catalogue with previews and clear
  purpose. Selecting a widget leads to its relevant configuration, with
  required fields distinguished from optional settings and sensible defaults.
  No installation-specific example sources as built-in choices.
- **E05 — Configuration.** Configure in context or centrally in Settings.
  Reuse the same editor and authoritative state; changes through either
  entry point agree. Avoid duplicate credentials and competing drafts.
- **E06 — Devices.** Desktop and tablet first-class, responsive usable
  mobile web. Shared profile configuration adapts to viewport; no separate
  device-specific layout system or native apps required.
- **E07 — First run.** Useful clean default with available native evidence,
  no fictitious data, compulsory wizard or mandatory external connection.
  Missing prerequisites offer contextual guidance.
- **E08 — Awareness.** A discreet persistent indication of known important
  operational problems remains discoverable even if infrastructure widgets
  are removed. Missing, stale, conflicting or incomplete evidence is not
  confirmed health. Distinguish runtime, functional health and coverage.
- **E09 — Maintenance.** Personalization must not become a maintenance job.
  Justify options by everyday value; predictable feedback, loading, empty,
  stale and failure states; recover without losing unrelated configuration.

## Lightweight profiles

- **U01 — Personalization profiles.** Explicit 1.0 addition to the functional
  baseline, subject to feasibility review. A new named profile starts with
  a clean useful default view. Simple switching; remember the last selected
  profile in that browser across visits, without a compulsory selection screen.
  A profile's homepage, widget instances, shortcuts and preferences are
  independently personalized and available across devices selecting it.
- **U02 — Shared installation.** Share discovery, service catalogue, widget
  catalogue and reusable configured connections where applicable. A second
  profile can use an existing connection without repeating setup. Exact
  ownership of task lists and other shared content is a later design detail.
- **U03 — No profile security.** Profiles are convenience, not identities or
  privacy boundaries. No profile authentication, authorization, roles,
  access isolation or conventional user administration. Anyone with access
  to Ridge may switch profiles. Do not imply private information is protected
  by profile selection. Existing installation-level access protections,
  credential handling, provider permissions and safe-write requirements
  remain unchanged; no new security system is required for profiles.

## Widgets and integrations

- **I01 — Separation.** Define widgets by user purpose, not application brand.
  Reuse presentation components and provider-independent conventions where
  practical. Provider-specific adapters are legitimate; avoid bespoke UI
  where shared patterns suffice. Do not force all information into one
  primitive widget or build a universal widget engine.
- **I02 — Connections.** Configure supported sources centrally or within a
  widget's setup when a prerequisite is missing. Return to the original task.
  Connections are independent of widget instances: reuse across compatible
  widgets, remove a widget without deleting its connection, and explain
  effects of removing a connection. Generic RSS/Atom setup accepts the
  user's own source rather than hardcoded publishers.
- **I03 — Integration levels.**
  1. Universal: service identity, available runtime evidence and configured
     access link for every applicable discovered service, within evidence limits.
  2. Data: useful application information through explicitly supported APIs
     or feeds, normalized where practical. No promise of universal API coverage.
  3. Action: selective lightweight external interactions justified by daily
     convenience. Verify capabilities, permissions, intended effects, failure
     and recovery; never reproduce full application control interfaces.
- **I04 — Presentation.** Reusable metrics, trends, ranked lists, progress,
  feeds, checklists and status patterns are candidate building blocks, not
  mandatory separate widgets. Ready-made compositions can combine patterns
  without asking users to design visualizations. Users decide which supported
  information deserves Home space.
- **I05 — Extensibility.** Accommodate additional providers and feed types
  without requiring their implementation for release. Existing RSS, transfer
  activity, native infrastructure and local tasks form the initial scope.
  Unsupported services still benefit from applicable level 1 capabilities.
- **I06 — Reference cases, not deliverables.** DNS statistics (e.g. AdGuard)
  illustrate level 2 service overview using metrics, trends and ranked lists.
  Quick text sharing (e.g. Microbin) illustrates level 3 quick-share action.
  Other transfer providers and media statistics test generality conceptually.
  No API feasibility or new integration implementation is implied.

## Release boundaries

- **S01 — Feature boundary.** Preserve and refine existing functional
  capabilities, including standalone operation without KB, Git access,
  Docker, publishers or configured feeds. Lightweight profiles are the
  explicit new requirement. Generalization and experience improvements
  serve these outcomes, not an open-ended feature expansion.
- **S02 — Exclusions.** No general-purpose dashboard builder, arbitrary API
  connector designer, custom queries/calculated metrics, arbitrary widget
  compositions, full server administration or enterprise monitoring suite,
  replicated application interfaces, broad commercial product support,
  profile security system, multiple dashboards per profile or device-specific
  layout management. KB integration, Kanban, extra providers, further
  embedding and post-release drift work remain deferred.
- **S03 — Operational boundaries.** Lightweight self-hosted web service;
  offline HTML is a review artifact. Independent read-only CLI, bounded
  recoverable server state, existing native supervisors and monitoring
  remain authoritative. No production changes, live writes or deployment
  implied by planning. Preserve quality, privacy, safety and approval gates.

## Product acceptance

These are observable target journeys, to be refined into workstream checks
before implementation. They do not replace existing functional or release gates.

| ID | Outcome to demonstrate | Requirements |
| --- | --- | --- |
| A01 | Clean installation is useful without external connections; unfamiliar feed can be connected from gallery or Settings without documentation or hardcoded sources. | P02 E04 E07 I02 S01 |
| A02 | Dense technical and minimalist Home layouts can be configured without code; sizing, placement and content changes are understandable and recoverable. | P04 E01 E02 E03 E09 |
| A03 | Contextual and central editors agree; repeated widgets retain identity; cancellation, conflicts, refresh and restart preserve unrelated state. | E05 I02 E03 |
| A04 | Desktop, physical tablet touch, keyboard and narrow mobile journeys remain usable with realistic content and failure states. | E03 E06 |
| A05 | Known operational issues remain discoverable on minimalist Home; follow evidence into Infra and distinguish unknown, stale and healthy conditions. | P03 P06 E08 |
| A06 | Unfamiliar services and feeds work within supported contracts; unsupported providers do not cause false health or mandatory setup. | P02 I01 I03 I05 |
| A07 | Create and switch profiles, remember selection, reuse a shared connection, and verify independent layouts across refresh/restart and devices. No misleading privacy claims. | U01 U02 U03 |
| A08 | Reach services, read feeds, observe transfers and manage local tasks with predictable navigation and little routine configuration effort. | P05 P07 E09 |
| A09 | Final integrated candidate passes retained R13/R15, R19, VA, V1–V3 and SHIP criteria with independent and actual-host evidence where required. | S01 S03 |

## Decisions reserved for subsequent planning

Define workstream responsibilities and dependencies next. Assess representative
real data, frontend architecture, profile state/migration and resource cost,
provider contracts, widget catalogue, sizing and exact configuration fields
before committing implementation. Choose bounded delivery plateaus and effort
ceilings; map requirements to the authoritative Git plan and generated Gantt.
If feasibility contradicts a requirement, return to the owner for an explicit
decision rather than silently relaxing it. No implementation authorized here.
