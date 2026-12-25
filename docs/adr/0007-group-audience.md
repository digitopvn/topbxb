# 0007 · A shared chat has its own grant

Accepted on 2026-12-25 ([issue 59](https://github.com/digitopvn/topbxb/issues/59)).

Teams want reminders about tasks and timelines where they already talk. [ADR 0002](0002-dewee.md) rules out lending a person's authorization to a group, and that still holds.

## Decision

An owner or admin binds one operator-verified group to named projects. That binding is the audience's permission (per project; a task with an explicit deny rule is always left out): the scheduler reads only those projects and posts a fixed set of fields. TOPBXB writes the message and picks the destination; no model does either.

A shared personal credential was rejected: the group would see whatever that person can see, and it would change silently with their role. A general nudge that sends everyone to private chat was rejected because it does not remind anyone of a task or a date.

## Consequences

Everyone in the chat, including guests and people without a TOPBXB account, can read the digest. The preview and the explicit approval make that the admin's informed choice. Membership of the chat is not checked and never grants anything else. See [group reminders](../specs/automation.md#group-reminders).
