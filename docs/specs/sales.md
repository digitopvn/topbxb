# Sales, fulfillment and customer service

Use the [sales operations](../../src/sales/index.ts) from a private conversation, the workspace, REST or the CLI. All values are whole Vietnamese đồng. Look up names using `sales_summary`, then pass the selected reference and current `expected_version` when editing. Reuse an [idempotency key](agents.md) only for an identical retry.

## Who can see a sale

Owners and admins maintain the price list, single-use vouchers and spending tiers. They and team leads can use sales. Customer records require current customer management rights, so a lead sees their own customers. The displayed owner follows customer handovers. An explicit denial, customer archive or pause of the customers feature hides the customer's documents, history and totals. The organization-wide price list, vouchers and tier rules stay available. Pause the `sales` feature to hide the whole area. Read operations require `work:read` and changes require `work:write`.

## Account follow-ups

In private chat, ask “Which customers need a follow-up?” or “Tuần này cần liên hệ lại với khách nào?” Call `account_followups` with no arguments, or use `q` to find a customer by name, including Vietnamese names without accents. Both Customer care and Customers must be on. The queue requires `work:read` and sends no messages.

Each customer who needs attention appears once, with the owner, planned step, follow-up date and reasons. Lost and archived records stay out. Overdue and today's follow-ups come first, followed by open support cases, missing owners, missing steps, missing dates and follow-ups due in the next seven days. Dates use Vietnam time and include day seven. Pass `next_cursor` back as `cursor` with the same filter for another page.

An owner must be an active member of this organization, have a role above viewer and retain access to the customer. Otherwise the queue shows the customer as unassigned, even if the planned date is months away. Restoring the owner's access clears that signal.

Only people with sales access for that customer see the unresolved ticket count. Pausing Sales removes the signal and its effect on the order. To inspect the cases, use `sales_summary` with `customer_ref` and `kind: "ticket"`. The queue omits contact details, ticket notes and financial amounts.

The `action` field suggests a permitted operation. Use `can_assign` and `can_finish` for independent controls, even when a ticket is also open. An assignment rechecks the new owner’s membership and customer access, including team restrictions. A saved `next_step` describes the plan and never authorizes sending a message. When authorized, use `crm_update` with the returned customer reference and version. A read-only user can review the customer's history.

- To schedule a follow-up, set `next_step` and `next_on`. Clearing only the date leaves the follow-up unscheduled.
- Once the customer has responded and there is no further step, set `follow_up_done: true`. This clears the date and step. Missing owners and open support cases still appear. Setting a new date or step reopens follow-up. The dashboard formats completion labels and dates for the reader. The original history remains available through `crm_history`.

## Complete a sale

From **Customers**, review matches by name, email or phone before saving. An administrator can choose an owner at creation. The default is the creator. Follow **View profile** to open the saved customer. Under **Projects and sales**, **New deal** preselects this customer. Each linked sale opens its own detail within the customer filter.

The **Quotes**, **Contracts** and **Orders** actions offer eligible records for the next step. A single match opens directly. Quantities are positive whole numbers, and repeat products should be combined. The quote preview shows the subtotal, voucher, discount and net total. The server verifies eligibility and prices on save. If the voucher exceeds the subtotal, replace it or remove it. Otherwise a discount refusal includes the remaining limit in VND.

Suppose a customer named Sao Mai is already in the workspace. The examples start with new records at version 1.

| Operation | Example arguments |
| --- | --- |
| `products_create` | `{"name":"Filming","price_vnd":3000000}` |
| `vouchers_create` | `{"name":"WELCOME","amount_vnd":500000}` |
| `loyalty_tiers_create` | `{"name":"Gold","threshold_vnd":5000000}` |
| `deals_create` | `{"customer_ref":"Sao Mai","name":"Gala","amount_vnd":6000000,"expected_close_on":"2027-02-14"}` |
| `deals_move` | `{"deal_ref":"Gala","stage":"proposal","expected_version":1,"reason":"Confirmed dates"}` |
| `quotes_create` | `{"deal_ref":"Gala","name":"Gala quote","lines":[{"product_ref":"Filming","quantity":2}],"discount_vnd":100000,"voucher_ref":"WELCOME"}` |
| `quotes_decide` | `{"quote_ref":"Gala quote","expected_version":1,"status":"accepted"}` |
| `contracts_create` | `{"quote_ref":"Gala quote","name":"Gala agreement","terms":"Two filming days","renewal_on":"2028-02-14"}` |
| `contracts_sign` | `{"contract_ref":"Gala agreement","expected_version":1}` |
| `orders_create` | `{"contract_ref":"Gala agreement","name":"GALA-01"}` |
| `orders_update` | `{"order_ref":"GALA-01","expected_version":1,"status":"fulfilled"}` |
| `sales_summary` | `{"customer_ref":"Sao Mai"}` |

