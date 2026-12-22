# Software development and quality standard

Version 0.3. Project-local pilot. Use with the [profile](profile.md) and
[register](register.md). The [entry questions](../../AGENTS.md) determine
when this applies. No external documents or private access are required.

## Before deciding how to build

1. State the outcome from the user's perspective and how to observe it.
   Separate examples, actual requirements, assumptions and exclusions.
   Infer ordinary expectations such as feedback, cancellation and recovery.
   Resolve routine details independently. Raise consequential choices that
   cannot be settled from the brief. Record unrelated ideas separately.
2. Ask what could make a plausible result wrong. Trace inputs through to the
   user's decision. Look for an unstated assumption, a second consumer, a
   failure that resembles success and a change over time. Seek risks specific
   to this change beyond the examples here.
3. For a new pattern or significant redesign, compare relevant established
   products and their ordinary interactions. Review existing code, native
   capabilities, libraries and hosted tools before custom work. Weigh fit,
   accessibility, privacy, licensing, maintenance and resource cost. Reuse
   current research where sound. Record material choices and departures with
   their basis in the owning design document.
4. Define observable acceptance criteria and an independent way to check
   them before coding. Identify what can be verified locally and which
   claims require a real environment. Keep changes within authorization.

## Scale verification to consequences

Use the strongest applicable checks. A small patch can affect every user.
Keep routine work lightweight. These are examples of sufficient evidence
when no higher risk applies.

| Change | Evidence to collect |
| --- | --- |
| Wording or documentation | Read in context, follow instructions and links, check meaning against the source. Inspect the rendered interface for user-facing UI copy. |
| Local behaviour or defect | Reproduce the issue, check the corrected case and a materially different neighbour, and cover the failure with a regression test where practical. |
| New capability or shared interaction | Check the full journey, independent reference, boundaries, adverse inputs, recovery and affected consumers. Exercise existing contracts. |
| State, trust boundary, deployment or architecture | Also check permissions, data exposure, upgrade compatibility, interruption, rollback and resource limits where relevant. |
| Milestone or release | Reconcile the integrated result with the profile and open findings. Obtain independent review and verify environment-specific claims before acceptance. |

A private illustration, a green test suite or a long checklist alone cannot
establish generality. For a reusable capability, change names, cardinality,
order or configuration and check a property that must remain true. Compute
expected answers from a separate source, a hand-worked case or an independent
implementation. Where feasible, introduce a deliberate discrepancy in an
isolated fixture and confirm the check detects it. Remove the discrepancy.

## Inspect the product before handoff

For visible changes, open the rendered build and operate the changed journey.
Inspect layout, labels, hierarchy, focus and feedback. Check whether a person
can predict the effect, recognize success, recover from mistakes and use the
controls without a mouse. Try representative widths, realistic content and
applicable empty, stale, loading and error states. Inspect what happens after
navigation, refresh and restart when state is involved.

Fix in-scope defects and repeat affected checks. When live access is unavailable,
use an isolated representative environment where possible. Identify the exact
unverified step, its consequence and how to close it. Keep the corresponding
acceptance decision open. Never use live writes to substitute for safe fixtures.

### When a journey crosses views or data representations

Follow one unfamiliar item through each applicable entry point. Change only
one identifying property, such as an alias, nesting level or path component.
Check that search, details and any action still identify the intended item.
Include a true miss and a way back. If two views intentionally have different
scope, verify that the interface explains the difference.

For writes, compare the complete before and after fixture with an independently
specified result, including unchanged neighbours. For restricted reads, check
the actual output for a synthetic forbidden value after harmless input variations.
A successful response alone leaves both questions unanswered.

For operational claims, identify the reference, scope and sample window.
Separate a second native measurement from agreement between displays that
share a source. State which attributes the comparison can establish and keep
other claims open.

## Independent review and closure

At major milestones, releases or recurring systemic failures, obtain a fresh
review. Cover product expectations, UX, functionality, architecture, reliability
and privacy/security. Combine roles where appropriate. When delegation is
authorized, give reviewers the intended outcomes and safe inputs before sharing
the implementer's conclusions. Reproduce findings, resolve disagreements with
evidence and record remaining uncertainty. Disclose missing independence.
Use a single agent for routine work. Before launching an authorized group,
tell the owner how many agents will participate, what each will check, why
independent review adds value and that parallel work may consume more of
the usage allowance. Give advance notice again if the scope expands.
Avoid unsupported cost estimates. On assembly/ridge-autonomous, launching any additional agent or expanding an approved reviewer group requires explicit owner approval before launch. This is a stopping gate even when no technical input is needed. Independent review requirements remain unchanged.

Report what changed, how it was checked, where it ran and what remains unknown.
Distinguish implementation, automated checks, interactive inspection, independent
review and live validation. Claim acceptance only for the scope supported by
evidence and required approvals. Update affected references and durable findings
in the same change. A deferred issue remains visible with a reason and revisit
condition. Do not silently relax a criterion to pass a check.
