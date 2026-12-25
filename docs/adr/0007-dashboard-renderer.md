# 0007: Dashboards are rendered outside, from a filtered spec

## Context

A manager asks Dewee for progress by team and member and expects an interactive dashboard, a Gantt chart or a kanban back in the chat. AK Render builds such pages, but it is a separate service, and [the agent spec](../specs/agents.md) forbids forwarding an owner's grant or raw data to a renderer.

## Decision

TOPBXB builds the page spec and the agent publishes it. TOPBXB never calls AK Render.

- The spec is built from the requester's own visible rows, with the same member limit as other reports. Managers (owner, admin, lead) compare members; others see only their own member row.
- It carries task, project, team and assignee names, status, progress and dates. It adds no record references, email addresses, notes, blocker text, customer records or amounts. Task, project and team names go as written, so a name that mentions a client or a sum reaches the renderer.
- The agent publishes with `private` visibility and sends the link only in the requester's private conversation. A private AK Render link is unlisted, not access-controlled: it opened without sign-in when checked on 2026-12-25 and expired after about an hour. Anyone holding it in that window can read the page.
- `dashboards` is its own feature, on by default. An owner or administrator switches it off to stop task data leaving for a renderer; text reports keep working.

## Consequences

The page is a snapshot with a link that expires, so the agent builds a new one instead of treating it as live. The rule on private visibility and recipients is followed by the agent; TOPBXB can only state it, since publishing happens outside its boundary.
