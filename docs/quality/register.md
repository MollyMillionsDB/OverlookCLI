# Quality register

Use [the standard](standard.md) and [project profile](profile.md). Keep one
entry per material risk, with a stable ID, affected area, evidence, impact
and a concrete retest. Use generic descriptions only. Link a safe revision
or test when available. Skip routine work logs.

**Open** means observed and unresolved. **Unverified** identifies an unanswered
question. **Deferred** requires a reason and trigger. **Closed** requires
evidence of the relevant retest and its environment. A fix awaiting verification
stays open. Preserve IDs when closing or archiving findings.

## Initial findings

These came from the Ridge 9M.21 review. Recheck against the target revision
before prioritizing changes. They are starting points for the audit.

| ID | Area and state | Evidence and consequence | Closure check |
| --- | --- | --- | --- |
| QA-01 | Settings, open | Refresh discarded a draft filter without warning. An edit can be lost. | Edit, refresh, cancel and save in separate trials. Verify intent and persisted state. |
| QA-02 | Feeds, open | The UI filters configured feeds. A user cannot connect a new source there. | Confirm the intended setup boundary. Test the agreed connection path with an unfamiliar feed and a failure. |
| QA-03 | Transfer client, open | The live frame failed while the simulated client passed. Cause unknown. | Check the trusted client and fallback separately in the target browser. Preserve service policy. |
| QA-04 | Discovery, unverified | Matching inventory counts do not establish identity or generality. | Substitute an unexpected service while preserving the total. Verify the comparison finds both differences. |
| QA-05 | Settings, open | Home controls name widgets without explaining the effect of enabling them. | Predict the change from the label, then verify Home and the scope of the saved preference. |
| QA-06 | Shortcuts, open | The ordering view replaces familiar icons with wrapping labels and repeated controls. | Check recognition, reordering, cancellation and saved order with long names and keyboard or touch. |
