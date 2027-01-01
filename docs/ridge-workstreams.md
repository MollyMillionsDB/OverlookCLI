# Ridge 1.0 — Workstream agreement

2027-01-01. Step 3 of the [planning agreement](ridge-planning.md).
The [product specification](ridge-product-specification.md) remains authoritative.
Product Experience and the Component Experience responsibility structure are agreed.
Individual Component Experience outcomes remain under discussion. No implementation or additional release scope is authorized.

## Product Experience (PE) — agreed

Purpose: make Ridge one coherent, approachable, visually mature product.
Own shared identity and behaviour; Component Experience owns the usefulness
and complete journeys of individual capabilities. Assign each outcome one
owner and record dependencies rather than duplicate tasks.

| ID | Responsibility | Specification |
| --- | --- | --- |
| PE1 | Visual identity: typography, colour, spacing, surfaces, icons, density and hierarchy; bounded visual ambition and future evolvability. | E01 E09 |
| PE2 | Layout and personalization: responsive arrangement, sizing, signature landscape, technical and minimalist Home. | P04 E02 E03 E06 |
| PE3 | Interaction language: navigation, editing, movement, selection, save, cancel, undo and recovery across pointer, keyboard and touch. | E03 E05 E06 |
| PE4 | Shared component conventions: widget anatomy, presentation patterns, gallery, shared editors and contextual connection setup. | E02 E04 E05 I01 I02 I04 |
| PE5 | Communication and feedback: awareness, loading, empty, stale, failure, confirmation, guidance and progressive disclosure. | P03 E07 E08 E09 |
| PE6 | Personal experience: lightweight profiles, remembered preferences, first run and shared installation capabilities. | U01 U02 U03 E07 |

### Deliverables

1. Concise experience guidelines in Git, subordinate to the specification.
2. Reusable implementation foundation embodying those conventions, not
   documentation alone. Reuse shared editors, widget shells and presentation
   patterns without imposing identical content on different capabilities.
3. Validated Home reference experience: actual interaction, representative
   data, dense and minimalist layouts, contextual setup, profiles,
   operational awareness, responsive behaviour and recovery.

### Cooperation and completion

Establish initial conventions, prove them through a representative Home
journey, refine using component evidence, establish the conventions and
apply them across Ridge. Iterate between streams, not a design-system
waterfall. Once established, reopen shared decisions only for evidenced
defects or approved scope changes.

PE owns shared widget shell/editor, gallery flow, progress/status and
metric presentation, editing/navigation, profile switching and feedback.
Component Experience owns feed content/filtering, transfer semantics,
storage semantics/investigation, widget-specific fields/previews, complete
settings journeys, profile-aware capability behaviour and correct operational
evidence interpretation. Technical ownership and dependencies are resolved
at feasibility, not duplicated across streams.

Done means consistent implemented identity; configurable dense and quiet
Home without code; intuitive recoverable arrangement and configuration;
consistent contextual/central editors; agreed profile and first-run
behaviour; verified desktop, physical tablet, keyboard and mobile journeys;
consistent loading/failure/awareness; evidence for applicable A01–A09.
Integrated and independent/live release gates remain in force.

### Visual direction: A+ (agreed)

Evolve the functional baseline with bounded exploration, not a mandatory
redesign or a commitment to the current prototype appearance. Ridge 1.0
must be coherent, polished, intentional and suitable for everyday use,
not aesthetically perfect. Preserve the signature landscape/clock and
useful existing capabilities. Reference qualities: Edge new tab atmosphere,
Homarr composition, iPadOS interaction, Heimdall immediate access, LinkStack
simplicity and Ridge's own infrastructure awareness. These are references,
not feature requirements or designs to clone.

Compare a small number of Home compositions within an agreed effort
ceiling; select one achievable direction at an owner decision gate.
Implement and validate with actual components and representative data.
Thereafter fix usability, accessibility and consistency defects, parking
discretionary redesign. Exact ceiling and plateau placement are later
planning decisions.

Aim to separate visual presentation from shared interaction conventions,
component functionality and data/operational contracts wherever practical.
Assess centralized design tokens, reusable components and appropriate
layout boundaries in Step 4. Do not prescribe a framework or promise
that arbitrary redesign is achievable by changing tokens alone.

