# 0002 · Private identity and scheduled delivery

Accepted on 2026-12-14. A shared chat is an audience. A personal OAuth grant belongs to one requester and one organization.

Use one spokesperson in a Zalo Personal group. Specialists coordinate behind it. Discord can use multiple agents where the host supports rooms. Preserve the same authorization boundary on both channels. Open login and consent privately. Confirm each channel identity separately in the host, then bind to the same verified TOPBXB account. Never merge by name, phone, group membership or a model-supplied ID.

Use a private authenticated conversation or the hosted workspace whenever the host cannot prove which person is acting. Group messages can direct people to their private workspace. Never give the group an owner's personal connection. Return private reports and downloads privately. A production group rollout requires proof with two differently privileged people, a revoked member and a reconnect.

A shared chat gets data only through its own company grant ([ADR 0007](0007-group-audience.md)).

TOPBXB owns deadlines, deduplication, quiet hours and opt-in. In a private conversation, a member can choose email or one approved private chat route and can pause their own reminders. Scheduled work uses that scoped destination and rechecks membership. Keep personal grants out of cron. Use connected email when an approved chat route is unavailable or definitively refused; never silently retry an ambiguous external send on another channel.

This decision records integration constraints. A configured route and a transport receipt are separate from evidence that an external recipient received or read a message.

## Agent review for a pinned private route

Accepted on 2026-12-15. Bind each background MCP Events subscription to one verified member, company and private destination. Pass an opaque occurrence ID to Dewee. A dedicated agent reads a minimal progress summary and chooses a follow-up question. TOPBXB retains control of the message, recipient and delivery claim. This avoids exposing a personal OAuth grant or a general messaging tool to a background run.

For these occurrences the original pin takes precedence over email recovery. If the agent misses its window, the scheduler may claim the same occurrence on that pin only. Losing the destination stops delivery. See the [setup, receipt and rollback contract](../specs/automation.md#agent-review-via-mcp-events).
