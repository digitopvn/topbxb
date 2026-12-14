# Customer and work management pilot

The target is two independent small organizations with fewer than 50 people in total. The first useful outcome is a named assignee updating a real task within ten minutes of accepting an invitation.

| Journey | Acceptance evidence |
| --- | --- |
| Switch organizations | An owner selects either organization. A stale tab cannot write into the newly selected organization. |
| Lead a team | Invite by verified email, grant membership, change role, hand over open work and remove access. A member cannot promote themselves. |
| Start an event | Create or find the customer, pick a team, choose the event template, assign venue and production tasks, add dependencies and update the brief. |
| Prepare social content | Use the social project template, break production into subtasks and record contributions. Publication requires a separately authorized channel action. |
| Work from chat | Resolve names within the authenticated scope, confirm unique matches and update the current version. Replays of a write reuse its request key. |
| Report progress | Aggregate only visible work. Show deadlines, blockers and owners. Supply a private text result when the host cannot render a card. |
| Transfer documents | Check the file digest and permissions on upload and access. Reconcile CSV previews before applying them. |
| Stop automation | A member pauses their reminders. An administrator pauses the feature for the whole organization. |

## Operating rules

The [catalog](../../src/catalog.ts) lists shipped capabilities. Each organization defaults to enabled unless its database contains an explicit override. The administrator uses `features_list` and `features_set` over MCP, HTTP, CLI or workspace settings. A paused feature can always be restored. Delivery still requires a chosen recipient and personal opt-in. Credentials enable connections and never act as product feature switches.

Use names by default. Keep the host session private, use organization-scoped grants and honor explicit denials before showing counts or attachments. An unlinked identity receives the sign-in flow. Offboarding requires reassignment of open tasks and active customer ownership. Existing project rights determine whether the recipient can accept the handoff. Owner accounts cannot be demoted or disabled by this pilot.

## Pilot gates

Check [the deployment runbook](../deployment.md) before importing real data. Verify mail delivery and the first sign-in, a member and a lead on each channel, a revoked grant, pause, reconnection, a missed reminder, one non-public attachment and a restore rehearsal. A successful transport call proves connectivity. Group rollout also needs proof of the speaker and audience. Keep existing reminders in one system until cutover is confirmed. Track live acceptance in [issue 11](https://github.com/digitopvn/topbxb/issues/11).
