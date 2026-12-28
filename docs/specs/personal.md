# Personal space and workspace interaction

The account menu opens **Profile, notes and documents** in the signed-in
workspace. This is a private convenience space, not another team or customer
record. The [personal routes](../../src/personal/index.ts) and
[personal UI](../../src/ui/personal-space.ts) are the executable owners.

## Scope and privacy boundary

- Each profile, note and document belongs to exactly one active organization
  membership and one user. This includes the organization owner; an owner or
  administrator does not gain access to another member's personal space.
- Personal content is available only from the signed-in browser workspace. The
  personal endpoint rejects bearer/API-key and WebMCP requests, and a changed
  organization or workspace stamp requires a reload before continuing.
- Personal content and its references stay out of the organization audit feed
  and outbox. Personal files are not public URLs and are not customer/project
  attachments.
- Changing the personal display name, job title, bio or avatar does not change
  the team name, membership, role or access rights. The avatar is a private
  cropped image shown in the account controls.

## Notes and documents

The space has separate Profile, Notes and Documents sections. Notes can be
created, edited, archived and restored. Documents can be uploaded, renamed,
downloaded, archived and restored. The UI loads at most 20 current or archived
items per section at a time and offers **Show more** for the remainder.

Document uploads are private objects with server-checked type, extension,
size, bytes and digest. Supported formats and limits are defined by
[document routes](../../src/personal/documents.ts); the database record's
`object_key` is the authoritative link to the private object. Backups must
preserve those keys and the matching objects; see [deployment and recovery](../deployment.md).

All personal writes are versioned. A stale version is refused so the person
can reopen the latest record, and an identical retry returns the original
receipt instead of applying a second edit. A failed save keeps the draft and
shows the error in the same dialog.

## Dialog and draft boundary

Workspace dialogs remain modal while they are open. Dismissal is accepted from
the close control, Escape or a complete backdrop tap; a scrollbar, an inside
drag or a control behind the dialog is not a backdrop dismissal. If a dialog
contains unsaved fields, the first dismissal warns and focuses **Discard**;
only the next dismissal discards the draft. A save in progress disables the
dismiss controls. Nested flows return to the underlying draft, while an
explicit discard is the only path that removes it. The shared form behavior is
implemented in [forms](../../src/ui/forms.ts), with the same backdrop guard
used by quick find and the tour.

## Project task views

Project cards and rows expose the restored **List**, **Kanban** and
**Timeline / Gantt** views. They use the same tasks visible to the current
reader: Kanban groups by status, Timeline shows the two-week schedule and an
Unscheduled tray, and read-only work has no move or scheduling controls. The
selected view and applicable filters survive reload and return navigation;
archived projects or paused Tasks do not expose task layouts. The detailed
work contract remains in [work, projects and tasks](work.md).
