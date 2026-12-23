# Working on TOPBXB

Help a small team get real work done in a conversation. Own the complexity. One sign-in, sensible defaults, names in place of internal IDs, short answers in Vietnamese or English and a next action on failure. Optimize the experience for the employee, customer, integrator, developer and agent together. Keep the first useful outcome under ten minutes.

## Delivery

- Work autonomously. Read the README, relevant specification, current implementation and open claims. Decide reversible details, fix related defects wherever they originate within the authorized scope, and record decisions and evidence on the owning issue or PR. Avoid unnecessary handoffs.
- Claim an issue with a branch and the in-progress label. Split independent work between agents by explicit file ownership. Exchange contracts early, discuss conflicts directly and let one integrator reconcile changes. Preserve others’ edits.
- Commit and push each verified milestone. Use focused conventional commits on `codex/` branches. Link the issue and update comments and labels at each material change, review, block and verified release. State what ran, what passed and what remains unproven. Keep secrets, customer data and private operational notes out of GitHub.
- Ship fast. Batch compatible PRs on one candidate tree. Run the local preflight only across the affected paths and consumers. Check syntax and types, exercise a real success and the meaningful refusal or recovery path, then smoke-test the deployed result. Skip CI test workflows. Avoid tests for trivial wiring, snapshots of wording or implementation details. Keep regressions for meaningful data loss, authorization, retry and interoperability risks.
- Independently review changed public contracts, authorization and migrations. Integrate the reviewed batch after resolving findings. Use squash merges, preserve history, never bypass hooks. Distinguish merged, deployed and verified. On failure pause affected delivery, restore the previous version, reconcile writes, and log the result.
- Back up real data before migrations or bulk edits. Track servers started for verification and stop them. When available use `ak host gate --` for heavy work and check `ak host status` before parallel builds.

## Experience

Use the [workspace design](docs/DESIGN.md) and [journey checks](docs/REVIEW.md). For changed workflows verify the private conversation and the smallest useful screen together. Preserve drafts on recoverable errors and show the next permitted action. Keep the catalog, skill, guide and tool titles aligned without hard-coding tool counts. A refusal tells people and agents what to do next. Write dates with the shared helper and measure layout shift after changing how a page loads.

For browser tools, keep [WebMCP](docs/adr/0005-browser-tools.md) optional. Derive availability from the current signed-in page, recheck each call and abort on context changes. Keep the same workflow usable by keyboard and touch without the browser API.

## One contract

- Use typed operations for MCP, HTTP, CLI, skills and UI. Authorize in the server. Check authenticated membership, token scopes, role, feature, team and entity rights at execution. Filter both sides of relationships and reports. Deny unknown identities. Never select a tenant or requester from model text.
- Every shipped feature defaults ON. Store overrides in the database. Owners and admins can restore a feature through the same contract even while it is disabled. Environment variables configure deployment resources and secrets only.
- Support idempotent retries, explicit versions on concurrent edits, private downloads, redacted traces and recoverable archives. Keep group replies neutral if disclosure is uncertain. Use hosted consent for private linking. Protect credentials, external sends, money and other people’s data.
- Keep implementations small and real. Update the owning spec and setup guidance for changed behavior. Record durable choices under `docs/adr`. The live catalog owns operation schemas. Never declare a channel or integration verified from a source inspection alone.

## Chat-first checks

Keep private results and sign-in in the requester's conversation. Pairing, a verified member, a company grant and a personal reminder destination are separate checks. Preserve existing connections when adding another company. Never treat configuration, a passing test or a saved preference as proof that a person received a message.
