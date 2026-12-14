# Attendance and private pay statements

The `attendance` and `payroll` switches are separate. Administrators manage them in organization settings. Use private conversations for personal hours and pay. This workflow records internal gross pay in VND. It does not calculate statutory deductions, submit filings or transfer money.

## Review time

1. Submit a shift with `attendance_record`. Use start and end timestamps with time offsets and whole minutes, for example `2026-12-31T23:30:00+07:00` through `2027-01-01T01:15:00+07:00`. Adjacent shifts are allowed. Pending and approved shifts cannot overlap for the same person.
2. Read `attendance_list` for a calendar month. The example contributes 30 minutes to December and 75 to January in Vietnam time. The response includes the full duration and the minutes in the selected month.
3. An administrator uses `attendance_decide` to approve or reject a pending shift. Rejection needs a reason. A correction through `attendance_correct` records a new version, reason and timestamps, then returns the shift for review. Rejected shifts do not contribute to pay.
4. Include the current `expected_version` on changes. Supply one idempotency key per intent and reuse it only for an identical retry.

## Review pay

- An administrator selects an employee and month, resolves all pending shifts, then calls `payroll_draft` with the agreed hourly rate. The service multiplies approved minutes by the integer VND rate, divides by 60, rounds once to the nearest đồng with halves up, then adds a signed adjustment. A nonzero adjustment requires a reason. The final amount cannot be negative.
- A revised draft replaces the rate and adjustment and records a new version. It keeps the employee, month, shift versions and calculation inputs together. An edited shift, even one with the same duration, requires recalculation before approval.
- Use `payroll_update` to approve the draft, then lock it for the employee. Both states protect the original hours. Reopening requires a reason and returns the statement to draft. Only the owner can reopen a locked statement. Corrections that move a shift between months check both the old and new periods.
- A paused attendance feature stops new calculations and pay decisions. Existing locked statements remain readable with payroll enabled. Their shift references stay hidden while attendance is paused.

## Access and checks

Personal reads use `work:read`, personal shift writes use `work:write`. Each list defaults to the caller and the current Vietnam month. Other employees' records require administrator or owner authority with `org:admin`, plus the list or shift scope where applicable. For organization review choose a person by name or set `all_members` to true. Ordinary employees see only their own locked pay statements through `payroll_list`. Administrators cannot approve their own hours or finalize their own pay unless they own the organization.

After an employee leaves, authorized administrators can still look up and review existing shifts, correct hours and settle the final pay statement. Offboarding blocks new shifts for that employee and revokes their own access. The owner can reopen a locked statement for correction without reinstating the employee.

Verify two periods against approved records before operational use. Compare cross-month minutes, hourly rates, adjustments, total amounts and each employee's private view. Preserve original records when correcting a discrepancy. See the [operation catalog](../../src/catalog.ts) and [workflow tests](../../tests/attendance.test.ts).
