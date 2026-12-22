# Q5 and Q6 • Independent review procedure

Use the [case matrix](journeys.md) for expectations and the
[quality register](register.md) for retests. Apply the [standard](standard.md)
to choose scope. Use a group for major milestones, releases or repeated
systemic failures. Routine fixes need targeted checks.

## Reusable brief

Give each reviewer the revision, supported journeys, role below, safe inputs
and available environment. Ask them to derive an expected result before
examining the implementation. Find a failure outside the supplied examples.
Report the smallest reproducer, expected and actual results, impact, source
location, evidence type, uncertainty and retest. Include counterevidence.
No product edits, external actions, real credentials or host probes.

| Role | Independent question and evidence |
| --- | --- |
| Product | Can an unfamiliar operator finish a whole job without developer intervention? List missing prerequisites and distinguish scope decisions from defects. |
| UX and accessibility | Predict a setting's effect from its label. Trace the action, feedback and undo at narrow and wide widths. Include keyboard, single-pointer and focus checks. |
| Functional | Hand-compute a tiny inventory, task diff or count. Change one identity while preserving totals. Follow it through projection and presentation. |
| Architecture | Trace one fact across modules. Identify duplicated semantics, hidden coupling and existing primitives. Justify what to keep as well as what to change. |
| Reliability | Compare first failure with later failure. Exercise partial reads, interruption, limits, reboot and conflicting clients with disposable state and a fake clock. |
| Privacy and security | Map authority and allowed fields from source to output. Use harmless canaries and a fake writer to check least disclosure and exact mutation identity. |

Combine roles if needed. Keep at least one independent challenge to critical
claims. Reviewers work separately before reconciliation. Only one operator
drives a shared browser. Do not distribute private snapshots. Record shared
blind spots such as exposure to existing findings or a common model.

## Environments and escalation

1. **Pure checks.** Use invented names, in-memory reports, mocked adapters and
   hand-written expected sets. Permute order, add an alias, swap one ID,
   remove a provider and cross a limit. Include a known-good control and a
   deliberate discrepancy. Freeze time and seed any generated fixtures.
2. **Synthetic application.** Run the repository tests and build instructions
   in [CI](../../.github/workflows/test.yml). Run the [offline probes](offline.md).
   Use isolated browser state and stub integrations. Inspect rendered Home,
   affected panels and transitions at desktop and mobile widths. Test navigation
   away, cancel, refresh, reconnect and restart. Use a second client for races.
3. **Linux and endurance.** Use disposable directories, a fake repository,
   synthetic revision conflicts and injected write failures. Exercise permission
   checks on Linux. For releases compare retained samples, temporary files,
   memory and outstanding requests after warm-up and repeated cycles. Record
   the actual duration. Accelerated time cannot prove long-session stability.
4. **Live lab.** Wait for the owner's temporary session. Identify build and
   installed collector separately. Run Q7b through the UI and Q7c against
   independent, time-aligned evidence. Use only existing authorized read paths.
   Stop a comparison if its scope or sample age cannot be established.
   Never save shared preferences, open private note bodies, mutate tasks or
   operate external clients as a side effect of review.

Reconcile by underlying cause. Reproduce conflicts with the smallest safe
fixture and retain unresolved disagreements as questions. Block the affected
capability for wrong-target writes or unintended disclosure. Prioritize false
operational evidence above presentation polish. At Q8 assign severity and
proposed ownership, then at Q9 revise rules that missed material issues.
The owner decides repair scope. A failed check is a finding, not grounds
to mark the entire review unperformed.
