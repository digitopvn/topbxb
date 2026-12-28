# A deterministic Ask Dewee in the workspace

Accepted 2026-12-22.

People want to ask for something in a sentence without leaving the page: what is blocked, who has the most work, move this deadline to Wednesday. The approved design shows this as a Dewee drawer. TOPBXB itself has no chat model, and the private Dewee conversation already covers open questions through a personal grant.

## Decision

The drawer is a command helper over the existing [typed operations](../../src/catalog.ts). A small documented grammar in [the request parser](../../src/ui/dewee-core.ts) reads Vietnamese and English requests in the tab. It resolves names against records the person has already loaded and builds one typed read or one typed change. No model, provider, credential, server route or transcript is added.

A change is always shown first as a proposal with the values before and after. Only the person's confirmation in the card sends it, with the version just read and one idempotency key. Several matching names, a missing date or a missing reason lead to a question. The server authorizes every call as usual.

The drawer says that it understands set phrases. When a request does not fit, it does nothing, lists examples the person may use and points to the private Dewee conversation.

## Consequences

- Answers are predictable, private and free, and work without a new vendor.
- New phrases need a code change and a test. The grammar should stay small; it is not a path to free-form conversation.
- A sentence can name one change. Bulk edits stay in their own screens.
- [WebMCP](0005-browser-tools.md) tools are unaffected. A review dialog or dashboard draft pauses conflicting actions.

## Update on 2026-12-28

The original decision still applies to set commands. [Configured private chat](../specs/agents.md#ask-dewee-in-the-workspace) also runs in the same modeless panel. Keeping it open while navigating allows a person to inspect records during a conversation. The panel follows the dashboard theme. The app still opens a modal review for a chat write and authorizes the action in the signed-in workspace.
