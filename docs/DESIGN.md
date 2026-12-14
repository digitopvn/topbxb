# Workspace design

A team member should recognize their organization, see today's next action and update the right task in one visit. A manager can switch to a customer or report without learning a separate interface.

## Structure

- Keep Today, Projects, Customers and Team within one tap. Put specialist work under More. On a small screen, dismiss the menu after navigation, Escape or an outside click. It must never cover a dialog or the active screen after a selection.
- Start with one clear primary action and show names, dates and outcomes. Keep secondary actions near their record. Put opaque identifiers behind a copy action when someone needs to reconcile delivery.
- Keep list, board and timeline filters in the URL. Express a date-only task as a milestone. Show a range when both ends are known. Keep unscheduled tasks discoverable. Align every date cell with the same header, even under a progress bar.
- Show an explicit preview before batch import. Make recovery possible after a lost response or a stale review. Return from Files to the original draft. Use live status and alerts for screen readers.

## Visual language

The [shared styles](../src/ui/styles.ts) own the spacing scale, system type, 44 px targets, green actions and neutral canvas. Use the [business components](../src/ui/business.ts) for rows, summaries, filters and detail forms. Reserve amber for attention and red for errors or danger. Always include a written status. Rely on size and alignment before adding another panel.

Use the same hierarchy in English and Vietnamese. Keep diacritics, permit line wrapping and handle long names. Format money in VND. Label the time zone where it affects what someone enters. Check dark mode, reduced motion and visible keyboard focus using the [review checklist](REVIEW.md).