The customer now has 5,400,000 đồng in fulfilled orders and qualifies for Gold. These operations record decisions and signatures already obtained. They never send a quote, sign on someone's behalf, issue a fiscal invoice or move money.

- Deals start open, advance to qualified or proposal and close as won or lost. The pipeline sums estimates for open stages. One pending quote per deal is allowed. Decline it before revising. Acceptance closes the deal as won and redeems the voucher in the same transaction.
- A quote stores the unit prices of up to 20 distinct products. For one item, use `product_ref` and optional `quantity` instead of `lines`. `products_update` affects future quotes. Discounts and voucher amounts cannot exceed the subtotal together. Voucher expiry includes the specified day in Vietnam. A pending quote does not reserve a voucher.
- Create one contract per accepted quote. A signed contract allows one order. A cancelled pending order can be replaced under a new number. A full refund reverses fulfillment. Before cancellation or refund, finance must reconcile and void any active linked invoice.
- Revenue totals currently fulfilled orders. It measures delivered sales independently of payment collection. The highest active threshold reached by that customer's revenue determines their tier. A refund can lower it.

## Work from the deal board

Open **Sales** to see deals by stage, or switch to the list. The board offers only the stage changes the service accepts. Decide a pending quote before closing its deal. Every move from the workspace asks for a short reason. Won and lost columns show the last 30 days. The list keeps every deal. Column totals add all visible deals in that column.

Select a deal to see its quote, contract, order and support in one side panel, with its history. The `deal` value in the page address links to that panel and follows the viewer's own access. **Copy to send** only places the quote text on the clipboard. Nothing is sent.

## Documents and support

Use `documents_create` and `documents_update` to keep private customer text. Use the [file operations](automation.md) for attachments. `sales_archive` and `sales_restore` preserve catalog items and documents. Commercial transactions keep their status history.

Use **New ticket** on an order to start a case for its customer. When calling `tickets_create`, supply `customer_ref` and optionally the matching `order_ref`. Use `tickets_update` to start work, resolve a case or reopen a resolved one, with a private note when useful. Record one response per resolved ticket with `surveys_record`, using a 1–5 satisfaction rating and an optional comment. Reports show the mean of recorded ratings, or null before the first response.

Use `sales_get` with `kind` and `ref` to inspect terms, line items, customer documents and up to 100 recent changes with names, notes and dates. In `sales_summary`, `customer_ref` and `archived` narrow both items and totals. The optional `kind`, `q` and `status` filters narrow the item list only. Pass `next_cursor` as `cursor` for another page.

## Monthly outlook

Open **Sales → Forecast** or call `sales_forecast` with an optional `customer_ref`. Both Sales and Insights must be on. The calculation reads the same authorized records as the sales list, uses calendar days in Vietnam, and never writes or sends data. The response includes the method version, as-of date, monthly inputs, limitations and missing-data prompts.

- **Opportunities.** The eligible amount covers open deals expected to close from today through month-end. The estimate applies the proportion of deals won among all wins and losses over the previous six complete months. It requires at least five outcomes and one eligible deal. The possible range is zero to the full eligible amount. Check the counts for missing, overdue and later dates. Use `deals_set_close_date` with the open deal's current version to correct a date.
- **Delivered revenue.** The full-month estimate averages the last three complete months of fulfillment less refunds. Each refund counts in the month it was recorded. The observed low and high describe that sample. At least one delivery or refund in each month is required. The current month's recorded net amount and potential deal value stay separate from the estimate.
- **Previous-month check.** The comparison holds out the preceding month. It compares its recorded net amount with the estimate from the three months before it and the simple baseline of the month directly before it. Absolute errors are shown when both amounts are available. Missing months yield null comparisons. Re-running the calculation uses current permissions and the history available now.

The ranges are descriptive. Sparse records, seasonality or a changed sales mix limit how useful the estimates are.
