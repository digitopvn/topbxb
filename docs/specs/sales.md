# Sales, fulfillment and customer service

Use the [sales operations](../../src/sales/index.ts) from a private conversation, the workspace, REST or the CLI. All values are whole Vietnamese đồng. Look up names using `sales_summary`, then pass the selected reference and current `expected_version` when editing. Reuse an [idempotency key](agents.md) only for an identical retry.

## Who can see a sale

Owners and admins maintain the price list, single-use vouchers and spending tiers. They and team leads can use sales. Customer records require current customer management rights, so a lead sees their own customers. The displayed owner follows customer handovers. An explicit denial, customer archive or pause of the customers feature hides the customer's documents, history and totals. The organization-wide price list, vouchers and tier rules stay available. Pause the `sales` feature to hide the whole area. Read operations require `work:read` and changes require `work:write`.

## Complete a sale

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

## Documents and support

Use `documents_create` and `documents_update` to keep private customer text. Use the [file operations](automation.md) for attachments. `sales_archive` and `sales_restore` preserve catalog items and documents. Commercial transactions keep their status history.

Open a case with `tickets_create`. Use `tickets_update` to start work, resolve a case or reopen a resolved one, with a private note when useful. Record one response per resolved ticket with `surveys_record`, using a 1–5 satisfaction rating and an optional comment. Reports show the mean of recorded ratings, or null before the first response.

Use `sales_get` with `kind` and `ref` to inspect terms, line items, customer documents and up to 100 recent changes with names, notes and dates. In `sales_summary`, `customer_ref` and `archived` narrow both items and totals. The optional `kind`, `q` and `status` filters narrow the item list only. Pass `next_cursor` as `cursor` for another page.
