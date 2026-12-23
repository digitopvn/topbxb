# Workspace design

A team member should recognize their organization, see today's next action and update the right task in one visit. A manager can switch to a customer or report without learning a separate interface.

## Structure

- Keep Today, Projects, Customers and Team within one tap when they are available to the active grant. Put specialist work in the Operations group on a wide screen and under More on a small screen. Use the bottom navigation on a small screen and dismiss the More menu after navigation, Escape or an outside click. It must never cover a dialog or the active screen after a selection.
- Keep the organization switcher, Quick find and account controls visible in the shell. Show the private reminder time above the account and count only the signed-in person’s due work beside Today. Hide unavailable destinations instead of presenting dead ends. The navigation source is [the workspace renderer](../src/ui/index.ts) and its visibility is resolved by [the controller](../src/ui/controller.ts).
- Start with one clear primary action and show names, dates and outcomes. Keep secondary actions near their record. Put opaque identifiers behind a copy action when someone needs to reconcile delivery.
- Keep list, board and timeline filters in the URL. Express a date-only task as a milestone. Show a range when both ends are known. Keep unscheduled tasks discoverable. Align every date cell with the same header, even under a progress bar.
- Show an explicit preview before batch import. Make recovery possible after a lost response or a stale review. Return from Files to the original draft. Use live status and alerts for screen readers.

## Visual language

The [shared styles](../src/ui/styles.ts) own the colour pairs, spacing scale, 44 px targets, green actions and neutral canvas. Type is Be Vietnam Pro, served from the same origin by [the font module](../src/ui/fonts.ts) so a private page contacts no third party. Build pages from the [shared kit](../src/ui/kit.ts): cards, tabs, chips, metrics, tables that become cards on a phone, boards with a keyboard path, notes and empty states. Use the [business components](../src/ui/business.ts) for rows, summaries, filters and detail forms. Reserve amber for attention and overdue work, red for errors, danger and blocked work, and blue for handoffs and information. Always include a written status. Rely on size and alignment before adding another panel. Put the page’s one primary action in the top bar; it becomes a floating button on a phone. Open long edits in a side panel that keeps the page in view, warn before discarding unsaved changes and accept Ctrl or Cmd + Enter to save. Offer Light, Dark and System from the account menu. System follows the device preference and the selected mode stays in the current browser.

Use the same hierarchy in English and Vietnamese. Keep diacritics, permit line wrapping and handle long names. Format money in VND. Write every date with `dateText` in [the business module](../src/ui/business.ts): `23/12` in Vietnamese and `23 Dec` in English, with a weekday where it helps and the year only when it is not this year. Explain a page in one or two short sentences. Label the time zone where it affects what someone enters. Check dark mode, reduced motion and visible keyboard focus using the [review checklist](REVIEW.md).

## Changes and recovery

- Show the values before and after a proposed change. Keep it marked as not saved until someone confirms, and never move focus to the confirm button.
- Undo restores recorded values through a versioned update. Refuse it once someone else has changed the record.
- When the answer to a save is lost, say that the outcome is unknown. Never say that nothing was saved.
- A dialog opened over a draft returns to that draft. After a decision, keep the record open and move focus to the next available action or the heading.
- Write an item’s type and status as text, never by colour alone. Collapse three or more overlapping calendar items into a list.
- When the connection drops, keep the loaded page, say how old it is and offer a retry. Refresh by itself once the connection returns. A result that was already saved stays reported as saved, with its Undo. Refused access clears the page, except that an open form keeps its text and links to sign-in.
- Explain an invalid field beside it in the page language and move focus there. Never rely on the browser’s own message. A required confirmation counts like any other field, and a form never refuses to save without a visible reason.
- An unknown address says so and offers a way back. Signing in again returns to the page that was open, without its search text.
- Hosted sign-in pages work without scripts. A script there only adds convenience and uses a per-response nonce.

## First paint and names

- The page HTML carries the shell, the person’s name, company, role and permitted destinations. [The renderer](../src/ui/index.ts) serves the script and styles from `/assets/<version>/`, so a return visit downloads only the shell. A page left open during a release receives the current files without a long cache.
- Lists that have not arrived never appear as empty. Load everything a page shows before revealing it. A slow optional source waits at most half a second. Nothing may push content the person is already reading.
- Build a spoken name from the visible text with `uiNamed`, then add context after it. Someone who uses their voice says what they see.
- A table becomes cards when its columns need more room than its container has. A card hides cells that hold no value.
- On a phone, put the first record within the first screen where possible. Keep rarely used actions short and beside the heading.

## First steps and guide

- Nothing opens by itself. A new person sees the first steps on Today and decides what to press. Someone who already works here never sees them, unless the company still lacks a team, a project or an assigned task. The rules live in [`startPlan` and `startMode`](../src/ui/help.ts).
- A step is done when the real data says so, never because a button was pressed. A step that must wait names what comes first. Hiding the list is final on Today, and the Guide keeps it.
- The tour lights up controls that are on the page for this person. A missing control is skipped. Never describe a button that someone cannot see, and never change data during a tour. The light follows its control when the page moves, so start a tour only after the page change has settled.
- [Guide topics](../src/ui/guide-topics.ts) follow the navigation, role and paused features. Pictures are built from the shared kit, so they follow the theme and language. They use invented names and say so. When a label changes in the product, change it in the topic as well.
- Progress through the guide stays in this browser, separately for each person and company. The guide works when storage is blocked.

## Today and quick find

Show the selected company throughout the journey. Use one set of permitted tasks for the summary, week, project progress, list, board and timeline. Apply text, assignee and project filters before counting. A selected metric or deadline narrows the results. Only open tasks appear on a selected date. The day planner uses the Vietnam clock for timed deadlines. Timeline ranges use the task’s own time zone for both endpoints so a deadline just after midnight stays on its start date. Date-only deadlines keep the task's calendar date.

Support Ctrl or Cmd + K and a visible Quick find control. Search page names, permitted actions and loaded records by name. Vietnamese searches work without accents. Show actions only when they can be used. A shared task can be read-only. Use the current server response to decide which controls to present. Return to the prior control after dismissal. Keep the dialog keyboard navigable with arrows, Enter and Escape.