The desired handoff is a dependable, usable, coherent product on which a
later visual-focused project can build without reopening established
product identity, integration semantics or ordinary interaction contracts
unnecessarily. A future redesign may still require layout/interaction
changes. No commitment to a particular future release number or schedule.

Included: one coherent identity, shared visual conventions, agreed
bounded appearance preferences, responsive layout and polished daily use.
Excluded: comprehensive theme engine, arbitrary customization, multiple
design systems, standalone UI framework, pixel-perfect iPadOS imitation,
universal widget engine, new providers, default frontend rewrite and
indefinite aesthetic iteration. More ambitious visual evolution is a
future opportunity, not a 1.0 acceptance condition.

## Scope discipline

Keep committed scope, bounded open decisions and future opportunities
distinct. Record optional ideas without scheduling them. AdGuard and
Microbin remain reference cases, not mandatory integrations. Follow the
planning agreement for defects, prerequisites, substitutions and scope
changes. Preserve existing functional, privacy, operational and acceptance
boundaries. Resume from these records after interruptions.

## Component Experience (CE) — structure agreed

Own complete user journeys and purpose-specific functionality, applying PE
conventions. The seven responsibilities are agreed; their detailed outcomes
are to be settled individually in short discussions.

| ID | Responsibility | Candidate scope | Specification |
| --- | --- | --- | --- |
| CE1 | Personal homepage | Signature banner, shortcuts, widget workspace and composition | P04 E02 E03 |
| CE2 | Information consumption | Feeds, reading, filtering and original content access | P03 I02 I04 |
| CE3 | Service discovery and access | Catalogue, discovered candidates, manual destinations, icons and native interface access | P05 I03 |
| CE4 | Operational awareness and activity | Resources, status, storage, alerts and transfers | P03 E08 I03 |
| CE5 | Infrastructure investigation | Monitoring, history, topology, storage, inventory, network and coverage | P06 E08 |
| CE6 | Lightweight everyday actions | Existing local task lifecycle; future action integrations as reference cases only | P07 I03 I06 |
| CE7 | Configuration and management | Complete setup and management journeys, shared connections and profile-aware behaviour | P08 E05 U01 U02 I02 |

### Discussion and decomposition method

For each responsibility, establish purpose, existing baseline, target
experience, candidate changes, dependencies on PE and other capabilities,
observable completion and exclusions. Classify capabilities as retain,
refine, introduce or defer. Use short interviews where useful; resolve
only consequential product choices. Record conclusions after agreement.

Responsibilities lead to candidate epics and stories; introduce hierarchy
only where useful. Step 3 defines outcomes, Step 4 examines implementation
gaps, technical alternatives, cost and risk, Step 5 sets dependencies,
plateaus and ceilings, Step 6 creates executable tasks and estimates.
Do not prematurely specify controls, schemas or implementation tasks.
Give implementers discretion over routine choices within agreed outcomes
and acceptance boundaries. Do not equate an illustrative example with a
requirement.

### Developer extensibility and avoiding premature lock-in

Assess a modest, explicit integration interface in Step 4, using existing
RSS/Atom, Transmission and native discovery to establish practical boundaries
for connection management, capabilities, data, freshness and errors.
Future providers should reuse shared configuration, presentation, profile
and feedback conventions wherever practical. Provider-specific adapters
and purpose-specific widgets remain legitimate. No plugin SDK, marketplace,
dynamic extension loader, arbitrary API mapping or integration-count target.
Microbin and AdGuard remain future reference cases, not implementation
commitments.

Prefer reversible decisions and stable boundaries between presentation,
interaction, functionality and data. Before consequential architectural
commitments, examine existing code, affected consumers, migration and
rollback, and test risky assumptions in a bounded representative slice.
Avoid both premature abstraction and coupling that makes ordinary future
changes disproportionately expensive. Do not promise cost-free extension
or redesign. Record material trade-offs and raise consequential changes
under the existing planning agreement; routine implementation choices
remain flexible.

### Discussion status

CE1 — Personal homepage is next. CE2–CE7 await their individual discussions.
No new tasks, architecture selection or implementation authorization yet.
