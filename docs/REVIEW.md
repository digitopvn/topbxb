# Release checks for workspaces

Use the smallest set of checks covering a changed journey. Keep evidence and exceptions on the PR. Never include account IDs, invite links, private data or provider credentials.

1. **First action.** Use a disposable workspace in English and Vietnamese. Reach a useful outcome by name from Today and in a private conversation. Confirm the suggestion contains only current tools. Check the inline correction for an invalid entry.
2. **Mobile and keyboard.** At 320, 375 or 390, 768 and 1440 px, look for clipped content, wrong timeline dates and obstructed controls. Open and dismiss More, use Tab and Escape, return to an existing draft, and sample dark mode and reduced motion. Include a long name, a file name without spaces and an empty state. Zoom a 1440 px window to 200%.
3. **Boundaries.** Verify a second organization, a restricted member, a changed grant and a paused feature. Replay a committed write with its original key. Check stale versions, attachment ownership, changes between export pages and a lost handoff response when affected.
4. **Data and release.** Rehearse migrations locally. Check both runtime builds for shared changes. Back up before touching real data. Record the previous Worker version and protected recovery reference. Smoke the deployed origin, OAuth challenge, health and public guide. Only mark customer acceptance with observed channel and user evidence.
5. **Shell and discovery.** Check that the active organization, role, scopes and feature state produce the right primary links and Operations or More destinations. Open Quick find with the visible control and Ctrl/Cmd+K, search with and without Vietnamese accents, move with the arrow keys, open a permitted page or record, and confirm the prior focus returns on dismissal. Choose Light, Dark and System and check a reload plus a changed device preference.
6. **Interruptions.** Go offline with a page open, save a form, then reconnect. Let the session expire on a page other than Today and sign in again. Open an unknown address in the workspace and on the server. Delay each API answer by 180 ms and confirm that nothing moves after the page appears.
7. **Native WebMCP.** In a browser that exposes [`document.modelContext`](https://developer.chrome.com/docs/ai/webmcp/updates), use a signed-in `/app` with `work:read` and a known role. Confirm feature detection registers one native tool per currently available `/v1/tools` operation with the same schema, while the original task helpers and dashboard helpers remain usable. Exercise `open_csv` when advertised and confirm review stays in the tab. Check `read_result_page` continuation, bounded structured results, redaction and organization scope. Change organization, permissions or feature state during a call and confirm the stale result is refused. Verify reversible writes can proceed, consequential writes require a trusted page click, file upload/download needs a user-visible tab action, and reminder connection points back to the verified private Dewee conversation. Check idempotency and the returned next action before any retry.

## What agents can discover

The public surfaces are [the skill](agents/topbxb/SKILL.md), `/llms.txt` and OAuth discovery documents. Search indexing, public data pages, social-preview images and a sitemap are unnecessary on this private origin. Check that the login barrier, caller-specific catalog, prompts and private download paths remain intact. A public marketing-site checker will flag this policy. Every operation needs a [title](../src/tool-titles.ts) in both languages and a place in [the guide](../src/guide.ts). Every refusal code needs a `next_step` in [the catalog](../src/catalog.ts), and none may suggest a new `idempotency_key` before the record is read again. Edit [the skill source](../src/skill.ts) and its published copy together.

See [deployment and recovery](deployment.md), [agent contract](specs/agents.md) and [two-organization acceptance](acceptance.vi.md).

## Personal work checks

- Combine a Vietnamese name without accents, a project and the assignee filter. Check the counts, switch the view, reload and go back. Find a teammate and open a task with the keyboard. A read-only share must have no update controls.
- Verify a Sydney task due at 00:30 on its start date spans exactly one day on the timeline, including from a browser in Vietnam.
- Disable Projects, open Settings and re-enable it. The company and the rest of the workspace must remain available.
- On a broad OAuth request, leave organization management unchecked and confirm the resulting grant. Decline persistent access once and verify the CLI can sign out of a short-lived session.
- Confirm that selecting an approved route leaves the schedule unchanged. Pause it while an attempted delivery is pending and check that a refused delivery does not send stale content by email.
