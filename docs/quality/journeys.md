# Q1 and Q4 • Product expectations and acceptance cases

This is the target for assessment. A case describes a result to verify, not
a claim that it works or authorization to implement an extension. Use the
[profile](profile.md) for boundaries and the [register](register.md) for gaps.
Each row pairs an ordinary journey with a variation that could invalidate it.
Check the result at the user-facing boundary as well as in the collector.

| ID and user question | Required outcome | Independent challenge and pass condition |
| --- | --- | --- |
| C1 What did I ask the CLI to inspect? | Explicit selectors and combined profiles have explainable scope across collectors. Repeated selectors do not multiply physical resources. | Hand-list a union with an alias, a missing resource and an unrelated sibling. Compare stable identities across human and structured output. Distinguish invalid requests from collection errors. |
| C2 What exists? | A newly introduced service appears on the next successful applicable sample or has an explicit exclusion or coverage reason. Preserve false, zero and observed empty. | Substitute identities without changing counts. Compare both differences. Run at 0, 1, 64 and 65 containers. An inspection limit or denial must prevent a complete claim. |
| C3 What depends on this path? | Separate configured obligations, observed use, ordering and inference. Show evidence even when a required mount is down, or explain the blind spot. | Use unmounted descendants, sibling subdirectories on one export, escaped spaces, Unicode and stacked targets. Compare each edge against an explicit path tree including roots and read-only flags. |
| C4 Can I trust a partial result? | A bad row leaves good neighbours usable. Report source, scope, age, limitation and recovery action where known. | Mix valid, malformed, denied and timed-out inputs. Compare exit status and diagnostics to the [CLI contract](../../README.md). Remove the failure and verify recovery only on new evidence. |
| H1 What needs attention? | Home names the affected job and symptom. Opening it reveals evidence and next action. Counts reconcile within a population and sample. | Pair a waiting timer with a failed job, a healthy monitor and unchecked containers. Verify job, timer, delivery and health remain distinct. Do not invent a cause. |
| H2 What changed over time? | History states units, actual sample span and gaps. A held or disconnected view cannot imply fresh data. | Compare zero, one and two points, missing intervals and backward clock changes against the raw timestamps. Never interpolate absence into health. |
| H3 What storage and network do I have? | Separate devices, partitions, filesystems, binds, volumes, listeners and routes. Keep unavailable capacity explicit. | Mount one backing device twice. Count capacity once, preserve both paths. A port alone establishes neither URL nor reachability. No payload reads. |
| H4 Can I recover my place? | Topology exposes groups, exact paths, direction and evidence by pointer and keyboard. Back, Forward and Reset have distinct effects. | Drill into two groups, go back, refresh, remove the selected item, then change branch. Preserve valid context, explain invalid selections, clear obsolete forward history. Empty graphs offer a useful next step. |
| S1 Can I find and open the right service? | Inventory and launchable URLs remain distinct. Explain route-only, conflicting and unknown associations. Search finds aliases and display names. | Use two URLs on one container, two services with the same label, a non-web worker and a replacement container. Keep preferences on the intended URL and avoid duplicate launch targets. |
| S2 Can I personalize Home? | Describe effect, scope and save point. Preserve recognizable icons, order and focus with drag, keyboard and simple taps. Cancel restores the original. | Move across a wrapping row. Hide a service, add another, disconnect mid-edit and reopen. Check a second client after Save. A rejected stale save preserves the draft and offers recovery. |
| S3 Will settings survive failure? | Ordinary edits work within advertised bounds. Reject invalid or oversized state without losing the previous revision or unrelated preferences. | Exercise 30/31 pins, 128/129 URLs, 24 KiB boundaries, interrupted write, restart and two clients editing one base revision. Compare persisted state and temporary files. |
| F1 Can I configure and read feeds? | Clearly separate private connection setup from Home visibility, filtering and limits. Show what is supported, disabled, empty, expired or failing. | Test an unfamiliar source, missing metadata, duplicates across feeds, exclusion conflicts and remote limit changes. Confirm one failure leaves other sources usable. Browser-managed connections are a proposal pending scope review. |
| F2 Can I use the transfer client? | Show useful read-only activity without a client. For a trusted configured client offer an explicit direct link even when framing fails. | Simulate refusal, absent RPC and stale activity separately. Verify actual authentication and framing only in the authorized lab. Never change proxy policy for a test. |
| W1 Where is my work? | Search, activity, explicit pins and the checklist retain their own meanings. A document remains discoverable when publication is offline. | Pin five active documents, remove one source and introduce ambiguous names. Each pin remains reachable or explained. Git housekeeping must not masquerade as project activity. |
| W2 Can I edit this task safely? | Read-only by default. Display and mutation must identify the same revision and exact row. Reject ambiguous edits and preserve neighbouring bytes. | In a disposable fake writer test nested, blank, duplicate and CRLF rows plus concurrent revision changes. Capture the proposed diff for add, toggle, edit and remove. No real writes. |
| P1 What leaves the source? | Only intended fields reach their intended consumer. Keep private connection data, metadata and diagnostics out of unrelated surfaces. | Place distinct synthetic markers in excluded fields and an allowed title. Check CLI, API, HTML and error paths. Only the title may appear. |
| P2 What survives an outage? | Distinguish available evidence, stale prior evidence and failed startup. Sources recover independently within their applicable sampling cycle. | Fail inventory first and after success. Delay one optional provider. Check other timestamps, bounded history, request load and resource growth across many cycles. |

## Completion boundaries

For each affected workstream, record the case IDs, build, environment, independent
expectation, actual observation, unresolved risks and retest. Check the combined
product again when a shared boundary changes. A pass in one environment covers
only that path. Future snapshot comparison, production hosting, a general
knowledge editor, native monitor replacement and live task permissions remain
separate decisions. No generic widget editor is required by these cases.
